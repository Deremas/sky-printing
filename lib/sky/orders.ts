import type { Actor } from "@/lib/sky/actor";
import { asMoney, asQty, calculateArrangement, lineTotal, paymentSummary, type ArrangementInput } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { notifyPermission } from "@/lib/sky/notify";
import { getSetting } from "@/lib/sky/settings";
import { runSerializable } from "@/lib/sky/tx";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";

export type OrderLineInput = {
  serviceId: string;
  description?: string;
  quantity: number | string;
  unitPrice: number | string;
  discount?: number | string;
  designRequired?: boolean;
};

export async function refreshOrderFinancials(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.customerOrder.findUniqueOrThrow({
    where: { id: orderId },
    include: { payments: true },
  });
  const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
  const summary = paymentSummary({
    total: order.total,
    advanceRequired: order.advanceRequired,
    payments: order.payments,
    requireVerification,
  });

  let orderStatus = order.orderStatus;
  if (!["DRAFT", "CANCELLED", "COMPLETED", "OUT_FOR_DELIVERY", "READY"].includes(orderStatus)) {
    orderStatus = summary.advanceSatisfied ? "IN_PROGRESS" : "AWAITING_ADVANCE";
  }
  if (order.storeStatus === "STORED" && !["COMPLETED", "OUT_FOR_DELIVERY", "CANCELLED"].includes(order.orderStatus)) {
    orderStatus = "READY";
  }

  await tx.customerOrder.update({
    where: { id: orderId },
    data: {
      totalPaid: summary.totalPaid,
      advanceReceived: summary.advanceReceived,
      orderStatus,
    },
  });

  return summary;
}

export async function openOperationalWork(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.customerOrder.findUniqueOrThrow({
    where: { id: orderId },
    include: { lines: true, designJobs: true, productionJobs: true },
  });
  const summary = await refreshOrderFinancials(tx, orderId);
  if (!summary.advanceSatisfied || order.orderStatus === "DRAFT" || order.orderStatus === "CANCELLED") return summary;

  if (order.designRequired) {
    if (order.designJobs.length === 0) {
      const reference = await nextReference(tx, "design", "DSN");
      const job = await tx.designJob.create({
        data: {
          reference,
          orderId: order.id,
          instructions: order.instructions,
          status: "PENDING_ASSIGNMENT",
        },
      });
      await tx.customerOrder.update({ where: { id: order.id }, data: { designStatus: "PENDING" } });
      await notifyPermission(tx, "design.assign", {
        eventKey: `design-ready:${order.id}`,
        eventType: "DESIGN_READY",
        title: "Design work ready",
        body: `${order.reference} has satisfied the advance requirement and is ready for design.`,
        href: `/design/${job.id}`,
        entityType: "DesignJob",
        entityId: job.id,
      });
    }
  } else if (order.productionJobs.length === 0) {
    for (const line of order.lines) {
      const reference = await nextReference(tx, "production", "PRD");
      await tx.productionJob.create({
        data: {
          reference,
          orderId: order.id,
          orderLineId: line.id,
          specifications: line.description,
          status: "PENDING_REVIEW",
        },
      });
    }
    await tx.customerOrder.update({
      where: { id: order.id },
      data: { designStatus: "NOT_REQUIRED", productionStatus: "PENDING_REVIEW" },
    });
    await notifyPermission(tx, "production.manage", {
      eventKey: `production-ready:${order.id}`,
      eventType: "PRODUCTION_READY",
      title: "Production review ready",
      body: `${order.reference} does not require design and is ready for Production Manager review.`,
      href: `/orders/${order.id}`,
      entityType: "CustomerOrder",
      entityId: order.id,
    });
  }

  return summary;
}

function buildLines(lines: OrderLineInput[], services: Array<{ id: string; unitId: string; unit: { shortName: string }; designNormallyRequired: boolean; standardPrice: Prisma.Decimal }>, canOverride: boolean) {
  if (!lines.length) throw new Error("Add at least one service line.");
  return lines.map((line) => {
    const service = services.find((entry) => entry.id === line.serviceId);
    if (!service) throw new Error("One or more selected services are unavailable.");
    const price = asMoney(line.unitPrice);
    if (!canOverride && !price.equals(asMoney(service.standardPrice))) {
      throw new Error("You do not have permission to agree a customer-specific price.");
    }
    const totals = lineTotal(line.quantity, price, line.discount || 0);
    return {
      serviceId: service.id,
      description: line.description || null,
      quantity: asQty(line.quantity),
      unitId: service.unitId,
      unitName: service.unit.shortName,
      unitPrice: price,
      discount: totals.discount,
      lineTotal: totals.lineTotal,
      designRequired: line.designRequired ?? service.designNormallyRequired,
    };
  });
}

