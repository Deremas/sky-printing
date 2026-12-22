import { prisma } from "@/lib/prisma";
import { paymentSummary } from "@/lib/sky/calc";
import { getSetting } from "@/lib/sky/settings";

async function activityFor(ids: string[]) {
  if (!ids.length) return [];
  return prisma.auditLog.findMany({
    where: { entityId: { in: ids } },
    orderBy: { createdAt: "desc" },
    take: 80,
  });
}

async function filesFor(entityType: string, entityId: string) {
  return prisma.attachment.findMany({ where: { entityType, entityId }, orderBy: { createdAt: "desc" } });
}

export async function leadDetail(id: string) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: { customer: true, order: true, communications: { orderBy: { contactedAt: "desc" } } },
  });
  if (!lead) throw new Error("Lead was not found.");
  const assignee = lead.assignedToId ? await prisma.user.findUnique({ where: { id: lead.assignedToId }, select: { id: true, firstName: true, lastName: true, username: true } }) : null;
  return { lead, assignee, attachments: await filesFor("Lead", id), activity: await activityFor([id, lead.order?.id || ""].filter(Boolean)) };
}

export async function serviceDetail(id: string) {
  const service = await prisma.service.findUnique({ where: { id }, include: { category: true, unit: true, lines: { take: 20, include: { order: true } } } });
  if (!service) throw new Error("Service was not found.");
  return { service, activity: await activityFor([id]) };
}

export async function designJobDetail(id: string) {
  const job = await prisma.designJob.findUnique({
    where: { id },
    include: {
      order: { include: { customer: true, lines: { include: { service: true } } } },
      versions: { orderBy: { versionNo: "asc" }, include: { approvals: true } },
      approvals: { orderBy: { decidedAt: "desc" } },
    },
  });
  if (!job) throw new Error("Design job was not found.");
  const designer = job.assignedToId ? await prisma.user.findUnique({ where: { id: job.assignedToId }, select: { id: true, firstName: true, lastName: true } }) : null;
  const attachments = await prisma.attachment.findMany({
    where: { OR: [{ entityType: "DesignJob", entityId: id }, { entityType: "DesignVersion", entityId: { in: job.versions.map((version) => version.id) } }, { entityType: "CustomerOrder", entityId: job.orderId }] },
  });
  return { job, designer, attachments, activity: await activityFor([id, job.orderId, ...job.versions.map((version) => version.id)]) };
}

export async function designApprovalDetail(versionId: string) {
  const version = await prisma.designVersion.findUnique({
    where: { id: versionId },
    include: { job: { include: { order: { include: { customer: true } }, versions: true } }, approvals: { orderBy: { decidedAt: "desc" } } },
  });
  if (!version) throw new Error("Design version was not found.");
  const attachments = await prisma.attachment.findMany({ where: { OR: [{ entityType: "DesignVersion", entityId: versionId }, { entityType: "DesignJob", entityId: version.jobId }] } });
  return { version, attachments };
}

export async function productionJobDetail(id: string) {
  const job = await prisma.productionJob.findUnique({
    where: { id },
    include: {
      order: { include: { customer: true, lines: { include: { service: true } }, designJobs: { include: { versions: true } } } },
      issues: true,
    },
  });
  if (!job) throw new Error("Production job was not found.");
  const assignee = job.assignedToId ? await prisma.user.findUnique({ where: { id: job.assignedToId }, select: { id: true, firstName: true, lastName: true } }) : null;
  const items = await prisma.item.findMany({ where: { id: { in: job.issues.map((issue) => issue.itemId) } }, include: { baseUnit: true } });
  return { job, assignee, items, activity: await activityFor([id, job.orderId, ...job.issues.map((issue) => issue.id)]) };
}

export async function materialIssueDetail(id: string) {
  const issue = await prisma.materialIssue.findUnique({
    where: { id },
    include: { job: { include: { order: { include: { customer: true } } } } },
  });
  if (!issue) throw new Error("Material issue was not found.");
  const item = await prisma.item.findUnique({ where: { id: issue.itemId }, include: { baseUnit: true } });
  return { issue, item, activity: await activityFor([id, issue.productionJobId]) };
}

