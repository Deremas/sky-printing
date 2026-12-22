import { Prisma } from "@/lib/generated/prisma/client";

export const MONEY_SCALE = 2;
export const QTY_SCALE = 4;

export function asMoney(value: unknown): Prisma.Decimal {
  const normalized = value === null || value === undefined || value === "" ? 0 : value;
  return new Prisma.Decimal(String(normalized)).toDecimalPlaces(MONEY_SCALE, Prisma.Decimal.ROUND_HALF_UP);
}

export function asQty(value: unknown): Prisma.Decimal {
  const normalized = value === null || value === undefined || value === "" ? 0 : value;
  return new Prisma.Decimal(String(normalized)).toDecimalPlaces(QTY_SCALE, Prisma.Decimal.ROUND_HALF_UP);
}

export function moneyNumber(value: unknown): number {
  return asMoney(value).toNumber();
}

export function qtyNumber(value: unknown): number {
  return asQty(value).toNumber();
}

export type ArrangementInput = {
  preset: "P50" | "P40" | "P60" | "P100" | "CUSTOM_PERCENT" | "CUSTOM_AMOUNT";
  advancePercent?: number | string | null;
  advanceAmount?: number | string | null;
};

export function calculateArrangement(totalInput: unknown, input: ArrangementInput) {
  const total = asMoney(totalInput);
  if (total.lte(0)) throw new Error("Order total must be greater than zero.");

  let advance = asMoney(0);
  let percent: Prisma.Decimal | null = null;

  if (input.preset === "P50") percent = new Prisma.Decimal(50);
  else if (input.preset === "P40") percent = new Prisma.Decimal(40);
  else if (input.preset === "P60") percent = new Prisma.Decimal(60);
  else if (input.preset === "P100") percent = new Prisma.Decimal(100);
  else if (input.preset === "CUSTOM_PERCENT") {
    percent = new Prisma.Decimal(String(input.advancePercent ?? ""));
    if (!percent.isFinite() || percent.lte(0) || percent.gt(100)) {
      throw new Error("Custom advance percentage must be greater than 0 and at most 100.");
    }
  } else if (input.preset === "CUSTOM_AMOUNT") {
    advance = asMoney(input.advanceAmount);
    if (advance.lte(0) || advance.gt(total)) {
      throw new Error("Custom advance amount must be greater than zero and cannot exceed the order total.");
    }
  } else {
    throw new Error("Select a valid payment arrangement.");
  }

  if (percent) {
    advance = total.mul(percent).div(100).toDecimalPlaces(MONEY_SCALE, Prisma.Decimal.ROUND_HALF_UP);
  }

  const remaining = total.minus(advance);
  return {
    preset: input.preset,
    advancePercent: percent,
    advanceAmount: advance,
    remainingAmount: remaining,
  };
}

export function paymentSummary(input: {
  total: unknown;
  advanceRequired: unknown;
  payments: Array<{ amount: unknown; verificationStatus: string; reversedAt?: Date | string | null }>;
  requireVerification: boolean;
}) {
  const total = asMoney(input.total);
  const advanceRequired = asMoney(input.advanceRequired);
  const valid = input.payments.filter((payment) => {
    if (payment.reversedAt) return false;
    if (payment.verificationStatus === "REVERSED") return false;
    if (input.requireVerification) return payment.verificationStatus === "VERIFIED";
    return payment.verificationStatus === "VERIFIED" || payment.verificationStatus === "PENDING";
  });
  const totalPaid = valid.reduce((sum, payment) => sum.plus(asMoney(payment.amount)), asMoney(0));
  const outstanding = Prisma.Decimal.max(total.minus(totalPaid), asMoney(0));
  const advanceReceived = Prisma.Decimal.min(totalPaid, advanceRequired);
  const advanceShortfall = Prisma.Decimal.max(advanceRequired.minus(totalPaid), asMoney(0));
  const advanceSatisfied = totalPaid.gte(advanceRequired);
  const paymentStatus = totalPaid.lte(0) ? "UNPAID" : totalPaid.gte(total) ? "FULLY_PAID" : "PARTIALLY_PAID";
  return {
    total,
    totalPaid,
    outstanding,
    advanceRequired,
    advanceReceived,
    advanceShortfall,
    advanceSatisfied,
    paymentStatus,
  };
}

