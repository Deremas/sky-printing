import type { Actor } from "@/lib/sky/actor";
import { asMoney, paymentSummary } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { notifyPermission } from "@/lib/sky/notify";
import { refreshOrderFinancials } from "@/lib/sky/orders";
import { getSetting } from "@/lib/sky/settings";
import { runSerializable } from "@/lib/sky/tx";
import { prisma } from "@/lib/prisma";

async function loadStoreOrder(tx: Parameters<Parameters<typeof runSerializable>[0]>[0], orderId: string) {
  const order = await tx.customerOrder.findUnique({
    where: { id: orderId },
    include: {
      customer: true,
      productionJobs: true,
      shelfAssignments: { where: { isActive: true }, include: { shelf: true } },
      payments: true,
    },
  });
  if (!order) throw new Error("Order was not found.");
  return order;
}

function assertAllJobsComplete(order: { productionJobs: Array<{ status: string }> }) {
  if (!order.productionJobs.length || order.productionJobs.some((job) => job.status !== "SENT_TO_STORE" && job.status !== "COMPLETED")) {
    throw new Error("Every required production job must be complete before Store receipt.");
  }
}

export async function receiveOrder(actor: Actor, orderId: string, input: { shelfId: string; notes?: string; discrepancy?: boolean }) {
  return runSerializable(async (tx) => {
    const order = await loadStoreOrder(tx, orderId);
    if (order.orderStatus === "CANCELLED" || order.orderStatus === "COMPLETED") throw new Error("This order cannot be received.");
    if (order.storeStatus === "STORED") throw new Error("This order has already been received into Store.");
    if (order.productionStatus !== "SENT_TO_STORE" && order.storeStatus !== "INCOMING" && order.storeStatus !== "RETURNED") {
      throw new Error("The order has not been sent to Store.");
    }
    assertAllJobsComplete(order);
    if (input.discrepancy) {
      await tx.storeEvent.create({
        data: { orderId, type: "DISCREPANCY", notes: input.notes || null, createdById: actor.id },
      });
      await tx.customerOrder.update({
        where: { id: orderId },
        data: { storeStatus: "DISCREPANCY", productionStatus: "IN_PROGRESS", orderStatus: "IN_PROGRESS" },
      });
      await tx.productionJob.updateMany({
        where: { orderId, status: "SENT_TO_STORE" },
        data: { status: "ON_HOLD" },
      });
      await writeAudit(tx, actor, {
        action: "DISCREPANCY",
        module: "Store",
        entityType: "CustomerOrder",
        entityId: orderId,
        reason: input.notes,
      });
      return;
    }

    const shelf = await tx.shelf.findFirst({ where: { id: input.shelfId, isActive: true } });
    if (!shelf) throw new Error("Select an active shelf.");
    const existing = await tx.shelfAssignment.findFirst({ where: { orderId, isActive: true } });
    if (existing) throw new Error("This order already has an active shelf assignment.");

    await tx.storeEvent.create({
      data: { orderId, type: "RECEIVED", notes: input.notes || null, createdById: actor.id },
    });
    await tx.shelfAssignment.create({
      data: { orderId, shelfId: shelf.id, assignedById: actor.id, isActive: true },
    });
    await tx.customerOrder.update({
      where: { id: orderId },
      data: { storeStatus: "STORED", orderStatus: "READY", fulfillmentStatus: "AWAITING" },
    });
    const summary = await refreshOrderFinancials(tx, orderId);
    await notifyPermission(tx, "communications.manage", {
      eventKey: `store-ready:${orderId}:${shelf.id}`,
      eventType: "ORDER_READY",
      title: "Order ready for customer contact",
      body: `${order.reference} for ${order.customer.name} is stored on ${shelf.name}. Outstanding balance: ${summary.outstanding.toFixed(2)} ETB. Fulfillment: ${order.fulfillmentMethod}.`,
      href: `/orders/${orderId}`,
      entityType: "CustomerOrder",
      entityId: orderId,
    });
    await writeAudit(tx, actor, {
      action: "RECEIVE",
      module: "Store",
      entityType: "CustomerOrder",
      entityId: orderId,
      newData: { shelfId: shelf.id, shelf: shelf.name },
    });
  });
}