export async function createDraftOrder(actor: Actor, input: {
  customerId: string;
  leadId?: string | null;
  source: string;
  fulfillmentMethod: string;
  designRequired: boolean;
  approvalPolicy?: string;
  expectedCompletionDate?: string | null;
  instructions?: string;
  internalNotes?: string;
  discount?: number | string;
  arrangement: ArrangementInput;
  lines: OrderLineInput[];
}) {
  const services = await prisma.service.findMany({
    where: { id: { in: input.lines.map((line) => line.serviceId) }, isActive: true },
    include: { unit: true },
  });
  const built = buildLines(input.lines, services, actor.role === "Super Admin" || actor.permissions.includes("services.price_override"));
  const subtotal = built.reduce((sum, line) => sum.plus(line.lineTotal.plus(line.discount)), asMoney(0));
  const lineDiscount = built.reduce((sum, line) => sum.plus(line.discount), asMoney(0));
  const orderDiscount = asMoney(input.discount || 0);
  const total = subtotal.minus(lineDiscount).minus(orderDiscount);
  if (total.lte(0)) throw new Error("Order total must be greater than zero.");
  const arrangement = calculateArrangement(total, input.arrangement);

  return runSerializable(async (tx) => {
    const customer = await tx.customer.findFirst({ where: { id: input.customerId, isActive: true } });
    if (!customer) throw new Error("Select an active customer.");
    if (input.leadId) {
      const lead = await tx.lead.findUnique({ where: { id: input.leadId }, include: { order: true } });
      if (!lead) throw new Error("The selected lead was not found.");
      if (lead.order) throw new Error("This lead has already been converted.");
    }
    const reference = await nextReference(tx, "order", "ORD");
    const order = await tx.customerOrder.create({
      data: {
        reference,
        customerId: customer.id,
        leadId: input.leadId || null,
        source: input.source,
        serviceEmployeeId: actor.id,
        expectedCompletionDate: input.expectedCompletionDate ? new Date(input.expectedCompletionDate) : null,
        fulfillmentMethod: input.fulfillmentMethod,
        orderStatus: "DRAFT",
        designRequired: input.designRequired,
        approvalPolicy: input.approvalPolicy || (await getSetting("defaultApprovalPolicy")) || "CUSTOMER",
        instructions: input.instructions || null,
        internalNotes: input.internalNotes || null,
        subtotal,
        discount: lineDiscount.plus(orderDiscount),
        total,
        advanceRequired: arrangement.advanceAmount,
        designStatus: input.designRequired ? "NOT_STARTED" : "NOT_REQUIRED",
        productionStatus: "NOT_STARTED",
        storeStatus: "NONE",
        fulfillmentStatus: "NONE",
        lines: { create: built },
        arrangement: {
          create: {
            preset: arrangement.preset,
            advancePercent: arrangement.advancePercent,
            advanceAmount: arrangement.advanceAmount,
            remainingAmount: arrangement.remainingAmount,
          },
        },
      },
    });
    if (input.leadId) {
      await tx.lead.update({
        where: { id: input.leadId },
        data: { status: "CONVERTED", customerId: customer.id },
      });
    }
    await writeAudit(tx, actor, {
      action: "CREATE",
      module: "Orders",
      entityType: "CustomerOrder",
      entityId: order.id,
      newData: { reference, total: total.toString(), designRequired: input.designRequired },
    });
    return order;
  });
}

