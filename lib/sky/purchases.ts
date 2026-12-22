import type { Actor } from "@/lib/sky/actor";
import { asMoney, asQty } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { postStockIn, toBaseQuantity } from "@/lib/sky/stock";
import { runSerializable } from "@/lib/sky/tx";

export async function createPurchase(actor: Actor, input: {
  supplierId: string;
  purchaseDate: string;
  notes?: string;
  supplierInvoice?: string;
  receiveNow?: boolean;
  lines: Array<{ itemId: string; quantity: number | string; unitId: string; unitCost: number | string }>;
}) {
  if (!input.lines.length) throw new Error("Add at least one purchase line.");
  return runSerializable(async (tx) => {
    const supplier = await tx.supplier.findFirst({ where: { id: input.supplierId, isActive: true } });
    if (!supplier) throw new Error("Select an active supplier.");
    const built = [];
    for (const line of input.lines) {
      const item = await tx.item.findFirst({ where: { id: line.itemId, isActive: true } });
      if (!item) throw new Error("One or more purchased items are unavailable.");
      const qty = asQty(line.quantity);
      const cost = asMoney(line.unitCost);
      if (qty.lte(0) || cost.lt(0)) throw new Error("Purchase quantity and cost are invalid.");
      const unit = await tx.unit.findUniqueOrThrow({ where: { id: line.unitId } });
      built.push({
        itemId: item.id,
        quantity: qty,
        unitId: unit.id,
        unitName: unit.shortName,
        unitCost: cost,
        lineTotal: cost.mul(qty).toDecimalPlaces(2),
      });
    }
    const total = built.reduce((sum, line) => sum.plus(line.lineTotal), asMoney(0));
    const reference = await nextReference(tx, "purchase", "PUR");
    const purchase = await tx.purchase.create({
      data: {
        reference,
        supplierId: supplier.id,
        purchaseDate: new Date(input.purchaseDate),
        totalAmount: total,
        paidAmount: 0,
        debtAmount: total,
        paymentStatus: "UNPAID",
        receiptStatus: "PENDING",
        notes: input.notes || null,
        supplierInvoice: input.supplierInvoice || null,
        createdById: actor.id,
        lines: { create: built },
      },
      include: { lines: true },
    });
    await writeAudit(tx, actor, {
      action: "CREATE",
      module: "Purchases",
      entityType: "Purchase",
      entityId: purchase.id,
      newData: { reference, total: total.toString() },
    });
    if (input.receiveNow) {
      await receivePurchaseInTx(tx, actor, purchase.id, purchase.lines.map((line) => ({
        purchaseLineId: line.id,
        quantity: line.quantity.toString(),
      })));
    }
    return purchase;
  });
}

async function receivePurchaseInTx(
  tx: Parameters<Parameters<typeof runSerializable>[0]>[0],
  actor: Actor,
  purchaseId: string,
  lines: Array<{ purchaseLineId: string; quantity: number | string }>,
) {
  const purchase = await tx.purchase.findUnique({ where: { id: purchaseId }, include: { lines: true, receipts: true } });
  if (!purchase) throw new Error("Purchase was not found.");
  const reference = await nextReference(tx, "receipt", "RCV");
  const receipt = await tx.purchaseReceipt.create({
    data: {
      reference,
      purchaseId,
      receivedAt: new Date(),
      receivedById: actor.id,
    },
  });
  for (const line of lines) {
    const purchaseLine = purchase.lines.find((entry) => entry.id === line.purchaseLineId);
    if (!purchaseLine) throw new Error("A receipt line does not belong to this purchase.");
    const qty = asQty(line.quantity);
    if (qty.lte(0)) throw new Error("Received quantity must be greater than zero.");
    const converted = await toBaseQuantity(tx, purchaseLine.itemId, qty, purchaseLine.unitId);
    const remaining = asQty(purchaseLine.quantity).minus(purchaseLine.receivedBase.eq(0) ? 0 : 0);
    const already = asQty(purchaseLine.receivedBase);
    const orderedBase = (await toBaseQuantity(tx, purchaseLine.itemId, purchaseLine.quantity, purchaseLine.unitId)).baseQuantity;
    if (already.plus(converted.baseQuantity).gt(orderedBase)) {
      throw new Error("Received quantity cannot exceed the purchased quantity.");
    }
    void remaining;
    await tx.purchaseReceiptLine.create({
      data: {
        receiptId: receipt.id,
        purchaseLineId: purchaseLine.id,
        itemId: purchaseLine.itemId,
        quantity: qty,
        unitId: purchaseLine.unitId,
        baseQuantity: converted.baseQuantity,
      },
    });
    await postStockIn(tx, actor, {
      itemId: purchaseLine.itemId,
      type: "PURCHASE_RECEIPT",
      quantity: qty,
      unitId: purchaseLine.unitId,
      referenceType: "PURCHASE_RECEIPT",
      referenceId: `${receipt.id}:${purchaseLine.id}`,
      unitCost: purchaseLine.unitCost,
      note: `Receipt ${reference} for ${purchase.reference}`,
    });
    await tx.purchaseLine.update({
      where: { id: purchaseLine.id },
      data: { receivedBase: already.plus(converted.baseQuantity) },
    });
  }
  const refreshed = await tx.purchaseLine.findMany({ where: { purchaseId } });
  const complete = [];
  for (const line of refreshed) {
    const orderedBase = (await toBaseQuantity(tx, line.itemId, line.quantity, line.unitId)).baseQuantity;
    complete.push(asQty(line.receivedBase).gte(orderedBase));
  }
  await tx.purchase.update({
    where: { id: purchaseId },
    data: { receiptStatus: complete.every(Boolean) ? "RECEIVED" : "PARTIAL" },
  });
  return receipt;
}