export async function purchaseDetail(id: string) {
  const purchase = await prisma.purchase.findUnique({
    where: { id },
    include: { supplier: true, lines: true, receipts: { include: { lines: true } }, payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!purchase) throw new Error("Purchase was not found.");
  const items = await prisma.item.findMany({ where: { id: { in: purchase.lines.map((line) => line.itemId) } } });
  return { purchase, items, attachments: await filesFor("Purchase", id), activity: await activityFor([id, ...purchase.receipts.map((receipt) => receipt.id), ...purchase.payments.map((payment) => payment.id)]) };
}

export async function supplierDetail(id: string) {
  const supplier = await prisma.supplier.findUnique({
    where: { id },
    include: { purchases: { orderBy: { createdAt: "desc" } }, payments: { orderBy: { createdAt: "desc" } } },
  });
  if (!supplier) throw new Error("Supplier was not found.");
  const outstanding = supplier.purchases.reduce((sum, purchase) => sum + Number(purchase.debtAmount), 0);
  const purchaseTotal = supplier.purchases.reduce((sum, purchase) => sum + Number(purchase.totalAmount), 0);
  return { supplier, outstanding, purchaseTotal, activity: await activityFor([id, ...supplier.purchases.map((purchase) => purchase.id)]) };
}

export async function paymentDetail(id: string) {
  const payment = await prisma.customerPayment.findUnique({
    where: { id },
    include: { customer: true, order: true, bankAccount: true },
  });
  if (!payment) throw new Error("Payment was not found.");
  return { payment, attachments: await filesFor("CustomerPayment", id), activity: await activityFor([id, payment.orderId]) };
}

export async function supplierPaymentDetail(id: string) {
  const payment = await prisma.supplierPayment.findUnique({
    where: { id },
    include: { supplier: true, purchase: true, bankAccount: true },
  });
  if (!payment) throw new Error("Purchase payment was not found.");
  return { payment, activity: await activityFor([id]) };
}

export async function shelfDetail(id: string) {
  const shelf = await prisma.shelf.findUnique({
    where: { id },
    include: { assignments: { include: { order: { include: { customer: true } } }, orderBy: { assignedAt: "desc" } } },
  });
  if (!shelf) throw new Error("Shelf was not found.");
  return { shelf, active: shelf.assignments.filter((entry) => entry.isActive), activity: await activityFor([id]) };
}

export async function itemDetail(id: string) {
  const item = await prisma.item.findUnique({
    where: { id },
    include: { category: true, baseUnit: true, purchaseUnit: true, usageUnit: true, conversions: true, batches: true, movements: { orderBy: { createdAt: "desc" }, take: 50 } },
  });
  if (!item) throw new Error("Item was not found.");
  const balance = item.batches.reduce((sum, batch) => sum + Number(batch.remainingBase), 0);
  const purchases = await prisma.purchaseLine.findMany({ where: { itemId: id }, include: { purchase: { include: { supplier: true } } }, take: 30, orderBy: { id: "desc" } });
  const issues = await prisma.materialIssue.findMany({ where: { itemId: id }, include: { job: true }, take: 30, orderBy: { createdAt: "desc" } });
  return { item, balance, purchases, issues, activity: await activityFor([id]) };
}

export async function userDetail(id: string) {
  const user = await prisma.user.findUnique({ where: { id }, include: { roleRecord: true } });
  if (!user) throw new Error("User was not found.");
  return { user: { ...user, passwordHash: undefined }, activity: await activityFor([id]) };
}

export async function roleDetail(id: string) {
  const role = await prisma.role.findUnique({
    where: { id },
    include: { permissions: { include: { permission: true } }, users: { select: { id: true, firstName: true, lastName: true, username: true, isActive: true } } },
  });
  if (!role) throw new Error("Role was not found.");
  return { role, permissions: await prisma.permission.findMany({ orderBy: [{ module: "asc" }, { label: "asc" }] }) };
}

export async function receiptDetail(id: string) {
  const receipt = await prisma.purchaseReceipt.findUnique({
    where: { id },
    include: { purchase: { include: { supplier: true } }, lines: true },
  });
  if (!receipt) throw new Error("Stock receipt was not found.");
  return { receipt };
}

export async function orderPaymentContext(orderId: string) {
  const order = await prisma.customerOrder.findUnique({
    where: { id: orderId },
    include: { customer: true, payments: { orderBy: { createdAt: "desc" } }, arrangement: true },
  });
  if (!order) throw new Error("Order was not found.");
  const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
  return {
    order,
    summary: paymentSummary({ total: order.total, advanceRequired: order.advanceRequired, payments: order.payments, requireVerification }),
    accounts: await prisma.bankAccount.findMany({ where: { isActive: true } }),
  };
}

export async function binCard(itemId: string, from?: string, to?: string, type?: string) {
  const item = await prisma.item.findUnique({ where: { id: itemId }, include: { category: true, baseUnit: true } });
  if (!item) throw new Error("Item was not found.");
  const fromDate = from ? new Date(from) : null;
  const toDate = to ? new Date(`${to}T23:59:59`) : null;
  const openingRows = fromDate
    ? await prisma.inventoryMovement.findMany({ where: { itemId, createdAt: { lt: fromDate } }, orderBy: { createdAt: "asc" } })
    : [];
  const opening = openingRows.length ? Number(openingRows[openingRows.length - 1].afterBase) : 0;
  const movements = await prisma.inventoryMovement.findMany({
    where: {
      itemId,
      ...(type ? { type } : {}),
      ...(fromDate || toDate ? { createdAt: { ...(fromDate ? { gte: fromDate } : {}), ...(toDate ? { lte: toDate } : {}) } } : {}),
    },
    orderBy: { createdAt: "asc" },
  });
  let running = opening;
  const rows = movements.map((movement) => {
    const inbound = ["PURCHASE_RECEIPT", "PRODUCTION_RETURN", "ADJUSTMENT_IN", "OPENING"].includes(movement.type);
    running = Number(movement.afterBase);
    return {
      ...movement,
      received: inbound ? Number(movement.baseQuantity) : 0,
      issued: inbound ? 0 : Number(movement.baseQuantity),
      running,
    };
  });
  const receipts = rows.reduce((sum, row) => sum + row.received, 0);
  const issues = rows.reduce((sum, row) => sum + row.issued, 0);
  const closing = rows.length ? rows[rows.length - 1].running : opening;
  const current = (await prisma.inventoryBatch.aggregate({ where: { itemId }, _sum: { remainingBase: true } }))._sum.remainingBase;
  return { item, opening, receipts, issues, closing, current: Number(current || 0), rows };
}
