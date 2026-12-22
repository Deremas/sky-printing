import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { loadActor } from "../lib/sky/actor";
import { saveCustomer, saveItem, saveLead } from "../lib/sky/catalog";
import { cancelOrder, createDraftOrder, confirmOrder } from "../lib/sky/orders";
import { recordPayment } from "../lib/sky/payments";
import { assignDesignJob, recordDesignDecision, startDesignJob, submitDesignVersion } from "../lib/sky/design";
import { completeProductionJob, issueMaterial, reconcileMaterial, sendOrderToStore, startProduction } from "../lib/sky/production";
import { receiveOrder, reassignShelf } from "../lib/sky/store";
import { confirmPickup, dispatchDelivery, confirmDelivery, failDelivery } from "../lib/sky/fulfillment";
import { recordCommunication } from "../lib/sky/catalog";
import { postStockIn } from "../lib/sky/stock";
import { runSerializable } from "../lib/sky/tx";

async function admin() {
  const user = await prisma.user.findUniqueOrThrow({ where: { username: "admin" } });
  const actor = await loadActor(user.id);
  if (!actor) throw new Error("Admin actor missing");
  return actor;
}

async function ensurePaper(actor: Awaited<ReturnType<typeof admin>>) {
  const category = await prisma.category.findFirstOrThrow();
  const sheet = await prisma.unit.findUniqueOrThrow({ where: { shortName: "sheet" } });
  let item = await prisma.item.findUnique({ where: { code: "MAT-PAPER" } });
  if (!item) {
    item = await saveItem(actor, {
      code: "MAT-PAPER",
      name: "Test Paper",
      categoryId: category.id,
      baseUnitId: sheet.id,
      purchaseUnitId: sheet.id,
      usageUnitId: sheet.id,
      minStock: 0,
    });
  }
  const balance = await prisma.inventoryBatch.aggregate({ where: { itemId: item.id }, _sum: { remainingBase: true } });
  if (Number(balance._sum.remainingBase || 0) < 200) {
    await runSerializable((tx) => postStockIn(tx, actor, {
      itemId: item!.id,
      type: "OPENING",
      quantity: 500,
      unitId: sheet.id,
      referenceType: "OPENING",
      referenceId: `test-open-${Date.now()}`,
      unitCost: 1,
    }));
  }
  return item;
}

async function service() {
  return prisma.service.findUniqueOrThrow({ where: { code: "SRV-PRINT" } });
}