export function lineTotal(quantity: unknown, unitPrice: unknown, discount: unknown) {
  const qty = asQty(quantity);
  const price = asMoney(unitPrice);
  const disc = asMoney(discount);
  if (qty.lte(0)) throw new Error("Quantity must be greater than zero.");
  if (price.lt(0)) throw new Error("Unit price cannot be negative.");
  if (disc.lt(0)) throw new Error("Discount cannot be negative.");
  const gross = price.mul(qty).toDecimalPlaces(MONEY_SCALE, Prisma.Decimal.ROUND_HALF_UP);
  if (disc.gt(gross)) throw new Error("Discount cannot exceed the line total.");
  return { gross, discount: disc, lineTotal: gross.minus(disc) };
}

export function reconcileIssue(input: {
  issued: unknown;
  consumed: unknown;
  wasted: unknown;
  returned: unknown;
}) {
  const issued = asQty(input.issued);
  const consumed = asQty(input.consumed);
  const wasted = asQty(input.wasted);
  const returned = asQty(input.returned);
  if ([issued, consumed, wasted, returned].some((value) => value.lt(0))) {
    throw new Error("Material quantities cannot be negative.");
  }
  const accounted = consumed.plus(wasted).plus(returned);
  if (accounted.gt(issued)) {
    throw new Error("Consumed, wasted, and returned quantities cannot exceed the issued quantity.");
  }
  return {
    issued,
    consumed,
    wasted,
    returned,
    unaccounted: issued.minus(accounted),
    netDeduction: issued.minus(returned),
  };
}

export type EligibilityOrder = {
  orderStatus: string;
  designRequired: boolean;
  designStatus: string;
  productionStatus: string;
  storeStatus: string;
  fulfillmentStatus: string;
  advanceSatisfied: boolean;
  outstanding: unknown;
  hasActiveShelf: boolean;
  allProductionComplete: boolean;
};

export function eligibility(order: EligibilityOrder) {
  const outstanding = asMoney(order.outstanding);
  const cancelled = order.orderStatus === "CANCELLED";
  const draft = order.orderStatus === "DRAFT";
  const designAllowed = !cancelled && !draft && order.designRequired && order.advanceSatisfied && order.designStatus !== "APPROVED";
  const productionAllowed =
    !cancelled &&
    !draft &&
    order.advanceSatisfied &&
    (!order.designRequired || order.designStatus === "APPROVED") &&
    order.productionStatus !== "SENT_TO_STORE";
  const storeReceiptAllowed = !cancelled && order.allProductionComplete && order.productionStatus === "SENT_TO_STORE" && order.storeStatus !== "STORED";
  const pickupAllowed =
    !cancelled &&
    order.storeStatus === "STORED" &&
    order.hasActiveShelf &&
    outstanding.isZero() &&
    order.fulfillmentStatus !== "COLLECTED" &&
    order.fulfillmentStatus !== "DELIVERED";
  const dispatchAllowed =
    !cancelled &&
    order.storeStatus === "STORED" &&
    order.hasActiveShelf &&
    outstanding.isZero() &&
    order.fulfillmentStatus !== "DISPATCHED" &&
    order.fulfillmentStatus !== "DELIVERED" &&
    order.fulfillmentStatus !== "COLLECTED";

  const blocks: string[] = [];
  if (draft) blocks.push("Confirm the order before operational work can start.");
  if (!draft && !cancelled && !order.advanceSatisfied) blocks.push("Required advance payment has not been received.");
  if (order.designRequired && order.designStatus !== "APPROVED" && order.advanceSatisfied) {
    blocks.push("Design approval is pending.");
  }
  if (!order.allProductionComplete && order.productionStatus !== "NOT_STARTED") {
    blocks.push("Production is not complete for every required job.");
  }
  if (order.productionStatus === "COMPLETED") blocks.push("Production is complete, but the order has not been sent to Store.");
  if (order.storeStatus === "INCOMING") blocks.push("Store receipt is pending.");
  if (order.storeStatus === "STORED" && !outstanding.isZero()) {
    blocks.push("Outstanding payment must be settled before pickup or delivery dispatch.");
  }

  return {
    designAllowed,
    productionAllowed,
    storeReceiptAllowed,
    pickupAllowed,
    dispatchAllowed,
    blocks,
  };
}
