import type { Actor } from "@/lib/sky/actor";
import { asMoney } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { refreshOrderFinancials } from "@/lib/sky/orders";
import { releaseShelf } from "@/lib/sky/store";
import { runSerializable } from "@/lib/sky/tx";

async function assertFulfillmentReady(
  tx: Parameters<Parameters<typeof runSerializable>[0]>[0],
  orderId: string,
) {
  const order = await tx.customerOrder.findUnique({
    where: { id: orderId },
    include: {
      productionJobs: true,
      shelfAssignments: { where: { isActive: true } },
      fulfillments: true,
    },
  });
  if (!order) throw new Error("Order was not found.");
  if (order.orderStatus === "CANCELLED" || order.orderStatus === "COMPLETED") {
    throw new Error("This order is no longer available for fulfillment.");
  }
  if (!order.productionJobs.length || order.productionJobs.some((job) => job.status !== "SENT_TO_STORE" && job.status !== "COMPLETED")) {
    throw new Error("All required order work must be complete before fulfillment.");
  }
  if (order.storeStatus !== "STORED") throw new Error("Store receipt is pending.");
  if (!order.shelfAssignments.length) throw new Error("An active shelf assignment is required.");
  const summary = await refreshOrderFinancials(tx, orderId);
  if (!asMoney(summary.outstanding).isZero()) {
    throw new Error("Outstanding payment must be settled before pickup or delivery dispatch.");
  }
  return { order, summary };
}

export async function confirmPickup(actor: Actor, input: {
  orderId: string;
  collectorName: string;
  collectorPhone: string;
  notes?: string;
}) {
  if (!input.collectorName.trim() || !input.collectorPhone.trim()) {
    throw new Error("Collector name and phone number are required.");
  }
  return runSerializable(async (tx) => {
    const { order } = await assertFulfillmentReady(tx, input.orderId);
    if (order.fulfillments.some((entry) => entry.type === "PICKUP" && entry.status === "COLLECTED")) {
      throw new Error("This order has already been collected.");
    }
    if (order.fulfillmentStatus === "DISPATCHED" || order.orderStatus === "OUT_FOR_DELIVERY") {
      throw new Error("This order is currently out for delivery.");
    }
    const reference = await nextReference(tx, "fulfillment", "FUL");
    const fulfillment = await tx.fulfillment.create({
      data: {
        reference,
        orderId: order.id,
        type: "PICKUP",
        status: "COLLECTED",
        collectorName: input.collectorName.trim(),
        collectorPhone: input.collectorPhone.trim(),
        notes: input.notes || null,
        staffId: actor.id,
        attemptNo: 1,
        completedAt: new Date(),
      },
    });
    await releaseShelf(tx, order.id, "PICKUP");
    await tx.customerOrder.update({
      where: { id: order.id },
      data: {
        orderStatus: "COMPLETED",
        storeStatus: "RELEASED",
        fulfillmentStatus: "COLLECTED",
      },
    });
    await writeAudit(tx, actor, {
      action: "PICKUP",
      module: "Fulfillment",
      entityType: "Fulfillment",
      entityId: fulfillment.id,
      newData: { order: order.reference, collectorName: input.collectorName },
    });
    return fulfillment;
  });
}

export async function dispatchDelivery(actor: Actor, input: {
  orderId: string;
  recipientName: string;
  recipientPhone: string;
  address: string;
  deliveryFee?: number | string;
  scheduledAt?: string;
  notes?: string;
}) {
  if (!input.recipientName.trim() || !input.recipientPhone.trim() || !input.address.trim()) {
    throw new Error("Recipient name, phone, and delivery address are required.");
  }
  return runSerializable(async (tx) => {
    const { order } = await assertFulfillmentReady(tx, input.orderId);
    if (order.fulfillmentStatus === "DISPATCHED" || order.orderStatus === "OUT_FOR_DELIVERY") {
      throw new Error("This order has already been dispatched.");
    }
    if (order.fulfillments.some((entry) => entry.type === "PICKUP" && entry.status === "COLLECTED")) {
      throw new Error("This order has already been collected.");
    }
    const attemptNo = order.fulfillments.filter((entry) => entry.type === "DELIVERY").length + 1;
    const reference = await nextReference(tx, "fulfillment", "FUL");
    const fulfillment = await tx.fulfillment.create({
      data: {
        reference,
        orderId: order.id,
        type: "DELIVERY",
        status: "DISPATCHED",
        recipientName: input.recipientName.trim(),
        recipientPhone: input.recipientPhone.trim(),
        address: input.address.trim(),
        deliveryFee: input.deliveryFee != null && input.deliveryFee !== "" ? asMoney(input.deliveryFee) : null,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        dispatchedAt: new Date(),
        notes: input.notes || null,
        staffId: actor.id,
        attemptNo,
      },
    });
    await releaseShelf(tx, order.id, "DELIVERY_DISPATCH");
    await tx.customerOrder.update({
      where: { id: order.id },
      data: { orderStatus: "OUT_FOR_DELIVERY", storeStatus: "RELEASED", fulfillmentStatus: "DISPATCHED" },
    });
    await writeAudit(tx, actor, {
      action: "DISPATCH",
      module: "Fulfillment",
      entityType: "Fulfillment",
      entityId: fulfillment.id,
      newData: { attemptNo, order: order.reference },
    });
    return fulfillment;
  });
}

export async function confirmDelivery(actor: Actor, fulfillmentId: string, notes?: string) {
  return runSerializable(async (tx) => {
    const fulfillment = await tx.fulfillment.findUnique({ where: { id: fulfillmentId }, include: { order: true } });
    if (!fulfillment || fulfillment.type !== "DELIVERY") throw new Error("Delivery record was not found.");
    if (fulfillment.status === "DELIVERED") throw new Error("This delivery has already been confirmed.");
    if (fulfillment.status !== "DISPATCHED") throw new Error("Only a dispatched delivery can be confirmed.");
    await tx.fulfillment.update({
      where: { id: fulfillmentId },
      data: { status: "DELIVERED", completedAt: new Date(), notes: notes || fulfillment.notes },
    });
    await tx.customerOrder.update({
      where: { id: fulfillment.orderId },
      data: { orderStatus: "COMPLETED", fulfillmentStatus: "DELIVERED" },
    });
    await writeAudit(tx, actor, {
      action: "DELIVER",
      module: "Fulfillment",
      entityType: "Fulfillment",
      entityId: fulfillmentId,
    });
  });
}

export async function failDelivery(actor: Actor, fulfillmentId: string, notes: string) {
  if (!notes || notes.trim().length < 5) throw new Error("A failure reason is required.");
  return runSerializable(async (tx) => {
    const fulfillment = await tx.fulfillment.findUnique({ where: { id: fulfillmentId } });
    if (!fulfillment || fulfillment.type !== "DELIVERY") throw new Error("Delivery record was not found.");
    if (fulfillment.status !== "DISPATCHED") throw new Error("Only a dispatched delivery can be marked failed.");
    await tx.fulfillment.update({
      where: { id: fulfillmentId },
      data: { status: "FAILED", failedAt: new Date(), notes },
    });
    await tx.customerOrder.update({
      where: { id: fulfillment.orderId },
      data: {
        orderStatus: "IN_PROGRESS",
        storeStatus: "RETURNED",
        fulfillmentStatus: "FAILED",
      },
    });
    await writeAudit(tx, actor, {
      action: "DELIVERY_FAILED",
      module: "Fulfillment",
      entityType: "Fulfillment",
      entityId: fulfillmentId,
      reason: notes,
    });
  });
}
