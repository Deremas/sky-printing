import type { Actor } from "@/lib/sky/actor";
import { asQty, reconcileIssue } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { notifyPermission } from "@/lib/sky/notify";
import { refreshOrderFinancials } from "@/lib/sky/orders";
import { postStockIn, postStockOut } from "@/lib/sky/stock";
import { runSerializable } from "@/lib/sky/tx";
import { prisma } from "@/lib/prisma";

async function assertProductionEligible(tx: Parameters<Parameters<typeof runSerializable>[0]>[0], orderId: string) {
  const order = await tx.customerOrder.findUniqueOrThrow({ where: { id: orderId } });
  const summary = await refreshOrderFinancials(tx, orderId);
  if (order.orderStatus === "DRAFT" || order.orderStatus === "CANCELLED") throw new Error("Production cannot start on this order.");
  if (!summary.advanceSatisfied) throw new Error("Required advance payment has not been received.");
  if (order.designRequired && order.designStatus !== "APPROVED") throw new Error("Design approval is required before production.");
  return order;
}

export async function scheduleProduction(actor: Actor, jobId: string, input: { assignedToId?: string; priority?: string; expectedDate?: string }) {
  return runSerializable(async (tx) => {
    const job = await tx.productionJob.findUnique({ where: { id: jobId } });
    if (!job) throw new Error("Production job was not found.");
    await assertProductionEligible(tx, job.orderId);
    await tx.productionJob.update({
      where: { id: jobId },
      data: {
        assignedToId: input.assignedToId || job.assignedToId,
        priority: input.priority || job.priority,
        expectedDate: input.expectedDate ? new Date(input.expectedDate) : job.expectedDate,
        status: "SCHEDULED",
      },
    });
    if (input.assignedToId) {
      await notifyPermission(tx, "production.work", {
        eventKey: `production-assigned:${jobId}:${input.assignedToId}`,
        eventType: "PRODUCTION_ASSIGNED",
        title: "Production job assigned",
        body: `${job.reference} has been assigned.`,
        href: `/production/${jobId}`,
      });
    }
    await writeAudit(tx, actor, { action: "SCHEDULE", module: "Production", entityType: "ProductionJob", entityId: jobId });
  });
}

export async function startProduction(actor: Actor, jobId: string) {
  return runSerializable(async (tx) => {
    const job = await tx.productionJob.findUnique({ where: { id: jobId }, include: { order: true } });
    if (!job) throw new Error("Production job was not found.");
    await assertProductionEligible(tx, job.orderId);
    if (job.order.designRequired && !job.approvedVersionId) {
      throw new Error("Production must use an approved design version.");
    }
    await tx.productionJob.update({
      where: { id: jobId },
      data: { status: "IN_PRODUCTION", startedAt: new Date(), assignedToId: job.assignedToId || actor.id },
    });
    await tx.customerOrder.update({ where: { id: job.orderId }, data: { productionStatus: "IN_PROGRESS" } });
    await writeAudit(tx, actor, { action: "START", module: "Production", entityType: "ProductionJob", entityId: jobId });
  });
}

export async function issueMaterial(actor: Actor, input: {
  productionJobId: string;
  itemId?: string;
  quantity?: number | string;
  unitId?: string;
  lines?: Array<{ itemId: string; quantity: number | string; unitId: string }>;
}) {
  const lines = input.lines?.length
    ? input.lines
    : input.itemId && input.unitId
      ? [{ itemId: input.itemId, quantity: input.quantity || 0, unitId: input.unitId }]
      : [];
  if (!lines.length) throw new Error("Add at least one material line.");
  return runSerializable(async (tx) => {
    const job = await tx.productionJob.findUnique({ where: { id: input.productionJobId } });
    if (!job) throw new Error("Production job was not found.");
    await assertProductionEligible(tx, job.orderId);
    if (!["SCHEDULED", "IN_PRODUCTION", "ON_HOLD", "QUALITY_CHECK"].includes(job.status) && job.status !== "PENDING_REVIEW") {
      throw new Error("Materials can be issued only to an active production job.");
    }
    const created = [];
    for (const line of lines) {
      const item = await tx.item.findFirst({ where: { id: line.itemId, isActive: true } });
      if (!item) throw new Error("Select an active stock item.");
      const reference = await nextReference(tx, "issue", "ISS");
      const issue = await tx.materialIssue.create({
        data: {
          reference,
          productionJobId: job.id,
          itemId: item.id,
          issuedBase: 0,
          unitName: "",
          issuedById: actor.id,
        },
      });
      const movement = await postStockOut(tx, actor, {
        itemId: item.id,
        type: "PRODUCTION_ISSUE",
        quantity: line.quantity,
        unitId: line.unitId,
        referenceType: "MATERIAL_ISSUE",
        referenceId: issue.id,
        productionJobId: job.id,
        note: `Issued to ${job.reference}`,
      });
      const updated = await tx.materialIssue.update({
        where: { id: issue.id },
        data: { issuedBase: movement.baseQuantity, unitName: movement.unitName },
      });
      await writeAudit(tx, actor, {
        action: "ISSUE",
        module: "Stock",
        entityType: "MaterialIssue",
        entityId: issue.id,
        newData: { job: job.reference, baseQuantity: movement.baseQuantity.toString() },
      });
      created.push(updated);
    }
    return created.length === 1 ? created[0] : created;
  });
}

