export function workflowStage(order: {
  orderStatus: string;
  designRequired: boolean;
  designStatus: string;
  productionStatus: string;
  storeStatus: string;
  fulfillmentMethod: string;
  fulfillmentStatus: string;
}) {
  if (order.orderStatus === "DRAFT") return "DRAFT";
  if (order.orderStatus === "CANCELLED") return "CANCELLED";
  if (order.orderStatus === "COMPLETED") return "COMPLETED";
  if (order.orderStatus === "OUT_FOR_DELIVERY" || order.fulfillmentStatus === "DISPATCHED") return "OUT_FOR_DELIVERY";
  if (order.storeStatus === "STORED") return order.fulfillmentMethod === "DELIVERY" ? "READY_FOR_DELIVERY" : "READY_FOR_COLLECTION";
  if (order.storeStatus === "INCOMING" || order.storeStatus === "RETURNED" || order.storeStatus === "DISCREPANCY") return "AWAITING_STORE";
  if (order.designRequired && !["APPROVED", "NOT_REQUIRED"].includes(order.designStatus)) {
    return order.designStatus === "AWAITING_APPROVAL" ? "AWAITING_DESIGN_APPROVAL" : "DESIGN";
  }
  if (["IN_PROGRESS", "COMPLETED", "SENT_TO_STORE"].includes(order.productionStatus) || order.orderStatus === "IN_PROGRESS") return "PRODUCTION";
  if (order.orderStatus === "AWAITING_ADVANCE") return "AWAITING_ADVANCE";
  return order.orderStatus;
}