test("workflow scenarios A-M against the independent Sky Printing database", async (t) => {
  if (!process.env.DATABASE_URL?.includes("/sky_printing")) {
    t.skip("Independent Sky Printing database is not configured.");
    return;
  }
  const actor = await admin();
  const print = await service();
  const paper = await ensurePaper(actor);
  const sheet = await prisma.unit.findUniqueOrThrow({ where: { shortName: "sheet" } });
  const shelves = await prisma.shelf.findMany({ where: { isActive: true }, orderBy: { code: "asc" } });

  const existingCustomer = await prisma.customer.findFirst({ where: { phone: "0911000000" } });
  const customer = existingCustomer || await saveCustomer(actor, { type: "INDIVIDUAL", name: "Scenario Customer", phone: "0911000000", email: "scenario@example.com", address: "Addis Ababa" });
  assert.equal(customer.phone, "0911000000");

  await assert.rejects(() => saveLead(actor, { contactName: "No Contact", source: "WEBSITE", requestedService: "Brochure" }), /phone number or email/);
  const lead = await saveLead(actor, { contactName: `Lead ${Date.now()}`, phone: `0911${String(Date.now()).slice(-6)}`, source: "WEBSITE", requestedService: print.name, details: "Need brochures" });
  assert.equal(lead.status, "NEW");
  assert.ok(lead.reference);
  const leadCustomer = await saveCustomer(actor, { type: "INDIVIDUAL", name: lead.contactName, phone: lead.phone || undefined });
  const converted = await createDraftOrder(actor, {
    customerId: leadCustomer.id,
    leadId: lead.id,
    source: lead.source,
    fulfillmentMethod: "PICKUP",
    designRequired: true,
    arrangement: { preset: "P50" },
    lines: [{ serviceId: print.id, quantity: 1, unitPrice: 1000, description: lead.details || "Need brochures" }],
  });
  const convertedLead = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
  assert.equal(convertedLead.status, "CONVERTED");
  assert.equal(converted.leadId, lead.id);
  await assert.rejects(() => createDraftOrder(actor, {
    customerId: leadCustomer.id,
    leadId: lead.id,
    source: lead.source,
    fulfillmentMethod: "PICKUP",
    designRequired: false,
    arrangement: { preset: "P50" },
    lines: [{ serviceId: print.id, quantity: 1, unitPrice: 1000, description: "Duplicate" }],
  }), /already been converted/);

  const orderA = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "WALK_IN",
    fulfillmentMethod: "PICKUP",
    designRequired: true,
    approvalPolicy: "INTERNAL",
    arrangement: { preset: "P50" },
    lines: [{ serviceId: print.id, quantity: 1, unitPrice: 20000, description: "Brochure" }],
  });
  await confirmOrder(actor, orderA.id);
  await assert.rejects(() => startDesignJob(actor, "missing"), /not found|advance|Design/i);
  let jobs = await prisma.designJob.findMany({ where: { orderId: orderA.id } });
  assert.equal(jobs.length, 0);

  await recordPayment(actor, { orderId: orderA.id, payerName: "Scenario Customer", amount: 10000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `a-adv-${orderA.id}` });
  jobs = await prisma.designJob.findMany({ where: { orderId: orderA.id } });
  assert.equal(jobs.length, 1);
  await startDesignJob(actor, jobs[0].id);
  const version = await submitDesignVersion(actor, jobs[0].id, "v1");
  await recordDesignDecision(actor, { jobId: jobs[0].id, versionId: version.id, approvalType: "INTERNAL", decision: "APPROVED" });
  const prod = await prisma.productionJob.findFirstOrThrow({ where: { orderId: orderA.id } });
  await startProduction(actor, prod.id);
  const issue = await issueMaterial(actor, { productionJobId: prod.id, itemId: paper.id, quantity: 100, unitId: sheet.id });
  await reconcileMaterial(actor, issue.id, { consumed: 85, wasted: 5, returned: 10 });
  const reconciled = await prisma.materialIssue.findUniqueOrThrow({ where: { id: issue.id } });
  assert.equal(Number(reconciled.consumedBase), 85);
  assert.equal(Number(reconciled.wastedBase), 5);
  assert.equal(Number(reconciled.returnedBase), 10);
  await completeProductionJob(actor, prod.id, "OK");
  await sendOrderToStore(actor, orderA.id);
  await receiveOrder(actor, orderA.id, { shelfId: shelves[0].id });
  const notes = await prisma.notification.findMany({ where: { eventType: "ORDER_READY" } });
  assert.ok(notes.length > 0);
  await recordCommunication(actor, { orderId: orderA.id, method: "PHONE", outcome: "CUSTOMER_CONTACTED", contactedAt: new Date().toISOString(), notes: "Called customer" });
  await assert.rejects(() => confirmPickup(actor, { orderId: orderA.id, collectorName: "Collector", collectorPhone: "0911" }), /Outstanding payment/);
  await recordPayment(actor, { orderId: orderA.id, payerName: "Scenario Customer", amount: 10000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `a-final-${orderA.id}` });
  await confirmPickup(actor, { orderId: orderA.id, collectorName: "Collector", collectorPhone: "0911" });
  const completed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: orderA.id } });
  assert.equal(completed.orderStatus, "COMPLETED");
  const activeShelf = await prisma.shelfAssignment.findFirst({ where: { orderId: orderA.id, isActive: true } });
  assert.equal(activeShelf, null);

  const orderB = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "PHONE",
    fulfillmentMethod: "PICKUP",
    designRequired: false,
    arrangement: { preset: "P40" },
    lines: [{ serviceId: print.id, quantity: 1, unitPrice: 25000 }],
  });
  await confirmOrder(actor, orderB.id);
  await recordPayment(actor, { orderId: orderB.id, payerName: "B", amount: 6000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `b1-${orderB.id}` });
  let refreshed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: orderB.id } });
  assert.equal(Number(refreshed.totalPaid), 6000);
  assert.equal((await prisma.productionJob.count({ where: { orderId: orderB.id } })), 0);
  await recordPayment(actor, { orderId: orderB.id, payerName: "B", amount: 4000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `b2-${orderB.id}` });
  refreshed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: orderB.id } });
  assert.equal(Number(refreshed.totalPaid), 10000);
  assert.equal(Number(refreshed.total) - Number(refreshed.totalPaid), 15000);
  assert.ok((await prisma.productionJob.count({ where: { orderId: orderB.id } })) > 0);
  assert.equal(await prisma.designJob.count({ where: { orderId: orderB.id } }), 0);

  const orderD = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "WALK_IN",
    fulfillmentMethod: "PICKUP",
    designRequired: true,
    approvalPolicy: "CUSTOMER",
    arrangement: { preset: "P100" },
    lines: [{ serviceId: print.id, quantity: 1, unitPrice: 1000 }],
  });
  await confirmOrder(actor, orderD.id);
  await recordPayment(actor, { orderId: orderD.id, payerName: "D", amount: 1000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `d-${orderD.id}` });
  const designD = await prisma.designJob.findFirstOrThrow({ where: { orderId: orderD.id } });
  await startDesignJob(actor, designD.id);
  const v1 = await submitDesignVersion(actor, designD.id, "first");
  await recordDesignDecision(actor, { jobId: designD.id, versionId: v1.id, approvalType: "INTERNAL", decision: "REVISION", comments: "Change color" });
  const v2 = await submitDesignVersion(actor, designD.id, "second");
  await recordDesignDecision(actor, { jobId: designD.id, versionId: v2.id, approvalType: "CUSTOMER", decision: "APPROVED", customerContactName: "Scenario Customer", contactMethod: "WHATSAPP" });
  const approval = await prisma.designApproval.findFirstOrThrow({ where: { versionId: v2.id, approvalType: "CUSTOMER" } });
  assert.equal(approval.customerContactName, "Scenario Customer");
  assert.equal(approval.recordedById, actor.id);
  assert.notEqual(approval.approverUserId, actor.id);
  const prodD = await prisma.productionJob.findFirstOrThrow({ where: { orderId: orderD.id } });
  assert.equal(prodD.approvedVersionId, v2.id);

  const designerRole = await prisma.role.findUniqueOrThrow({ where: { name: "Designer" } });
  const designer = await prisma.user.upsert({
    where: { username: "designer1" },
    update: { roleId: designerRole.id, isActive: true },
    create: { firstName: "Dana", username: "designer1", passwordHash: await bcrypt.hash("Designer!2026", 10), role: "Designer", roleId: designerRole.id },
  });
  const designerActor = await loadActor(designer.id);
  assert.ok(designerActor);
  assert.equal(designerActor!.permissions.includes("payments.verify"), false);

  const inactive = await prisma.user.upsert({
    where: { username: "inactive1" },
    update: { isActive: false },
    create: { firstName: "Inactive", username: "inactive1", passwordHash: await bcrypt.hash("Inactive!2026", 10), role: "Designer", roleId: designerRole.id, isActive: false },
  });
  assert.equal(await loadActor(inactive.id), null);

  async function paidReadyOrder(method: "PICKUP" | "DELIVERY", amount: number) {
    const order = await createDraftOrder(actor, {
      customerId: customer.id,
      source: "WALK_IN",
      fulfillmentMethod: method,
      designRequired: false,
      arrangement: { preset: "P100" },
      lines: [{ serviceId: print.id, quantity: 1, unitPrice: amount, description: "Ready job" }],
    });
    await confirmOrder(actor, order.id);
    await recordPayment(actor, { orderId: order.id, payerName: "Ready", amount, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `ready-${order.id}` });
    const job = await prisma.productionJob.findFirstOrThrow({ where: { orderId: order.id } });
    await startProduction(actor, job.id);
    await completeProductionJob(actor, job.id, "OK");
    await sendOrderToStore(actor, order.id);
    return order;
  }

  const storedOne = await paidReadyOrder("PICKUP", 500);
  const storedTwo = await paidReadyOrder("PICKUP", 700);
  await receiveOrder(actor, storedOne.id, { shelfId: shelves[0].id });
  await receiveOrder(actor, storedTwo.id, { shelfId: shelves[0].id });
  assert.equal(await prisma.shelfAssignment.count({ where: { shelfId: shelves[0].id, isActive: true, orderId: { in: [storedOne.id, storedTwo.id] } } }), 2);
  await assert.rejects(() => prisma.shelfAssignment.create({ data: { orderId: storedOne.id, shelfId: shelves[1].id, assignedById: actor.id, isActive: true } }));
  await reassignShelf(actor, storedOne.id, shelves[1].id, "Moved to another shelf");
  assert.equal(await prisma.shelfAssignment.count({ where: { orderId: storedOne.id } }), 2);

  const deliveryOrder = await paidReadyOrder("DELIVERY", 800);
  await receiveOrder(actor, deliveryOrder.id, { shelfId: shelves[2].id });
  const dispatch = await dispatchDelivery(actor, { orderId: deliveryOrder.id, recipientName: "Recipient", recipientPhone: "0912", address: "Bole" });
  assert.equal((await prisma.shelfAssignment.findFirst({ where: { orderId: deliveryOrder.id, isActive: true } })), null);
  await confirmDelivery(actor, dispatch.id, "Delivered");
  assert.equal((await prisma.customerOrder.findUniqueOrThrow({ where: { id: deliveryOrder.id } })).orderStatus, "COMPLETED");

  const failed = await paidReadyOrder("DELIVERY", 900);
  await receiveOrder(actor, failed.id, { shelfId: shelves[3].id });
  const failedDispatch = await dispatchDelivery(actor, { orderId: failed.id, recipientName: "Recipient", recipientPhone: "0913", address: "Bole" });
  await failDelivery(actor, failedDispatch.id, "Customer was not available");
  const failedOrder = await prisma.customerOrder.findUniqueOrThrow({ where: { id: failed.id } });
  assert.notEqual(failedOrder.orderStatus, "COMPLETED");
  await receiveOrder(actor, failed.id, { shelfId: shelves[0].id });
  await dispatchDelivery(actor, { orderId: failed.id, recipientName: "Recipient", recipientPhone: "0913", address: "Bole" });
  assert.equal(await prisma.fulfillment.count({ where: { orderId: failed.id } }), 2);

  const multi = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "WALK_IN",
    fulfillmentMethod: "PICKUP",
    designRequired: false,
    arrangement: { preset: "P100" },
    lines: [
      { serviceId: print.id, quantity: 1, unitPrice: 300, description: "Line one" },
      { serviceId: print.id, quantity: 1, unitPrice: 200, description: "Line two" },
    ],
  });
  await confirmOrder(actor, multi.id);
  await recordPayment(actor, { orderId: multi.id, payerName: "Multi", amount: 500, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `multi-${multi.id}` });
  const multiJobs = await prisma.productionJob.findMany({ where: { orderId: multi.id } });
  await startProduction(actor, multiJobs[0].id);
  await completeProductionJob(actor, multiJobs[0].id, "Only first line");
  await assert.rejects(() => sendOrderToStore(actor, multi.id), /Every required production job/);
  await assert.rejects(() => confirmPickup(actor, { orderId: multi.id, collectorName: "Partial", collectorPhone: "0914" }), /complete|receipt|shelf|payment/i);

  await assert.rejects(() => recordPayment(designerActor!, { orderId: multi.id, payerName: "No", amount: 1, paymentDate: new Date().toISOString(), method: "CASH" }));

  const unpaid = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "WALK_IN",
    fulfillmentMethod: "PICKUP",
    designRequired: false,
    arrangement: { preset: "P100" },
    lines: [{ serviceId: print.id, quantity: 1, unitPrice: 100 }],
  });
  await confirmOrder(actor, unpaid.id);
  await cancelOrder(actor, unpaid.id, "Customer withdrew the inquiry");
  assert.equal((await prisma.customerOrder.findUniqueOrThrow({ where: { id: unpaid.id } })).orderStatus, "CANCELLED");
});