export async function receivePurchase(actor: Actor, purchaseId: string, lines: Array<{ purchaseLineId: string; quantity: number | string }>) {
  return runSerializable(async (tx) => {
    const purchase = await tx.purchase.findUnique({ where: { id: purchaseId } });
    if (!purchase) throw new Error("Purchase was not found.");
    if (purchase.receiptStatus === "RECEIVED") throw new Error("This purchase has already been fully received.");
    const receipt = await receivePurchaseInTx(tx, actor, purchaseId, lines);
    await writeAudit(tx, actor, {
      action: "RECEIVE",
      module: "Purchases",
      entityType: "PurchaseReceipt",
      entityId: receipt.id,
    });
    return receipt;
  });
}

export async function paySupplier(actor: Actor, input: {
  purchaseId: string;
  amount: number | string;
  method: "CASH" | "BANK";
  bankAccountId?: string;
  paymentDate: string;
  note?: string;
}) {
  const amount = asMoney(input.amount);
  if (amount.lte(0)) throw new Error("Payment amount must be greater than zero.");
  return runSerializable(async (tx) => {
    const purchase = await tx.purchase.findUnique({ where: { id: input.purchaseId } });
    if (!purchase) throw new Error("Purchase was not found.");
    if (amount.gt(asMoney(purchase.debtAmount))) throw new Error("Payment cannot exceed the outstanding supplier balance.");
    const account = await tx.bankAccount.findFirst({
      where: {
        isActive: true,
        accountType: input.method === "CASH" ? "CASH" : "BANK",
        ...(input.method === "BANK" ? { id: input.bankAccountId || "" } : {}),
      },
    });
    if (!account) throw new Error("Select a valid payment account.");
    if (asMoney(account.currentBalance).lt(amount)) throw new Error("The selected account balance is too low.");
    const reference = await nextReference(tx, "supplier-payment", "SPY");
    const payment = await tx.supplierPayment.create({
      data: {
        reference,
        supplierId: purchase.supplierId,
        purchaseId: purchase.id,
        amount,
        method: input.method,
        bankAccountId: account.id,
        paymentDate: new Date(input.paymentDate),
        note: input.note || null,
        createdById: actor.id,
      },
    });
    const paid = asMoney(purchase.paidAmount).plus(amount);
    const debt = asMoney(purchase.totalAmount).minus(paid);
    await tx.purchase.update({
      where: { id: purchase.id },
      data: {
        paidAmount: paid,
        debtAmount: debt,
        paymentStatus: debt.isZero() ? "PAID" : "PARTIAL",
      },
    });
    await tx.bankAccount.update({ where: { id: account.id }, data: { currentBalance: { decrement: amount } } });
    await tx.bankTransaction.create({
      data: {
        bankAccountId: account.id,
        type: "SUPPLIER_PAYMENT",
        direction: "OUT",
        amount,
        referenceNo: payment.id,
        description: `Supplier payment ${reference} for ${purchase.reference}`,
        transactionDate: payment.paymentDate,
        createdById: actor.id,
      },
    });
    await writeAudit(tx, actor, {
      action: "PAY",
      module: "Purchases",
      entityType: "SupplierPayment",
      entityId: payment.id,
    });
    return payment;
  });
}