export async function updateDraftOrder(actor: Actor, orderId: string, input: {
  customerId: string;
  source: string;
  fulfillmentMethod: string;
  designRequired: boolean;
  approvalPolicy?: string;
  expectedCompletionDate?: string | null;
  instructions?: string;
  internalNotes?: string;
  discount?: number | string;
  arrangement: ArrangementInput;
  lines: OrderLineInput[];
}) {
  const services = await prisma.service.findMany({
    where: { id: { in: input.lines.map((line) => line.serviceId) }, isActive: true },
    include: { unit: true },
  });
  const built = buildLines(input.lines, services, actor.role === "Super Admin" || actor.permissions.includes("services.price_override"));
  const subtotal = built.reduce((sum, line) => sum.plus(line.lineTotal.plus(line.discount)), asMoney(0));
  const lineDiscount = built.reduce((sum, line) => sum.plus(line.discount), asMoney(0));
  const orderDiscount = asMoney(input.discount || 0);
  const total = subtotal.minus(lineDiscount).minus(orderDiscount);
  if (total.lte(0)) throw new Error("Order total must be greater than zero.");
  const arrangement = calculateArrangement(total, input.arrangement);

  return runSerializable(async (tx) => {
    const order = await tx.customerOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new Error("Order was not found.");
    if (order.orderStatus !== "DRAFT") throw new Error("Only draft orders can be edited.");
    const customer = await tx.customer.findFirst({ where: { id: input.customerId, isActive: true } });
    if (!customer) throw new Error("Select an active customer.");
    await tx.orderLine.deleteMany({ where: { orderId } });
    await tx.customerOrder.update({
      where: { id: orderId },
      data: {
        customerId: customer.id,
        source: input.source,
        expectedCompletionDate: input.expectedCompletionDate ? new Date(input.expectedCompletionDate) : null,
        fulfillmentMethod: input.fulfillmentMethod,
        designRequired: input.designRequired,
        approvalPolicy: input.approvalPolicy || order.approvalPolicy,
        instructions: input.instructions || null,
        internalNotes: input.internalNotes || null,
        subtotal,
        discount: lineDiscount.plus(orderDiscount),
        total,
        advanceRequired: arrangement.advanceAmount,
        designStatus: input.designRequired ? "NOT_STARTED" : "NOT_REQUIRED",
        lines: { create: built },
        arrangement: {
          upsert: {
            create: {
              preset: arrangement.preset,
              advancePercent: arrangement.advancePercent,
              advanceAmount: arrangement.advanceAmount,
              remainingAmount: arrangement.remainingAmount,
            },
            update: {
              preset: arrangement.preset,
              advancePercent: arrangement.advancePercent,
              advanceAmount: arrangement.advanceAmount,
              remainingAmount: arrangement.remainingAmount,
            },
          },
        },
      },
    });
    await writeAudit(tx, actor, { action: "UPDATE", module: "Orders", entityType: "CustomerOrder", entityId: orderId });
    return tx.customerOrder.findUniqueOrThrow({ where: { id: orderId } });
  });
}

export async function confirmOrder(actor: Actor, orderId: string) {
  return runSerializable(async (tx) => {
    const order = await tx.customerOrder.findUnique({ where: { id: orderId }, include: { lines: true, arrangement: true } });
    if (!order) throw new Error("Order was not found.");
    if (order.orderStatus !== "DRAFT") throw new Error("Only draft orders can be confirmed.");
    if (!order.lines.length || !order.arrangement) throw new Error("The draft order is incomplete.");
    await tx.customerOrder.update({
      where: { id: orderId },
      data: { orderStatus: "AWAITING_ADVANCE" },
    });
    await writeAudit(tx, actor, {
      action: "CONFIRM",
      module: "Orders",
      entityType: "CustomerOrder",
      entityId: orderId,
      oldData: { status: "DRAFT" },
      newData: { status: "AWAITING_ADVANCE" },
    });
    await notifyPermission(tx, "payments.record", {
      eventKey: `awaiting-advance:${orderId}`,
      eventType: "AWAITING_ADVANCE",
      title: "Advance payment required",
      body: `${order.reference} is confirmed and waiting for the agreed advance.`,
      href: `/finance/payments/create?orderId=${orderId}`,
      entityType: "CustomerOrder",
      entityId: orderId,
    });
    return refreshOrderFinancials(tx, orderId);
  });
}

export async function cancelOrder(actor: Actor, orderId: string, reason: string) {
  if (!reason || reason.trim().length < 5) throw new Error("A cancellation reason is required.");
  return runSerializable(async (tx) => {
    const order = await tx.customerOrder.findUnique({
      where: { id: orderId },
      include: { payments: true, productionJobs: { include: { issues: true } }, shelfAssignments: true },
    });
    if (!order) throw new Error("Order was not found.");
    if (order.orderStatus === "CANCELLED" || order.orderStatus === "COMPLETED") {
      throw new Error("This order cannot be cancelled.");
    }
    const postedPayments = order.payments.filter((payment) => !payment.reversedAt);
    if (postedPayments.length) {
      throw new Error("Cancel is blocked while valid payments exist. Reverse the payments first.");
    }
    const consumed = order.productionJobs.some((job) => job.issues.some((issue) => asQty(issue.consumedBase).gt(0) || asQty(issue.wastedBase).gt(0)));
    if (consumed) throw new Error("This order has consumed materials and cannot be cancelled without a controlled reversal.");
    const activeShelf = order.shelfAssignments.find((entry) => entry.isActive);
    if (activeShelf) {
      await tx.shelfAssignment.update({
        where: { id: activeShelf.id },
        data: { isActive: false, releasedAt: new Date(), releaseReason: "ORDER_CANCELLED" },
      });
    }
    await tx.customerOrder.update({
      where: { id: orderId },
      data: { orderStatus: "CANCELLED", cancelledAt: new Date(), cancelReason: reason },
    });
    await writeAudit(tx, actor, {
      action: "CANCEL",
      module: "Orders",
      entityType: "CustomerOrder",
      entityId: orderId,
      reason,
    });
  });
}