export async function reconcileMaterial(actor: Actor, issueId: string, input: { consumed: number | string; wasted: number | string; returned: number | string }) {
  return runSerializable(async (tx) => {
    const issue = await tx.materialIssue.findUnique({ where: { id: issueId }, include: { job: true } });
    if (!issue) throw new Error("Material issue was not found.");
    const next = reconcileIssue({
      issued: issue.issuedBase,
      consumed: input.consumed,
      wasted: input.wasted,
      returned: input.returned,
    });
    const previousReturned = asQty(issue.returnedBase);
    if (next.returned.lt(previousReturned)) throw new Error("Returned quantity cannot be reduced after it has been posted.");
    const additionalReturn = next.returned.minus(previousReturned);
    if (additionalReturn.gt(0)) {
      const item = await tx.item.findUniqueOrThrow({ where: { id: issue.itemId } });
      await postStockIn(tx, actor, {
        itemId: issue.itemId,
        type: "PRODUCTION_RETURN",
        quantity: additionalReturn,
        unitId: item.baseUnitId,
        referenceType: "MATERIAL_RETURN",
        referenceId: `${issue.id}:${next.returned.toString()}`,
        productionJobId: issue.productionJobId,
        note: `Return from ${issue.reference}`,
      });
    }
    await tx.materialIssue.update({
      where: { id: issue.id },
      data: {
        consumedBase: next.consumed,
        wastedBase: next.wasted,
        returnedBase: next.returned,
      },
    });
    await writeAudit(tx, actor, {
      action: "RECONCILE",
      module: "Production",
      entityType: "MaterialIssue",
      entityId: issue.id,
      newData: {
        consumed: next.consumed.toString(),
        wasted: next.wasted.toString(),
        returned: next.returned.toString(),
        netDeduction: next.netDeduction.toString(),
      },
    });
    return next;
  });
}

export async function completeProductionJob(actor: Actor, jobId: string, qcNotes: string) {
  return runSerializable(async (tx) => {
    const job = await tx.productionJob.findUnique({ where: { id: jobId }, include: { issues: true } });
    if (!job) throw new Error("Production job was not found.");
    await assertProductionEligible(tx, job.orderId);
    const open = job.issues.some((issue) => asQty(issue.consumedBase).plus(issue.wastedBase).plus(issue.returnedBase).lt(asQty(issue.issuedBase)));
    if (open) throw new Error("Reconcile issued materials before completing this production job.");
    await tx.productionJob.update({
      where: { id: jobId },
      data: { status: "COMPLETED", completedAt: new Date(), qcNotes: qcNotes || null },
    });
    const jobs = await tx.productionJob.findMany({ where: { orderId: job.orderId } });
    const allComplete = jobs.every((entry) => entry.id === jobId || entry.status === "COMPLETED" || entry.status === "SENT_TO_STORE");
    if (allComplete) {
      await tx.customerOrder.update({ where: { id: job.orderId }, data: { productionStatus: "COMPLETED" } });
      await notifyPermission(tx, "production.complete", {
        eventKey: `production-complete:${job.orderId}`,
        eventType: "PRODUCTION_COMPLETED",
        title: "Production completed",
        body: `All production jobs for this order are complete and can be sent to Store.`,
        href: `/orders/${job.orderId}`,
      });
    }
    await writeAudit(tx, actor, { action: "COMPLETE", module: "Production", entityType: "ProductionJob", entityId: jobId, reason: qcNotes });
  });
}

export async function sendOrderToStore(actor: Actor, orderId: string) {
  return runSerializable(async (tx) => {
    const order = await tx.customerOrder.findUnique({ where: { id: orderId }, include: { productionJobs: true } });
    if (!order) throw new Error("Order was not found.");
    if (!order.productionJobs.length || order.productionJobs.some((job) => job.status !== "COMPLETED" && job.status !== "SENT_TO_STORE")) {
      throw new Error("Every required production job must be completed before the order is sent to Store.");
    }
    await tx.productionJob.updateMany({
      where: { orderId },
      data: { status: "SENT_TO_STORE", sentToStoreAt: new Date() },
    });
    await tx.customerOrder.update({
      where: { id: orderId },
      data: { productionStatus: "SENT_TO_STORE", storeStatus: "INCOMING" },
    });
    await notifyPermission(tx, "store.receive", {
      eventKey: `sent-to-store:${orderId}`,
      eventType: "SENT_TO_STORE",
      title: "Order sent to Store",
      body: `${order.reference} is waiting for Store receipt.`,
      href: "/store/incoming",
      entityType: "CustomerOrder",
      entityId: orderId,
    });
    await writeAudit(tx, actor, { action: "SEND_TO_STORE", module: "Production", entityType: "CustomerOrder", entityId: orderId });
  });
}

export async function listProductionJobs() {
  return prisma.productionJob.findMany({
    include: { order: { include: { customer: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}
