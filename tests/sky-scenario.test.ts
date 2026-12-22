import "dotenv/config";
import test from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { loadActor } from "../lib/sky/actor";
import { saveCustomer, saveItem, saveSupplier, recordCommunication } from "../lib/sky/catalog";
import { createDraftOrder, confirmOrder } from "../lib/sky/orders";
import { recordPayment, reversePayment } from "../lib/sky/payments";
import { assignDesignJob, recordDesignDecision, startDesignJob, submitDesignVersion } from "../lib/sky/design";
import { completeProductionJob, issueMaterial, reconcileMaterial, scheduleProduction, sendOrderToStore, startProduction } from "../lib/sky/production";
import { receiveOrder } from "../lib/sky/store";
import { confirmPickup } from "../lib/sky/fulfillment";
import { createPurchase, paySupplier } from "../lib/sky/purchases";
import { stockBalance } from "../lib/sky/stock";
import { runSerializable } from "../lib/sky/tx";
import { mutate } from "../lib/sky/mutate";

test("purchase to pickup scenario on the isolated test database", async (t) => {
  if (!process.env.DATABASE_URL?.includes("sky_printing_test")) {
    t.skip("Isolated sky_printing_test database is not configured.");
    return;
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { username: "admin" } });
  const actor = await loadActor(user.id);
  if (!actor) throw new Error("Admin actor missing");
  const sheet = await prisma.unit.findUniqueOrThrow({ where: { shortName: "sheet" } });
  const category = await prisma.category.findFirstOrThrow();
  const service = await prisma.service.findUniqueOrThrow({ where: { code: "SRV-PRINT" } });
  const shelf = await prisma.shelf.findFirstOrThrow({ where: { code: "SH-1" } });
  const stamp = Date.now();
  const item = await saveItem(actor, {
    code: `SCN-${stamp}`,
    name: `Scenario Paper ${stamp}`,
    categoryId: category.id,
    baseUnitId: sheet.id,
    purchaseUnitId: sheet.id,
    usageUnitId: sheet.id,
    minStock: 0,
    standardCost: 5,
  });
  const supplier = await saveSupplier(actor, { name: `Scenario Supplier ${stamp}`, phone: "0911000001" });
  const purchase = await createPurchase(actor, {
    supplierId: supplier.id,
    purchaseDate: new Date().toISOString(),
    supplierInvoice: `INV-${stamp}`,
    receiveNow: true,
    lines: [{ itemId: item.id, quantity: 1000, unitId: sheet.id, unitCost: 5 }],
  });
  const storedPurchase = await prisma.purchase.findUniqueOrThrow({ where: { id: purchase.id } });
  assert.equal(Number(storedPurchase.totalAmount), 5000);
  assert.equal(Number(await runSerializable((tx) => stockBalance(tx, item.id))), 1000);
  await prisma.bankAccount.updateMany({ where: { accountType: "CASH" }, data: { currentBalance: 10000 } });
  await paySupplier(actor, { purchaseId: purchase.id, amount: 5000, method: "CASH", paymentDate: new Date().toISOString() });
  const paidPurchase = await prisma.purchase.findUniqueOrThrow({ where: { id: purchase.id } });
  assert.equal(Number(paidPurchase.debtAmount), 0);

  const customer = await saveCustomer(actor, { type: "INDIVIDUAL", name: `Scenario Customer ${stamp}`, phone: `0911${String(stamp).slice(-6)}`, email: `scenario-${stamp}@example.com`, address: "Addis Ababa" });
  const order = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "WALK_IN",
    fulfillmentMethod: "PICKUP",
    designRequired: true,
    approvalPolicy: "INTERNAL",
    arrangement: { preset: "P40" },
    lines: [{ serviceId: service.id, quantity: 1, unitPrice: 20000, description: "Scenario print" }],
  });
  await confirmOrder(actor, order.id);
  assert.equal(await prisma.designJob.count({ where: { orderId: order.id } }), 0);
  await recordPayment(actor, { orderId: order.id, payerName: customer.name, amount: 5000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `scn-a-${order.id}` });
  let refreshed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(Number(refreshed.advanceRequired), 8000);
  assert.equal(Number(refreshed.totalPaid), 5000);
  assert.equal(Number(refreshed.total) - Number(refreshed.totalPaid), 15000);
  assert.equal(await prisma.designJob.count({ where: { orderId: order.id } }), 0);
  await recordPayment(actor, { orderId: order.id, payerName: customer.name, amount: 3000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `scn-b-${order.id}` });
  refreshed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(Number(refreshed.totalPaid), 8000);
  assert.equal(Number(refreshed.total) - Number(refreshed.totalPaid), 12000);
  const design = await prisma.designJob.findFirstOrThrow({ where: { orderId: order.id } });
  await assignDesignJob(actor, design.id, actor.id);
  await startDesignJob(actor, design.id);
  const version1 = await submitDesignVersion(actor, design.id, "first");
  await recordDesignDecision(actor, { jobId: design.id, versionId: version1.id, approvalType: "INTERNAL", decision: "REVISION", comments: "Revise layout" });
  const version2 = await submitDesignVersion(actor, design.id, "second");
  await recordDesignDecision(actor, { jobId: design.id, versionId: version2.id, approvalType: "INTERNAL", decision: "APPROVED", comments: "Approved" });
  const production = await prisma.productionJob.findFirstOrThrow({ where: { orderId: order.id } });
  assert.equal(production.approvedVersionId, version2.id);
  await scheduleProduction(actor, production.id, { assignedToId: actor.id });
  await startProduction(actor, production.id);
  const issue = await issueMaterial(actor, { productionJobId: production.id, itemId: item.id, quantity: 100, unitId: sheet.id });
  assert.equal(Number(await runSerializable((tx) => stockBalance(tx, item.id))), 900);
  await reconcileMaterial(actor, (issue as { id: string }).id, { consumed: 85, wasted: 5, returned: 10 });
  assert.equal(Number(await runSerializable((tx) => stockBalance(tx, item.id))), 910);
  await completeProductionJob(actor, production.id, "Checked");
  await sendOrderToStore(actor, order.id);
  await receiveOrder(actor, order.id, { shelfId: shelf.id });
  await recordCommunication(actor, { orderId: order.id, method: "PHONE", outcome: "CUSTOMER_CONTACTED", contactedAt: new Date().toISOString(), notes: "Customer will collect" });
  await assert.rejects(() => confirmPickup(actor, { orderId: order.id, collectorName: "Collector", collectorPhone: "0911" }), /Outstanding payment/);
  await recordPayment(actor, { orderId: order.id, payerName: customer.name, amount: 12000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `scn-c-${order.id}` });
  refreshed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(Number(refreshed.totalPaid), 20000);
  assert.equal(Number(refreshed.total) - Number(refreshed.totalPaid), 0);
  await confirmPickup(actor, { orderId: order.id, collectorName: "Collector", collectorPhone: "0911888999" });
  const completed = await prisma.customerOrder.findUniqueOrThrow({ where: { id: order.id } });
  assert.equal(completed.orderStatus, "COMPLETED");
  assert.equal(await prisma.shelfAssignment.count({ where: { orderId: order.id, isActive: true } }), 0);
  assert.equal(await prisma.shelfAssignment.count({ where: { orderId: order.id } }), 1);
  assert.equal(Number(await runSerializable((tx) => stockBalance(tx, item.id))), 910);

  const designerRole = await prisma.role.findUniqueOrThrow({ where: { name: "Designer" } });
  const designer = await prisma.user.upsert({
    where: { username: "scenario-designer" },
    update: { roleId: designerRole.id, role: "Designer", isActive: true },
    create: { firstName: "Dana", username: "scenario-designer", passwordHash: "x", role: "Designer", roleId: designerRole.id },
  });
  const designerActor = await loadActor(designer.id);
  await assert.rejects(() => mutate(designerActor!, "payment.record", { orderId: order.id, payerName: "No", amount: 1, paymentDate: new Date().toISOString(), method: "CASH" }));

  const reversalOrder = await createDraftOrder(actor, {
    customerId: customer.id,
    source: "WALK_IN",
    fulfillmentMethod: "PICKUP",
    designRequired: false,
    arrangement: { preset: "P100" },
    lines: [{ serviceId: service.id, quantity: 1, unitPrice: 1000, description: "Reversal check" }],
  });
  await confirmOrder(actor, reversalOrder.id);
  const reversalPayment = await recordPayment(actor, { orderId: reversalOrder.id, payerName: customer.name, amount: 1000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `scn-rev-${reversalOrder.id}` });
  const duplicate = await recordPayment(actor, { orderId: reversalOrder.id, payerName: customer.name, amount: 1000, paymentDate: new Date().toISOString(), method: "CASH", idempotencyKey: `scn-rev-${reversalOrder.id}` });
  assert.equal(duplicate.id, reversalPayment.id);
  const reversalJob = await prisma.productionJob.findFirstOrThrow({ where: { orderId: reversalOrder.id } });
  await startProduction(actor, reversalJob.id);
  await assert.rejects(() => issueMaterial(actor, { productionJobId: reversalJob.id, itemId: item.id, quantity: 5000, unitId: sheet.id }), /Insufficient stock/);
  await completeProductionJob(actor, reversalJob.id, "OK");
  await sendOrderToStore(actor, reversalOrder.id);
  await receiveOrder(actor, reversalOrder.id, { shelfId: shelf.id });
  await reversePayment(actor, reversalPayment.id, "Scenario reversal before handover");
  const afterReverse = await prisma.customerOrder.findUniqueOrThrow({ where: { id: reversalOrder.id } });
  assert.equal(Number(afterReverse.totalPaid), 0);
  await assert.rejects(() => confirmPickup(actor, { orderId: reversalOrder.id, collectorName: "Collector", collectorPhone: "0911" }), /Outstanding payment/);
});
