import { Prisma } from "@/lib/generated/prisma/client";
import type { Actor } from "@/lib/sky/actor";
import { asMoney, asQty } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { notifyPermission } from "@/lib/sky/notify";
import { runSerializable } from "@/lib/sky/tx";
import { prisma } from "@/lib/prisma";

export async function stockBalance(tx: Prisma.TransactionClient | typeof prisma, itemId: string) {
  const result = await tx.inventoryBatch.aggregate({
    where: { itemId },
    _sum: { remainingBase: true },
  });
  return asQty(result._sum.remainingBase || 0);
}

export async function toBaseQuantity(
  tx: Prisma.TransactionClient,
  itemId: string,
  quantity: unknown,
  unitId: string,
) {
  const item = await tx.item.findUniqueOrThrow({ where: { id: itemId } });
  const qty = asQty(quantity);
  if (qty.lte(0)) throw new Error("Quantity must be greater than zero.");
  if (unitId === item.baseUnitId) return { baseQuantity: qty, factor: asQty(1), unitId };
  const conversion = await tx.itemConversion.findFirst({
    where: { itemId, fromUnitId: unitId, toUnitId: item.baseUnitId },
  });
  if (!conversion) throw new Error("No conversion is configured from the selected unit to the item base unit.");
  const factor = asQty(conversion.factor);
  if (factor.lte(0)) throw new Error("The configured conversion factor is invalid.");
  return { baseQuantity: qty.mul(factor).toDecimalPlaces(4), factor, unitId };
}

async function postMovement(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: {
    itemId: string;
    type: string;
    quantity: unknown;
    unitId: string;
    baseQuantity: Prisma.Decimal;
    factor: Prisma.Decimal;
    direction: "IN" | "OUT";
    referenceType: string;
    referenceId: string;
    productionJobId?: string;
    note?: string;
    unitCost?: unknown;
  },
) {
  const existing = await tx.inventoryMovement.findFirst({
    where: {
      type: input.type,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      itemId: input.itemId,
    },
  });
  if (existing) throw new Error("This stock movement was already posted.");

  const before = await stockBalance(tx, input.itemId);
  if (input.direction === "OUT" && before.lt(input.baseQuantity)) {
    throw new Error("Insufficient stock for this movement.");
  }

  if (input.direction === "IN") {
    await tx.inventoryBatch.create({
      data: {
        itemId: input.itemId,
        quantityInBase: input.baseQuantity,
        remainingBase: input.baseQuantity,
        unitCost: asMoney(input.unitCost || 0),
        sourceType: input.referenceType,
        sourceId: input.referenceId,
      },
    });
  } else {
    let remaining = input.baseQuantity;
    const batches = await tx.inventoryBatch.findMany({
      where: { itemId: input.itemId, remainingBase: { gt: 0 } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    for (const batch of batches) {
      if (remaining.lte(0)) break;
      const take = PrismaDecimalMin(remaining, asQty(batch.remainingBase));
      const updated = await tx.inventoryBatch.updateMany({
        where: { id: batch.id, remainingBase: { gte: take } },
        data: { remainingBase: { decrement: take } },
      });
      if (updated.count !== 1) throw new Error("Stock changed while this movement was being posted. Please retry.");
      remaining = remaining.minus(take);
    }
    if (remaining.gt(0)) throw new Error("Insufficient stock for this movement.");
  }

  const after = input.direction === "IN" ? before.plus(input.baseQuantity) : before.minus(input.baseQuantity);
  const unit = await tx.unit.findUniqueOrThrow({ where: { id: input.unitId } });
  const movement = await tx.inventoryMovement.create({
    data: {
      itemId: input.itemId,
      type: input.type,
      quantity: asQty(input.quantity),
      unitId: input.unitId,
      unitName: unit.shortName,
      conversionFactor: input.factor,
      baseQuantity: input.baseQuantity,
      beforeBase: before,
      afterBase: after,
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      productionJobId: input.productionJobId,
      note: input.note,
      createdById: actor.id,
    },
  });

  const item = await tx.item.findUniqueOrThrow({ where: { id: input.itemId } });
  if (after.lte(asQty(item.minStock)) && before.gt(asQty(item.minStock))) {
    await notifyPermission(tx, "stock.view", {
      eventKey: `low-stock:${item.id}:${after.toString()}`,
      eventType: "LOW_STOCK",
      title: "Low stock",
      body: `${item.name} is at or below its minimum stock level.`,
      href: "/stock/balances",
      entityType: "Item",
      entityId: item.id,
    });
  }

  return movement;
}

function PrismaDecimalMin(left: Prisma.Decimal, right: Prisma.Decimal) {
  return left.lt(right) ? left : right;
}

export async function postStockIn(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: {
    itemId: string;
    type: string;
    quantity: unknown;
    unitId: string;
    referenceType: string;
    referenceId: string;
    productionJobId?: string;
    note?: string;
    unitCost?: unknown;
  },
) {
  const converted = await toBaseQuantity(tx, input.itemId, input.quantity, input.unitId);
  return postMovement(tx, actor, { ...input, ...converted, direction: "IN" });
}

export async function postStockOut(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: {
    itemId: string;
    type: string;
    quantity: unknown;
    unitId: string;
    referenceType: string;
    referenceId: string;
    productionJobId?: string;
    note?: string;
  },
) {
  const converted = await toBaseQuantity(tx, input.itemId, input.quantity, input.unitId);
  return postMovement(tx, actor, { ...input, ...converted, direction: "OUT" });
}

export async function adjustStock(actor: Actor, input: {
  itemId: string;
  quantity: unknown;
  unitId: string;
  direction: "INCREASE" | "DECREASE";
  reason: string;
}) {
  if (!input.reason || input.reason.trim().length < 5) throw new Error("An adjustment reason is required.");
  return runSerializable(async (tx) => {
    const referenceId = `adj-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const movement = input.direction === "INCREASE"
      ? await postStockIn(tx, actor, {
          itemId: input.itemId,
          type: "ADJUSTMENT_IN",
          quantity: input.quantity,
          unitId: input.unitId,
          referenceType: "ADJUSTMENT",
          referenceId,
          note: input.reason,
        })
      : await postStockOut(tx, actor, {
          itemId: input.itemId,
          type: "ADJUSTMENT_OUT",
          quantity: input.quantity,
          unitId: input.unitId,
          referenceType: "ADJUSTMENT",
          referenceId,
          note: input.reason,
        });
    await writeAudit(tx, actor, {
      action: "ADJUST",
      module: "Stock",
      entityType: "InventoryMovement",
      entityId: movement.id,
      reason: input.reason,
      newData: { itemId: input.itemId, direction: input.direction, quantity: String(input.quantity) },
    });
    return movement;
  });
}
