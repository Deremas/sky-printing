import type { Actor } from "@/lib/sky/actor";
import { assertCan } from "@/lib/sky/actor";
import { asMoney } from "@/lib/sky/calc";
import { writeAudit } from "@/lib/sky/audit";
import { nextReference } from "@/lib/sky/numbering";
import { openOperationalWork, refreshOrderFinancials } from "@/lib/sky/orders";
import { getSetting } from "@/lib/sky/settings";
import { runSerializable } from "@/lib/sky/tx";

export async function recordPayment(actor: Actor, input: {
  orderId: string;
  payerName: string;
  amount: number | string;
  paymentDate: string;
  method: "CASH" | "BANK";
  bankAccountId?: string | null;
  transactionRef?: string;
  notes?: string;
  idempotencyKey?: string;
}) {
  assertCan(actor, "payments.record");
  const amount = asMoney(input.amount);
  if (amount.lte(0)) throw new Error("Payment amount must be greater than zero.");
  if (!input.payerName.trim()) throw new Error("Payer name is required.");

  return runSerializable(async (tx) => {
    if (input.idempotencyKey) {
      const duplicate = await tx.customerPayment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (duplicate) return duplicate;
    }
    const order = await tx.customerOrder.findUnique({ where: { id: input.orderId } });
    if (!order) throw new Error("Order was not found.");
    if (order.orderStatus === "DRAFT" || order.orderStatus === "CANCELLED") {
      throw new Error("Payments can be recorded only on confirmed active orders.");
    }
    const current = await refreshOrderFinancials(tx, order.id);
    if (amount.gt(current.outstanding)) throw new Error("Payment cannot exceed the outstanding balance.");

    const accountType = input.method === "CASH" ? "CASH" : "BANK";
    const account = await tx.bankAccount.findFirst({
      where: {
        isActive: true,
        accountType,
        ...(input.method === "BANK" ? { id: input.bankAccountId || "" } : {}),
      },
    });
    if (!account) throw new Error("Select a valid receiving account.");

    const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
    const canVerify = actor.role === "Super Admin" || actor.permissions.includes("payments.verify");
    const verificationStatus = requireVerification && !canVerify ? "PENDING" : "VERIFIED";
    const reference = await nextReference(tx, "payment", "PAY");

    const payment = await tx.customerPayment.create({
      data: {
        reference,
        idempotencyKey: input.idempotencyKey || null,
        customerId: order.customerId,
        orderId: order.id,
        payerName: input.payerName.trim(),
        amount,
        paymentDate: new Date(input.paymentDate),
        method: input.method,
        bankAccountId: account.id,
        transactionRef: input.transactionRef || null,
        recordedById: actor.id,
        verificationStatus,
        notes: input.notes || null,
      },
    });

    if (verificationStatus === "VERIFIED") {
      await tx.bankAccount.update({
        where: { id: account.id },
        data: { currentBalance: { increment: amount } },
      });
      await tx.bankTransaction.create({
        data: {
          bankAccountId: account.id,
          type: "CUSTOMER_PAYMENT",
          direction: "IN",
          amount,
          referenceNo: payment.id,
          description: `Payment ${payment.reference} for ${order.reference}`,
          transactionDate: payment.paymentDate,
          createdById: actor.id,
        },
      });
    }

    await writeAudit(tx, actor, {
      action: "CREATE",
      module: "Payments",
      entityType: "CustomerPayment",
      entityId: payment.id,
      newData: { reference, orderId: order.id, amount: amount.toString(), verificationStatus },
    });

    const before = current.advanceSatisfied;
    const summary = await openOperationalWork(tx, order.id);
    if (!before && summary.advanceSatisfied) {
      await writeAudit(tx, actor, {
        action: "ADVANCE_SATISFIED",
        module: "Payments",
        entityType: "CustomerOrder",
        entityId: order.id,
        newData: { totalPaid: summary.totalPaid.toString() },
      });
    }
    return payment;
  });
}

export async function verifyPayment(actor: Actor, paymentId: string) {
  return runSerializable(async (tx) => {
    const payment = await tx.customerPayment.findUnique({ where: { id: paymentId }, include: { order: true } });
    if (!payment || payment.reversedAt) throw new Error("Payment was not found.");
    if (payment.verificationStatus === "VERIFIED") return payment;
    if (!payment.bankAccountId) throw new Error("This payment has no receiving account.");
    await tx.customerPayment.update({ where: { id: paymentId }, data: { verificationStatus: "VERIFIED" } });
    await tx.bankAccount.update({
      where: { id: payment.bankAccountId },
      data: { currentBalance: { increment: payment.amount } },
    });
    await tx.bankTransaction.create({
      data: {
        bankAccountId: payment.bankAccountId,
        type: "CUSTOMER_PAYMENT",
        direction: "IN",
        amount: payment.amount,
        referenceNo: payment.id,
        description: `Verified payment ${payment.reference}`,
        transactionDate: payment.paymentDate,
        createdById: actor.id,
      },
    });
    await writeAudit(tx, actor, {
      action: "VERIFY",
      module: "Payments",
      entityType: "CustomerPayment",
      entityId: payment.id,
    });
    await openOperationalWork(tx, payment.orderId);
    return payment;
  });
}

export async function reversePayment(actor: Actor, paymentId: string, reason: string) {
  if (!reason || reason.trim().length < 5) throw new Error("A reversal reason is required.");
  return runSerializable(async (tx) => {
    const payment = await tx.customerPayment.findUnique({ where: { id: paymentId }, include: { order: true } });
    if (!payment || payment.reversedAt) throw new Error("Payment was not found or is already reversed.");
    if (payment.order.orderStatus === "COMPLETED" || ["COLLECTED", "DELIVERED"].includes(payment.order.fulfillmentStatus)) {
      throw new Error("A payment cannot be reversed after the order has been handed over.");
    }
    if (payment.verificationStatus === "VERIFIED" && payment.bankAccountId) {
      const account = await tx.bankAccount.findUniqueOrThrow({ where: { id: payment.bankAccountId } });
      if (asMoney(account.currentBalance).lt(asMoney(payment.amount))) {
        throw new Error("The receiving account balance is too low to reverse this payment.");
      }
      await tx.bankAccount.update({
        where: { id: account.id },
        data: { currentBalance: { decrement: payment.amount } },
      });
      await tx.bankTransaction.create({
        data: {
          bankAccountId: account.id,
          type: "CUSTOMER_PAYMENT_REVERSAL",
          direction: "OUT",
          amount: payment.amount,
          referenceNo: payment.id,
          description: `Reversal of ${payment.reference}`,
          transactionDate: new Date(),
          createdById: actor.id,
        },
      });
    }
    await tx.customerPayment.update({
      where: { id: paymentId },
      data: {
        verificationStatus: "REVERSED",
        reversedAt: new Date(),
        reversalReason: reason,
        reversedById: actor.id,
      },
    });
    await writeAudit(tx, actor, {
      action: "REVERSE",
      module: "Payments",
      entityType: "CustomerPayment",
      entityId: payment.id,
      reason,
    });
    await refreshOrderFinancials(tx, payment.orderId);
  });
}
