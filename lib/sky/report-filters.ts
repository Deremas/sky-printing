export type ReportFilterKey =
  | "from"
  | "to"
  | "q"
  | "supplierId"
  | "itemId"
  | "customerId"
  | "categoryId"
  | "serviceId"
  | "shelfId"
  | "employeeId"
  | "designerId"
  | "status"
  | "source"
  | "paymentStatus"
  | "receiptStatus"
  | "stockStatus"
  | "movementType"
  | "paymentMethod"
  | "fulfillmentMethod"
  | "customerType";

export const CURRENT_STATE_REPORTS = new Set([
  "inventory-balance",
  "low-stock",
  "out-of-stock",
  "shelf-occupancy",
  "supplier-outstanding",
  "outstanding",
  "final-payment-pending",
  "incoming-orders",
  "stored-orders",
  "uncollected-orders",
  "storage-duration",
]);

export const REPORT_FILTERS: Record<string, ReportFilterKey[]> = {
  leads: ["from", "to", "source", "status", "employeeId"],
  "lead-conversion": ["from", "to", "source", "status"],
  customers: ["from", "to", "customerType", "status"],
  orders: ["from", "to", "customerId", "serviceId", "status"],
  "orders-by-service": ["from", "to", "customerId", "serviceId"],
  "orders-by-status": ["from", "to", "customerId", "status"],
  "overdue-orders": ["customerId", "serviceId", "status"],
  "follow-ups": ["from", "to", "customerId"],
  "design-jobs": ["from", "to", "designerId", "status"],
  "designer-workload": ["from", "to", "designerId"],
  "pending-approvals": ["from", "to", "designerId"],
  "approval-history": ["from", "to", "status"],
  revisions: ["from", "to"],
  "design-completion": ["from", "to", "designerId"],
  "production-orders": ["from", "to", "employeeId", "status", "serviceId"],
  "production-progress": ["from", "to", "employeeId", "status", "serviceId"],
  "completed-production": ["from", "to", "employeeId", "serviceId"],
  "overdue-production": ["employeeId", "status", "serviceId"],
  "material-usage": ["from", "to", "itemId", "employeeId"],
  wastage: ["from", "to", "itemId"],
  "material-reconciliation": ["from", "to", "itemId"],
  "incoming-orders": ["customerId", "shelfId", "fulfillmentMethod"],
  "stored-orders": ["customerId", "shelfId", "fulfillmentMethod", "paymentStatus"],
  "shelf-occupancy": ["shelfId"],
  "uncollected-orders": ["customerId", "shelfId", "fulfillmentMethod", "paymentStatus"],
  "storage-duration": ["customerId", "shelfId"],
  pickups: ["from", "to", "customerId", "status"],
  deliveries: ["from", "to", "customerId", "status"],
  "failed-deliveries": ["from", "to", "customerId"],
  "order-value": ["from", "to", "customerId", "status"],
  collections: ["from", "to", "customerId", "paymentMethod", "status"],
  advances: ["from", "to", "customerId", "paymentMethod"],
  outstanding: ["customerId", "paymentStatus"],
  "final-payment-pending": ["customerId"],
  "purchase-payments": ["from", "to", "supplierId", "paymentMethod"],
  "supplier-outstanding": ["supplierId"],
  "payment-reversals": ["from", "to", "customerId", "paymentMethod"],
  purchases: ["from", "to", "supplierId", "itemId", "paymentStatus", "receiptStatus"],
  "purchases-by-supplier": ["from", "to", "supplierId", "itemId", "paymentStatus", "receiptStatus"],
  "purchases-by-item": ["from", "to", "supplierId", "itemId"],
  "pending-receipt": ["from", "to", "supplierId", "itemId", "receiptStatus"],
  "purchase-payment-status": ["from", "to", "supplierId", "paymentStatus"],
  "supplier-history": ["from", "to", "supplierId", "itemId", "paymentStatus", "receiptStatus"],
  "inventory-balance": ["itemId", "categoryId", "stockStatus"],
  "inventory-movement": ["from", "to", "itemId", "categoryId", "movementType"],
  "stock-receipts": ["from", "to", "itemId"],
  "stock-issues": ["from", "to", "itemId"],
  "stock-returns": ["from", "to", "itemId"],
  "stock-adjustments": ["from", "to", "itemId", "movementType"],
  "opening-stock": ["from", "to", "itemId"],
  "low-stock": ["itemId", "categoryId"],
  "out-of-stock": ["itemId", "categoryId"],
  "bin-card": ["from", "to", "itemId"],
  "material-wastage": ["from", "to", "itemId"],
};

export function filtersForReport(id: string) {
  return REPORT_FILTERS[id] || ["from", "to"];
}