export async function reassignShelf(actor: Actor, orderId: string, shelfId: string, reason: string) {
  if (!reason || reason.trim().length < 5) throw new Error("A reassignment reason is required.");
  return runSerializable(async (tx) => {
    const order = await loadStoreOrder(tx, orderId);
    if (order.storeStatus !== "STORED") throw new Error("Only stored orders can be reassigned.");
    const current = order.shelfAssignments[0];
    if (!current) throw new Error("This order has no active shelf assignment.");
    if (current.shelfId === shelfId) throw new Error("The order is already on that shelf.");
    const shelf = await tx.shelf.findFirst({ where: { id: shelfId, isActive: true } });
    if (!shelf) throw new Error("Select an active shelf.");
    await tx.shelfAssignment.update({
      where: { id: current.id },
      data: { isActive: false, releasedAt: new Date(), releaseReason: reason },
    });
    await tx.shelfAssignment.create({
      data: { orderId, shelfId, assignedById: actor.id, isActive: true },
    });
    await writeAudit(tx, actor, {
      action: "REASSIGN_SHELF",
      module: "Store",
      entityType: "CustomerOrder",
      entityId: orderId,
      reason,
      oldData: { shelfId: current.shelfId },
      newData: { shelfId },
    });
  });
}

export async function releaseShelf(tx: Parameters<Parameters<typeof runSerializable>[0]>[0], orderId: string, reason: string) {
  const current = await tx.shelfAssignment.findFirst({ where: { orderId, isActive: true } });
  if (!current) throw new Error("This order has no active shelf assignment.");
  await tx.shelfAssignment.update({
    where: { id: current.id },
    data: { isActive: false, releasedAt: new Date(), releaseReason: reason },
  });
}

export async function saveShelf(actor: Actor, input: { id?: string; code: string; name: string; description?: string; isActive?: boolean }) {
  if (!input.code.trim() || !input.name.trim()) throw new Error("Shelf code and name are required.");
  return runSerializable(async (tx) => {
    if (input.id) {
      if (input.isActive === false) {
        const occupied = await tx.shelfAssignment.count({ where: { shelfId: input.id, isActive: true } });
        if (occupied) throw new Error("Relocate active orders before deactivating this shelf.");
      }
      const shelf = await tx.shelf.update({
        where: { id: input.id },
        data: {
          code: input.code.trim(),
          name: input.name.trim(),
          description: input.description || null,
          isActive: input.isActive ?? true,
        },
      });
      await writeAudit(tx, actor, { action: "UPDATE", module: "Store", entityType: "Shelf", entityId: shelf.id });
      return shelf;
    }
    const shelf = await tx.shelf.create({
      data: {
        code: input.code.trim(),
        name: input.name.trim(),
        description: input.description || null,
      },
    });
    await writeAudit(tx, actor, { action: "CREATE", module: "Store", entityType: "Shelf", entityId: shelf.id });
    return shelf;
  });
}

export async function storedOrderOverview() {
  const orders = await prisma.customerOrder.findMany({
    where: { storeStatus: "STORED", orderStatus: { in: ["READY", "OUT_FOR_DELIVERY"] } },
    include: {
      customer: true,
      payments: true,
      shelfAssignments: { where: { isActive: true }, include: { shelf: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
  const shelves = await prisma.shelf.findMany({ where: { isActive: true }, orderBy: { code: "asc" } });
  const rows = orders.map((order) => {
    const summary = paymentSummary({
      total: order.total,
      advanceRequired: order.advanceRequired,
      payments: order.payments,
      requireVerification,
    });
    const assignment = order.shelfAssignments[0];
    return {
      id: order.id,
      reference: order.reference,
      customer: order.customer.name,
      phone: order.customer.phone,
      shelfId: assignment?.shelfId || null,
      shelf: assignment?.shelf.name || "Unassigned",
      outstanding: summary.outstanding.toFixed(2),
      paymentStatus: summary.paymentStatus,
      status: summary.outstanding.isZero() ? "Ready" : "Awaiting payment",
      storedAt: assignment?.assignedAt || order.updatedAt,
      fulfillmentMethod: order.fulfillmentMethod,
      orderStatus: order.orderStatus,
    };
  });
  const shelfCards = shelves.map((shelf) => {
    const onShelf = rows.filter((row) => row.shelfId === shelf.id);
    return {
      id: shelf.id,
      code: shelf.code,
      name: shelf.name,
      orders: onShelf.length,
      fullyPaid: onShelf.filter((row) => asMoney(row.outstanding).isZero()).length,
      outstanding: onShelf.filter((row) => asMoney(row.outstanding).gt(0)).length,
    };
  });
  return {
    stored: rows.length,
    ready: rows.filter((row) => row.status === "Ready").length,
    awaitingPayment: rows.filter((row) => row.status === "Awaiting payment").length,
    shelves: shelfCards,
    orders: rows,
  };
}
