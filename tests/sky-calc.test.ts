import test from "node:test";
import assert from "node:assert/strict";
import { calculateArrangement, eligibility, lineTotal, paymentSummary, reconcileIssue } from "../lib/sky/calc";

test("40 percent advance on 25000 is 10000", () => {
  const arrangement = calculateArrangement(25000, { preset: "P40" });
  assert.equal(arrangement.advanceAmount.toFixed(2), "10000.00");
  assert.equal(arrangement.remainingAmount.toFixed(2), "15000.00");
});

test("partial payments satisfy advance only after the required amount", () => {
  const first = paymentSummary({
    total: 25000,
    advanceRequired: 10000,
    payments: [{ amount: 6000, verificationStatus: "VERIFIED" }],
    requireVerification: false,
  });
  assert.equal(first.advanceSatisfied, false);
  const second = paymentSummary({
    total: 25000,
    advanceRequired: 10000,
    payments: [
      { amount: 6000, verificationStatus: "VERIFIED" },
      { amount: 4000, verificationStatus: "VERIFIED" },
    ],
    requireVerification: false,
  });
  assert.equal(second.advanceSatisfied, true);
  assert.equal(second.outstanding.toFixed(2), "15000.00");
});

test("unverified payments do not count when verification is required", () => {
  const summary = paymentSummary({
    total: 20000,
    advanceRequired: 10000,
    payments: [{ amount: 10000, verificationStatus: "PENDING" }],
    requireVerification: true,
  });
  assert.equal(summary.advanceSatisfied, false);
});

test("material reconciliation does not exceed issued quantity", () => {
  const result = reconcileIssue({ issued: 100, consumed: 85, wasted: 5, returned: 10 });
  assert.equal(result.netDeduction.toFixed(4), "90.0000");
  assert.throws(() => reconcileIssue({ issued: 100, consumed: 90, wasted: 5, returned: 10 }));
});

test("pickup stays blocked until the balance is zero", () => {
  const blocked = eligibility({
    orderStatus: "READY",
    designRequired: true,
    designStatus: "APPROVED",
    productionStatus: "SENT_TO_STORE",
    storeStatus: "STORED",
    fulfillmentStatus: "AWAITING",
    advanceSatisfied: true,
    outstanding: 10000,
    hasActiveShelf: true,
    allProductionComplete: true,
  });
  assert.equal(blocked.pickupAllowed, false);
  const allowed = eligibility({
    orderStatus: "READY",
    designRequired: true,
    designStatus: "APPROVED",
    productionStatus: "SENT_TO_STORE",
    storeStatus: "STORED",
    fulfillmentStatus: "AWAITING",
    advanceSatisfied: true,
    outstanding: 0,
    hasActiveShelf: true,
    allProductionComplete: true,
  });
  assert.equal(allowed.pickupAllowed, true);
});

test("line totals use exact decimal arithmetic", () => {
  const result = lineTotal("2.5", "10.10", "0.25");
  assert.equal(result.lineTotal.toFixed(2), "25.00");
});
