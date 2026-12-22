import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/sky/actor";
import { can } from "@/lib/sky/actor";
import { paymentSummary } from "@/lib/sky/calc";
import { getSetting } from "@/lib/sky/settings";
import { label } from "@/lib/sky/labels";
import { filtersForReport } from "@/lib/sky/report-filters";
import { qty } from "@/lib/client/format";

export type ReportColumn = { key: string; header: string; align?: "left" | "right"; kind?: "status" | "money" | "qty" | "text" };

export type ReportResult = {
  title: string;
  filters: Record<string, string>;
  metrics: Array<{ label: string; value: string }>;
  columns: ReportColumn[];
  rows: Array<Record<string, string | number>>;
  totals?: Record<string, string | number>;
};

function range(search: URLSearchParams) {
  const from = search.get("from");
  const to = search.get("to");
  if (from && to && from > to) throw new Error("From date cannot be later than To date.");
  return {
    from,
    to,
    date: from || to ? { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}) } : undefined,
  };
}

function money(value: unknown) {
  return Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function moneyEtb(value: unknown) {
  return `${money(value)} ETB`;
}

function param(search: URLSearchParams, key: string) {
  return search.get(key) || "";
}

function stockStatus(available: number, minStock: number) {
  if (available <= 0) return "OUT_OF_STOCK";
  if (available <= minStock) return "LOW_STOCK";
  return "IN_STOCK";
}

function titleOf(id: string) {
  return REPORT_CATALOG.flatMap((group) => group.reports).find((report) => report.id === id)?.title || id;
}

function collectedFilters(search: URLSearchParams) {
  const keys = ["from", "to", "q", "supplierId", "itemId", "customerId", "categoryId", "serviceId", "shelfId", "employeeId", "designerId", "status", "source", "paymentStatus", "receiptStatus", "stockStatus", "movementType", "paymentMethod", "fulfillmentMethod", "customerType"];
  return Object.fromEntries(keys.map((key) => [key, param(search, key)]));
}

export const REPORT_CATALOG: Array<{ module: string; href: string; reports: Array<{ id: string; title: string }> }> = [
  {
    module: "Customer Service",
    href: "/reports/customer-service",
    reports: [
      { id: "leads", title: "Leads Report" },
      { id: "lead-conversion", title: "Lead Conversion Report" },
      { id: "customers", title: "Customer Report" },
      { id: "orders", title: "Customer Order Report" },
      { id: "orders-by-service", title: "Orders by Service" },
      { id: "orders-by-status", title: "Orders by Status" },
      { id: "overdue-orders", title: "Overdue Orders" },
      { id: "follow-ups", title: "Customer Follow-up Report" },
    ],
  },
  {
    module: "Design Room",
    href: "/reports/design",
    reports: [
      { id: "design-jobs", title: "Design Jobs Report" },
      { id: "designer-workload", title: "Designer Workload Report" },
      { id: "pending-approvals", title: "Pending Approvals Report" },
      { id: "approval-history", title: "Design Approval History" },
      { id: "revisions", title: "Revision Report" },
      { id: "design-completion", title: "Design Completion Report" },
    ],
  },
  {
    module: "Production",
    href: "/reports/production",
    reports: [
      { id: "production-orders", title: "Production Orders Report" },
      { id: "production-progress", title: "Production Progress Report" },
      { id: "completed-production", title: "Completed Production Report" },
      { id: "overdue-production", title: "Overdue Production Jobs" },
      { id: "material-usage", title: "Material Usage Report" },
      { id: "wastage", title: "Wastage Report" },
      { id: "material-reconciliation", title: "Production Material Reconciliation Report" },
    ],
  },
  {
    module: "Store",
    href: "/reports/store",
    reports: [
      { id: "incoming-orders", title: "Incoming Orders Report" },
      { id: "stored-orders", title: "Stored Orders Report" },
      { id: "shelf-occupancy", title: "Shelf Occupancy Report" },
      { id: "uncollected-orders", title: "Uncollected Orders Report" },
      { id: "storage-duration", title: "Storage Duration Report" },
      { id: "pickups", title: "Customer Pickup Report" },
      { id: "deliveries", title: "Delivery Report" },
      { id: "failed-deliveries", title: "Failed and Returned Deliveries Report" },
    ],
  },
  {
    module: "Finance",
    href: "/reports/finance",
    reports: [
      { id: "order-value", title: "Confirmed Order Value Report" },
      { id: "collections", title: "Customer Payment Collections Report" },
      { id: "advances", title: "Advance Payment Report" },
      { id: "outstanding", title: "Outstanding Customer Balance Report" },
      { id: "final-payment-pending", title: "Final Payment Pending Report" },
      { id: "purchase-payments", title: "Purchase Payment Report" },
      { id: "supplier-outstanding", title: "Supplier Outstanding Balance Report" },
      { id: "payment-reversals", title: "Payment Reversal Report" },
    ],
  },
  {
    module: "Purchases",
    href: "/reports/purchases",
    reports: [
      { id: "purchases", title: "Purchases Report" },
      { id: "purchases-by-supplier", title: "Purchases by Supplier" },
      { id: "purchases-by-item", title: "Purchases by Item" },
      { id: "pending-receipt", title: "Pending Receipt Report" },
      { id: "purchase-payment-status", title: "Purchase Payment Status Report" },
      { id: "supplier-history", title: "Supplier Purchase History" },
    ],
  },
  {
    module: "Stock",
    href: "/reports/stock",
    reports: [
      { id: "inventory-balance", title: "Inventory Balance Report" },
      { id: "inventory-movement", title: "Inventory Movement Report" },
      { id: "stock-receipts", title: "Stock Receipt Report" },
      { id: "stock-issues", title: "Stock Issue Report" },
      { id: "stock-returns", title: "Stock Return Report" },
      { id: "stock-adjustments", title: "Stock Adjustment Report" },
      { id: "opening-stock", title: "Opening Stock Report" },
      { id: "low-stock", title: "Low Stock Report" },
      { id: "out-of-stock", title: "Out of Stock Report" },
      { id: "bin-card", title: "Bin Card Report" },
      { id: "material-wastage", title: "Material Wastage Report" },
    ],
  },
];

export async function runReport(actor: Actor, id: string, search: URLSearchParams): Promise<ReportResult> {
  const { from, to, date } = range(search);
  const filters = collectedFilters(search);
  const allowed = new Set(filtersForReport(id));
  if (!allowed.has("from")) {
    filters.from = "";
    filters.to = "";
  }
  const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
  const useDate = allowed.has("from") ? date : undefined;
  const status = allowed.has("status") ? param(search, "status") : "";
  const source = allowed.has("source") ? param(search, "source") : "";
  const supplierId = allowed.has("supplierId") ? param(search, "supplierId") : "";
  const itemId = allowed.has("itemId") ? param(search, "itemId") : "";
  const customerId = allowed.has("customerId") ? param(search, "customerId") : "";
  const categoryId = allowed.has("categoryId") ? param(search, "categoryId") : "";
  const serviceId = allowed.has("serviceId") ? param(search, "serviceId") : "";
  const shelfId = allowed.has("shelfId") ? param(search, "shelfId") : "";
  const employeeId = allowed.has("employeeId") ? param(search, "employeeId") : "";
  const designerId = allowed.has("designerId") ? param(search, "designerId") : "";
  const paymentStatus = allowed.has("paymentStatus") ? param(search, "paymentStatus") : "";
  const receiptStatus = allowed.has("receiptStatus") ? param(search, "receiptStatus") : "";
  const stockStatusFilter = allowed.has("stockStatus") ? param(search, "stockStatus") : "";
  const movementType = allowed.has("movementType") ? param(search, "movementType") : "";
  const paymentMethod = allowed.has("paymentMethod") ? param(search, "paymentMethod") : "";
  const fulfillmentMethod = allowed.has("fulfillmentMethod") ? param(search, "fulfillmentMethod") : "";
  const customerType = allowed.has("customerType") ? param(search, "customerType") : "";

  if (id === "leads" || id === "lead-conversion") {
    const rows = await prisma.lead.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(source ? { source } : {}),
        ...(status ? { status } : {}),
        ...(employeeId ? { assignedToId: employeeId } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    const converted = rows.filter((row) => row.status === "CONVERTED").length;
    return {
      title: id === "leads" ? "Leads Report" : "Lead Conversion Report",
      filters,
      metrics: [
        { label: "Leads", value: String(rows.length) },
        { label: "Converted", value: String(converted) },
        { label: "Conversion rate", value: rows.length ? `${((converted / rows.length) * 100).toFixed(1)}%` : "0%" },
      ],
      columns: [
        { key: "reference", header: "Reference" },
        { key: "contactName", header: "Contact" },
        { key: "source", header: "Source" },
        { key: "status", header: "Status", kind: "status" },
        { key: "createdAt", header: "Created" },
      ],
      rows: rows.map((row) => ({ reference: row.reference, contactName: row.contactName, source: label(row.source), status: row.status, createdAt: row.createdAt.toISOString().slice(0, 10) })),
    };
  }

  if (id === "customers") {
    const rows = await prisma.customer.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(customerType ? { type: customerType } : {}),
        ...(status === "ACTIVE" ? { isActive: true } : status === "INACTIVE" ? { isActive: false } : {}),
      },
      include: { orders: true },
      orderBy: { name: "asc" },
    });
    return {
      title: "Customer Report",
      filters,
      metrics: [
        { label: "Customers", value: String(rows.length) },
        { label: "Active", value: String(rows.filter((row) => row.isActive).length) },
      ],
      columns: [
        { key: "code", header: "Code" },
        { key: "name", header: "Name" },
        { key: "type", header: "Type" },
        { key: "phone", header: "Phone" },
        { key: "orders", header: "Orders", align: "right" },
        { key: "status", header: "Status", kind: "status" },
      ],
      rows: rows.map((row) => ({ code: row.code, name: row.name, type: label(row.type), phone: row.phone || "", orders: row.orders.length, status: row.isActive ? "Active" : "Inactive" })),
    };
  }

  if (["orders", "orders-by-service", "orders-by-status", "overdue-orders", "order-value"].includes(id)) {
    const orders = await prisma.customerOrder.findMany({
      where: {
        orderStatus: { notIn: ["DRAFT"] },
        ...(useDate ? { orderDate: useDate } : {}),
        ...(customerId ? { customerId } : {}),
        ...(status ? { orderStatus: status } : {}),
        ...(serviceId ? { lines: { some: { serviceId } } } : {}),
        ...(id === "overdue-orders" ? { expectedCompletionDate: { lt: new Date() }, orderStatus: { notIn: ["COMPLETED", "CANCELLED", "DRAFT"] } } : {}),
      },
      include: { customer: true, lines: { include: { service: true } }, payments: true },
      orderBy: { orderDate: "desc" },
    });
    if (id === "orders-by-service") {
      const map = new Map<string, { service: string; orders: number; quantity: number; value: number }>();
      for (const order of orders) {
        for (const line of order.lines) {
          if (serviceId && line.serviceId !== serviceId) continue;
          const current = map.get(line.serviceId) || { service: line.service.name, orders: 0, quantity: 0, value: 0 };
          current.orders += 1;
          current.quantity += Number(line.quantity);
          current.value += Number(line.lineTotal);
          map.set(line.serviceId, current);
        }
      }
      const rows = [...map.values()];
      return {
        title: "Orders by Service",
        filters,
        metrics: [
          { label: "Services", value: String(rows.length) },
          { label: "Order value", value: moneyEtb(rows.reduce((sum, row) => sum + row.value, 0)) },
        ],
        columns: [
          { key: "service", header: "Service" },
          { key: "orders", header: "Lines", align: "right" },
          { key: "quantity", header: "Quantity", align: "right", kind: "qty" },
          { key: "value", header: "Value (ETB)", align: "right", kind: "money" },
        ],
        rows: rows.map((row) => ({ ...row, quantity: qty(row.quantity), value: money(row.value) })),
      };
    }
    if (id === "orders-by-status") {
      const map = new Map<string, number>();
      for (const order of orders) map.set(order.orderStatus, (map.get(order.orderStatus) || 0) + 1);
      return {
        title: "Orders by Status",
        filters,
        metrics: [{ label: "Orders", value: String(orders.length) }],
        columns: [{ key: "status", header: "Status", kind: "status" }, { key: "count", header: "Orders", align: "right" }],
        rows: [...map.entries()].map(([orderStatus, count]) => ({ status: orderStatus, count })),
      };
    }
    const confirmedValue = orders.filter((order) => order.orderStatus !== "CANCELLED").reduce((sum, order) => sum + Number(order.total), 0);
    return {
      title: id === "order-value" ? "Confirmed Order Value Report" : id === "overdue-orders" ? "Overdue Orders" : "Customer Order Report",
      filters,
      metrics: [
        { label: "Orders", value: String(orders.length) },
        { label: "Confirmed order value", value: moneyEtb(confirmedValue) },
      ],
      columns: [
        { key: "reference", header: "Order" },
        { key: "customer", header: "Customer" },
        { key: "status", header: "Status", kind: "status" },
        { key: "total", header: "Total (ETB)", align: "right", kind: "money" },
        { key: "paid", header: "Paid (ETB)", align: "right", kind: "money" },
      ],
      rows: orders.map((order) => ({ reference: order.reference, customer: order.customer.name, status: order.orderStatus, total: money(order.total), paid: money(order.totalPaid) })),
      totals: { total: money(confirmedValue) },
    };
  }

  if (id === "follow-ups") {
    const rows = await prisma.customerCommunication.findMany({
      where: {
        ...(useDate ? { contactedAt: useDate } : {}),
        ...(customerId ? { OR: [{ order: { customerId } }, { lead: { customerId } }] } : {}),
      },
      include: { order: { include: { customer: true } }, lead: true },
      orderBy: { contactedAt: "desc" },
    });
    return {
      title: "Customer Follow-up Report",
      filters,
      metrics: [{ label: "Communications", value: String(rows.length) }],
      columns: [{ key: "when", header: "Date" }, { key: "subject", header: "Order or lead" }, { key: "customer", header: "Customer" }, { key: "method", header: "Method" }, { key: "outcome", header: "Outcome" }],
      rows: rows.map((row) => ({ when: row.contactedAt.toISOString().slice(0, 10), subject: row.order?.reference || row.lead?.reference || "", customer: row.order?.customer.name || row.lead?.contactName || "", method: label(row.method), outcome: label(row.outcome) })),
    };
  }

  if (["design-jobs", "designer-workload", "pending-approvals", "design-completion"].includes(id)) {
    const jobs = await prisma.designJob.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(designerId ? { assignedToId: designerId } : {}),
        ...(status ? { status } : {}),
        ...(id === "pending-approvals" ? { status: "AWAITING_APPROVAL" } : {}),
        ...(id === "design-completion" ? { status: "APPROVED" } : {}),
      },
      include: { order: { include: { customer: true } }, versions: true },
    });
    if (id === "designer-workload") {
      const users = await prisma.user.findMany({ where: { isActive: true, ...(designerId ? { id: designerId } : {}) } });
      const rows = users.map((user) => ({ designer: `${user.firstName} ${user.lastName || ""}`.trim(), jobs: jobs.filter((job) => job.assignedToId === user.id).length })).filter((row) => Number(row.jobs) > 0);
      return {
        title: "Designer Workload Report",
        filters,
        metrics: [{ label: "Open jobs", value: String(jobs.filter((job) => job.status !== "APPROVED").length) }],
        columns: [{ key: "designer", header: "Designer" }, { key: "jobs", header: "Assigned jobs", align: "right" }],
        rows,
      };
    }
    return {
      title: id === "pending-approvals" ? "Pending Approvals Report" : id === "design-completion" ? "Design Completion Report" : "Design Jobs Report",
      filters,
      metrics: [{ label: "Jobs", value: String(jobs.length) }],
      columns: [{ key: "reference", header: "Job" }, { key: "order", header: "Order" }, { key: "customer", header: "Customer" }, { key: "status", header: "Status", kind: "status" }],
      rows: jobs.map((job) => ({ reference: job.reference, order: job.order.reference, customer: job.order.customer.name, status: job.status })),
    };
  }

  if (id === "approval-history" || id === "revisions") {
    const rows = await prisma.designApproval.findMany({
      where: {
        ...(useDate ? { decidedAt: useDate } : {}),
        ...(status ? { decision: status } : {}),
        ...(id === "revisions" ? { decision: { in: ["REVISION", "REJECTED"] } } : {}),
      },
      include: { job: true, version: true },
      orderBy: { decidedAt: "desc" },
    });
    return {
      title: id === "revisions" ? "Revision Report" : "Design Approval History",
      filters,
      metrics: [{ label: "Decisions", value: String(rows.length) }],
      columns: [{ key: "job", header: "Job" }, { key: "version", header: "Version", align: "right" }, { key: "type", header: "Type" }, { key: "decision", header: "Decision", kind: "status" }],
      rows: rows.map((row) => ({ job: row.job.reference, version: row.version.versionNo, type: label(row.approvalType), decision: row.decision })),
    };
  }

  if (["production-orders", "production-progress", "completed-production", "overdue-production"].includes(id)) {
    const jobs = await prisma.productionJob.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(employeeId ? { assignedToId: employeeId } : {}),
        ...(status ? { status } : {}),
        ...(serviceId ? { order: { lines: { some: { serviceId } } } } : {}),
        ...(id === "completed-production" ? { status: { in: ["COMPLETED", "SENT_TO_STORE"] } } : {}),
        ...(id === "overdue-production" ? { expectedDate: { lt: new Date() }, status: { notIn: ["COMPLETED", "SENT_TO_STORE"] } } : {}),
        ...(id === "production-progress" ? { status: { in: ["SCHEDULED", "IN_PRODUCTION", "ON_HOLD", "QUALITY_CHECK"] } } : {}),
      },
      include: { order: { include: { customer: true, lines: { include: { service: true } } } } },
    });
    return {
      title: titleOf(id),
      filters,
      metrics: [{ label: "Jobs", value: String(jobs.length) }],
      columns: [
        { key: "reference", header: "Job" },
        { key: "order", header: "Order" },
        { key: "customer", header: "Customer" },
        { key: "service", header: "Service" },
        { key: "status", header: "Status", kind: "status" },
      ],
      rows: jobs.map((job) => ({ reference: job.reference, order: job.order.reference, customer: job.order.customer.name, service: job.order.lines.map((line) => line.service.name).join(", "), status: job.status })),
    };
  }

  if (["material-usage", "wastage", "material-reconciliation", "material-wastage"].includes(id)) {
    const issues = await prisma.materialIssue.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(itemId ? { itemId } : {}),
        ...(employeeId ? { issuedById: employeeId } : {}),
      },
      include: { job: { include: { order: true } } },
      orderBy: { createdAt: "desc" },
    });
    const items = await prisma.item.findMany({ include: { baseUnit: true } });
    const rows = issues
      .filter((issue) => (id === "wastage" || id === "material-wastage" ? Number(issue.wastedBase) > 0 : true))
      .map((issue) => {
        const item = items.find((entry) => entry.id === issue.itemId);
        return {
          reference: issue.reference,
          job: issue.job.reference,
          order: issue.job.order.reference,
          item: item?.name || issue.itemId,
          unit: item?.baseUnit.shortName || issue.unitName || "",
          issued: qty(issue.issuedBase),
          consumed: qty(issue.consumedBase),
          wasted: qty(issue.wastedBase),
          returned: qty(issue.returnedBase),
        };
      });
    return {
      title: id.includes("wastage") ? "Wastage Report" : id === "material-reconciliation" ? "Production Material Reconciliation Report" : "Material Usage Report",
      filters,
      metrics: [
        { label: "Issues", value: String(rows.length) },
        { label: "Items", value: String(new Set(rows.map((row) => row.item)).size) },
      ],
      columns: [
        { key: "reference", header: "Issue" },
        { key: "job", header: "Job" },
        { key: "item", header: "Item" },
        { key: "issued", header: "Issued", align: "right", kind: "qty" },
        { key: "consumed", header: "Consumed", align: "right", kind: "qty" },
        { key: "wasted", header: "Wasted", align: "right", kind: "qty" },
        { key: "returned", header: "Returned", align: "right", kind: "qty" },
        { key: "unit", header: "Unit" },
      ],
      rows,
    };
  }

  if (["incoming-orders", "stored-orders", "uncollected-orders", "storage-duration", "shelf-occupancy"].includes(id)) {
    if (id === "shelf-occupancy") {
      const shelves = await prisma.shelf.findMany({
        where: shelfId ? { id: shelfId } : {},
        include: { assignments: { where: { isActive: true } } },
      });
      return {
        title: "Shelf Occupancy Report",
        filters,
        metrics: [
          { label: "Shelves", value: String(shelves.length) },
          { label: "Active assignments", value: String(shelves.reduce((sum, shelf) => sum + shelf.assignments.length, 0)) },
        ],
        columns: [{ key: "code", header: "Shelf" }, { key: "name", header: "Name" }, { key: "orders", header: "Stored orders", align: "right" }],
        rows: shelves.map((shelf) => ({ code: shelf.code, name: shelf.name, orders: shelf.assignments.length })),
      };
    }
    const orders = await prisma.customerOrder.findMany({
      where: {
        ...(id === "incoming-orders" ? { storeStatus: { in: ["INCOMING", "RETURNED"] } } : { storeStatus: "STORED" }),
        ...(customerId ? { customerId } : {}),
        ...(fulfillmentMethod ? { fulfillmentMethod } : {}),
        ...(shelfId ? { shelfAssignments: { some: { isActive: true, shelfId } } } : {}),
      },
      include: { customer: true, payments: true, shelfAssignments: { where: { isActive: true }, include: { shelf: true } } },
    });
    const rows = orders.map((order) => {
      const summary = paymentSummary({ total: order.total, advanceRequired: order.advanceRequired, payments: order.payments, requireVerification });
      return {
        reference: order.reference,
        customer: order.customer.name,
        shelf: order.shelfAssignments[0]?.shelf.name || "",
        status: order.storeStatus,
        fulfillment: order.fulfillmentMethod,
        payment: summary.paymentStatus,
        outstanding: money(summary.outstanding),
        days: order.shelfAssignments[0] ? Math.floor((Date.now() - order.shelfAssignments[0].assignedAt.getTime()) / 86400000) : 0,
      };
    }).filter((row) => !paymentStatus || row.payment === paymentStatus);
    return {
      title: titleOf(id),
      filters,
      metrics: [{ label: "Orders", value: String(rows.length) }],
      columns: [
        { key: "reference", header: "Order" },
        { key: "customer", header: "Customer" },
        { key: "shelf", header: "Shelf" },
        { key: "fulfillment", header: "Fulfillment", kind: "status" },
        { key: "status", header: "Store status", kind: "status" },
        ...(id === "storage-duration" ? [{ key: "days", header: "Days stored", align: "right" as const }] : []),
        ...(id === "stored-orders" || id === "uncollected-orders" ? [{ key: "payment", header: "Payment", kind: "status" as const }, { key: "outstanding", header: "Outstanding (ETB)", align: "right" as const, kind: "money" as const }] : []),
      ],
      rows,
    };
  }

  if (["pickups", "deliveries", "failed-deliveries"].includes(id)) {
    const rows = await prisma.fulfillment.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(customerId ? { order: { customerId } } : {}),
        ...(status ? { status } : {}),
        ...(id === "pickups" ? { type: "PICKUP" } : {}),
        ...(id === "deliveries" ? { type: "DELIVERY" } : {}),
        ...(id === "failed-deliveries" ? { status: "FAILED" } : {}),
      },
      include: { order: { include: { customer: true } } },
      orderBy: { createdAt: "desc" },
    });
    return {
      title: titleOf(id),
      filters,
      metrics: [{ label: "Records", value: String(rows.length) }],
      columns: [{ key: "reference", header: "Reference" }, { key: "order", header: "Order" }, { key: "customer", header: "Customer" }, { key: "status", header: "Status", kind: "status" }],
      rows: rows.map((row) => ({ reference: row.reference, order: row.order.reference, customer: row.order.customer.name, status: row.status })),
    };
  }

  if (["collections", "advances", "payment-reversals"].includes(id)) {
    if (!can(actor, "payments.view")) throw new Error("You do not have permission to perform this action.");
    const payments = await prisma.customerPayment.findMany({
      where: {
        ...(useDate ? { paymentDate: useDate } : {}),
        ...(customerId ? { customerId } : {}),
        ...(paymentMethod ? { method: paymentMethod } : {}),
        ...(status ? { verificationStatus: status } : {}),
        ...(id === "payment-reversals" ? { reversedAt: { not: null } } : { reversedAt: null }),
      },
      include: { customer: true, order: { include: { payments: true } } },
      orderBy: { paymentDate: "desc" },
    });
    const selected = id === "advances"
      ? payments.filter((payment) => {
          const earlier = payment.order.payments
            .filter((entry) => !entry.reversedAt && (entry.paymentDate < payment.paymentDate || (entry.paymentDate.getTime() === payment.paymentDate.getTime() && entry.createdAt < payment.createdAt)))
            .reduce((sum, entry) => sum + Number(entry.amount), 0);
          return Number(payment.order.advanceRequired) > 0 && earlier < Number(payment.order.advanceRequired);
        })
      : payments;
    const total = selected.reduce((sum, payment) => sum + Number(payment.amount), 0);
    return {
      title: id === "payment-reversals" ? "Payment Reversal Report" : id === "advances" ? "Advance Payment Report" : "Customer Payment Collections Report",
      filters,
      metrics: [
        { label: id === "payment-reversals" ? "Reversed amount" : "Collected", value: moneyEtb(total) },
        { label: "Payments", value: String(selected.length) },
      ],
      columns: [
        { key: "reference", header: "Payment" },
        { key: "order", header: "Order" },
        { key: "customer", header: "Customer" },
        { key: "method", header: "Method" },
        { key: "amount", header: "Amount (ETB)", align: "right", kind: "money" },
        { key: "status", header: "Status", kind: "status" },
      ],
      rows: selected.map((payment) => ({ reference: payment.reference, order: payment.order.reference, customer: payment.customer.name, method: label(payment.method), amount: money(payment.amount), status: payment.verificationStatus })),
      totals: { amount: money(total) },
    };
  }

  if (["outstanding", "final-payment-pending"].includes(id)) {
    if (!can(actor, "payments.view")) throw new Error("You do not have permission to perform this action.");
    const orders = await prisma.customerOrder.findMany({
      where: { orderStatus: { notIn: ["DRAFT", "CANCELLED"] }, ...(customerId ? { customerId } : {}), ...(id === "final-payment-pending" ? { storeStatus: "STORED" } : {}) },
      include: { customer: true, payments: true },
    });
    const rows = orders.map((order) => {
      const summary = paymentSummary({ total: order.total, advanceRequired: order.advanceRequired, payments: order.payments, requireVerification });
      return { reference: order.reference, customer: order.customer.name, total: money(order.total), paid: money(summary.totalPaid), outstanding: money(summary.outstanding), status: summary.paymentStatus, outstandingValue: Number(summary.outstanding) };
    }).filter((row) => row.outstandingValue > 0 && (!paymentStatus || row.status === paymentStatus));
    return {
      title: id === "final-payment-pending" ? "Final Payment Pending Report" : "Outstanding Customer Balance Report",
      filters,
      metrics: [
        { label: "Outstanding", value: moneyEtb(rows.reduce((sum, row) => sum + row.outstandingValue, 0)) },
        { label: "Orders", value: String(rows.length) },
      ],
      columns: [
        { key: "reference", header: "Order" },
        { key: "customer", header: "Customer" },
        { key: "total", header: "Total (ETB)", align: "right", kind: "money" },
        { key: "paid", header: "Paid (ETB)", align: "right", kind: "money" },
        { key: "outstanding", header: "Outstanding (ETB)", align: "right", kind: "money" },
        { key: "status", header: "Payment", kind: "status" },
      ],
      rows: rows.map(({ outstandingValue, ...row }) => row),
    };
  }

  if (["purchase-payments", "supplier-outstanding"].includes(id)) {
    if (id === "purchase-payments") {
      const payments = await prisma.supplierPayment.findMany({
        where: {
          ...(useDate ? { paymentDate: useDate } : {}),
          ...(supplierId ? { supplierId } : {}),
          ...(paymentMethod ? { method: paymentMethod } : {}),
        },
        include: { supplier: true, purchase: true },
        orderBy: { paymentDate: "desc" },
      });
      const total = payments.reduce((sum, payment) => sum + Number(payment.amount), 0);
      return {
        title: "Purchase Payment Report",
        filters,
        metrics: [
          { label: "Paid", value: moneyEtb(total) },
          { label: "Payments", value: String(payments.length) },
        ],
        columns: [
          { key: "reference", header: "Payment" },
          { key: "supplier", header: "Supplier" },
          { key: "purchase", header: "Purchase" },
          { key: "date", header: "Date" },
          { key: "method", header: "Method" },
          { key: "amount", header: "Amount (ETB)", align: "right", kind: "money" },
        ],
        rows: payments.map((payment) => ({ reference: payment.reference, supplier: payment.supplier.name, purchase: payment.purchase?.reference || "", date: payment.paymentDate.toISOString().slice(0, 10), method: label(payment.method), amount: money(payment.amount) })),
      };
    }
    const suppliers = await prisma.supplier.findMany({
      where: supplierId ? { id: supplierId } : {},
      include: { purchases: true },
    });
    const rows = suppliers.map((supplier) => ({ supplier: supplier.name, outstanding: money(supplier.purchases.reduce((sum, purchase) => sum + Number(purchase.debtAmount), 0)), outstandingValue: supplier.purchases.reduce((sum, purchase) => sum + Number(purchase.debtAmount), 0) })).filter((row) => row.outstandingValue > 0);
    return {
      title: "Supplier Outstanding Balance Report",
      filters,
      metrics: [
        { label: "Outstanding", value: moneyEtb(rows.reduce((sum, row) => sum + row.outstandingValue, 0)) },
        { label: "Suppliers", value: String(rows.length) },
      ],
      columns: [{ key: "supplier", header: "Supplier" }, { key: "outstanding", header: "Outstanding (ETB)", align: "right", kind: "money" }],
      rows: rows.map(({ outstandingValue, ...row }) => row),
    };
  }

  if (["purchases", "purchases-by-supplier", "purchases-by-item", "pending-receipt", "purchase-payment-status", "supplier-history"].includes(id)) {
    const purchases = await prisma.purchase.findMany({
      where: {
        ...(useDate ? { purchaseDate: useDate } : {}),
        ...(supplierId ? { supplierId } : {}),
        ...(itemId ? { lines: { some: { itemId } } } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
        ...(receiptStatus ? { receiptStatus } : {}),
        ...(id === "pending-receipt" ? { receiptStatus: { in: receiptStatus ? [receiptStatus] : ["PENDING", "PARTIAL"] } } : {}),
      },
      include: { supplier: true, lines: true, payments: { orderBy: { paymentDate: "desc" } } },
      orderBy: { purchaseDate: "desc" },
    });
    if (id === "purchases-by-supplier") {
      const map = new Map<string, { supplier: string; purchases: number; total: number }>();
      for (const purchase of purchases) {
        const current = map.get(purchase.supplierId) || { supplier: purchase.supplier.name, purchases: 0, total: 0 };
        current.purchases += 1;
        current.total += Number(purchase.totalAmount);
        map.set(purchase.supplierId, current);
      }
      return {
        title: "Purchases by Supplier",
        filters,
        metrics: [
          { label: "Suppliers", value: String(map.size) },
          { label: "Purchase value", value: moneyEtb([...map.values()].reduce((sum, row) => sum + row.total, 0)) },
        ],
        columns: [{ key: "supplier", header: "Supplier" }, { key: "purchases", header: "Purchases", align: "right" }, { key: "total", header: "Total (ETB)", align: "right", kind: "money" }],
        rows: [...map.values()].map((row) => ({ ...row, total: money(row.total) })),
      };
    }
    if (id === "purchases-by-item") {
      const items = await prisma.item.findMany({ include: { purchaseUnit: true } });
      const map = new Map<string, { item: string; quantity: number; unit: string; total: number }>();
      for (const purchase of purchases) {
        for (const line of purchase.lines) {
          if (itemId && line.itemId !== itemId) continue;
          const item = items.find((entry) => entry.id === line.itemId);
          const current = map.get(line.itemId) || { item: item?.name || line.itemId, quantity: 0, unit: line.unitName || item?.purchaseUnit.shortName || "", total: 0 };
          current.quantity += Number(line.quantity);
          current.total += Number(line.lineTotal);
          map.set(line.itemId, current);
        }
      }
      return {
        title: "Purchases by Item",
        filters,
        metrics: [{ label: "Items", value: String(map.size) }],
        columns: [
          { key: "item", header: "Item" },
          { key: "quantity", header: "Quantity", align: "right", kind: "qty" },
          { key: "unit", header: "Unit" },
          { key: "total", header: "Total (ETB)", align: "right", kind: "money" },
        ],
        rows: [...map.values()].map((row) => ({ ...row, quantity: qty(row.quantity), total: money(row.total) })),
      };
    }
    if (id === "purchase-payment-status") {
      const unpaid = purchases.filter((purchase) => purchase.paymentStatus === "UNPAID").length;
      return {
        title: "Purchase Payment Status Report",
        filters,
        metrics: [
          { label: "Total purchase value", value: moneyEtb(purchases.reduce((sum, purchase) => sum + Number(purchase.totalAmount), 0)) },
          { label: "Total paid", value: moneyEtb(purchases.reduce((sum, purchase) => sum + Number(purchase.paidAmount), 0)) },
          { label: "Outstanding balance", value: moneyEtb(purchases.reduce((sum, purchase) => sum + Number(purchase.debtAmount), 0)) },
          { label: "Unpaid purchases", value: String(unpaid) },
        ],
        columns: [
          { key: "reference", header: "Purchase" },
          { key: "supplier", header: "Supplier" },
          { key: "total", header: "Total (ETB)", align: "right", kind: "money" },
          { key: "paid", header: "Paid (ETB)", align: "right", kind: "money" },
          { key: "outstanding", header: "Outstanding (ETB)", align: "right", kind: "money" },
          { key: "payment", header: "Payment", kind: "status" },
          { key: "paidOn", header: "Last payment" },
        ],
        rows: purchases.map((purchase) => ({
          reference: purchase.reference,
          supplier: purchase.supplier.name,
          total: money(purchase.totalAmount),
          paid: money(purchase.paidAmount),
          outstanding: money(purchase.debtAmount),
          payment: purchase.paymentStatus === "PARTIAL" ? "PARTIALLY_PAID" : purchase.paymentStatus,
          paidOn: purchase.payments[0]?.paymentDate.toISOString().slice(0, 10) || "—",
        })),
      };
    }
    if (id === "supplier-history") {
      return {
        title: "Supplier Purchase History",
        filters,
        metrics: [
          { label: "Purchases", value: String(purchases.length) },
          { label: "Purchase value", value: moneyEtb(purchases.reduce((sum, purchase) => sum + Number(purchase.totalAmount), 0)) },
        ],
        columns: [
          { key: "supplier", header: "Supplier" },
          { key: "reference", header: "Purchase" },
          { key: "date", header: "Date" },
          { key: "items", header: "Items", align: "right" },
          { key: "total", header: "Purchase value (ETB)", align: "right", kind: "money" },
          { key: "receipt", header: "Receipt", kind: "status" },
          { key: "payment", header: "Payment", kind: "status" },
        ],
        rows: purchases.map((purchase) => ({
          supplier: purchase.supplier.name,
          reference: purchase.reference,
          date: purchase.purchaseDate.toISOString().slice(0, 10),
          items: purchase.lines.length,
          total: money(purchase.totalAmount),
          receipt: purchase.receiptStatus,
          payment: purchase.paymentStatus === "PARTIAL" ? "PARTIALLY_PAID" : purchase.paymentStatus,
        })),
      };
    }
    const received = purchases.filter((purchase) => purchase.receiptStatus === "RECEIVED").length;
    return {
      title: id === "pending-receipt" ? "Pending Receipt Report" : "Purchases Report",
      filters,
      metrics: [
        { label: "Total purchase value", value: moneyEtb(purchases.reduce((sum, purchase) => sum + Number(purchase.totalAmount), 0)) },
        { label: "Total purchases", value: String(purchases.length) },
        { label: "Received purchases", value: String(received) },
      ],
      columns: [
        { key: "reference", header: "Purchase" },
        { key: "supplier", header: "Supplier" },
        { key: "date", header: "Date" },
        { key: "total", header: "Total (ETB)", align: "right", kind: "money" },
        { key: "receipt", header: "Receipt", kind: "status" },
        { key: "payment", header: "Payment", kind: "status" },
      ],
      rows: purchases.map((purchase) => ({ reference: purchase.reference, supplier: purchase.supplier.name, date: purchase.purchaseDate.toISOString().slice(0, 10), total: money(purchase.totalAmount), receipt: purchase.receiptStatus, payment: purchase.paymentStatus === "PARTIAL" ? "PARTIALLY_PAID" : purchase.paymentStatus })),
    };
  }

  if (["inventory-balance", "low-stock", "out-of-stock"].includes(id)) {
    const items = await prisma.item.findMany({
      where: {
        ...(itemId ? { id: itemId } : {}),
        ...(categoryId ? { categoryId } : {}),
      },
      include: { category: true, baseUnit: true, batches: true },
    });
    const rows = items.map((item) => {
      const available = item.batches.reduce((sum, batch) => sum + Number(batch.remainingBase), 0);
      return {
        code: item.code,
        name: item.name,
        category: item.category.name,
        unit: item.baseUnit.shortName,
        available: qty(available),
        minStock: qty(item.minStock),
        status: stockStatus(available, Number(item.minStock)),
      };
    }).filter((row) => id === "low-stock" ? row.status === "LOW_STOCK" : id === "out-of-stock" ? row.status === "OUT_OF_STOCK" : !stockStatusFilter || row.status === stockStatusFilter);
    return {
      title: id === "low-stock" ? "Low Stock Report" : id === "out-of-stock" ? "Out of Stock Report" : "Inventory Balance Report",
      filters,
      metrics: [
        { label: "Total items", value: String(rows.length) },
        { label: "In stock", value: String(rows.filter((row) => row.status === "IN_STOCK").length) },
        { label: "Low stock", value: String(rows.filter((row) => row.status === "LOW_STOCK").length) },
        { label: "Out of stock", value: String(rows.filter((row) => row.status === "OUT_OF_STOCK").length) },
      ],
      columns: [
        { key: "code", header: "Item code" },
        { key: "name", header: "Item" },
        { key: "category", header: "Category" },
        { key: "unit", header: "Unit" },
        { key: "available", header: "Available", align: "right", kind: "qty" },
        { key: "minStock", header: "Minimum", align: "right", kind: "qty" },
        { key: "status", header: "Status", kind: "status" },
      ],
      rows,
    };
  }

  if (["inventory-movement", "stock-receipts", "stock-issues", "stock-returns", "stock-adjustments", "opening-stock", "bin-card"].includes(id)) {
    const typeMap: Record<string, string[] | undefined> = {
      "stock-receipts": ["PURCHASE_RECEIPT", "OPENING"],
      "stock-issues": ["PRODUCTION_ISSUE", "STOCK_ISSUE"],
      "stock-returns": ["PRODUCTION_RETURN"],
      "stock-adjustments": ["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "WASTAGE"],
      "opening-stock": ["OPENING"],
    };
    const movements = await prisma.inventoryMovement.findMany({
      where: {
        ...(useDate ? { createdAt: useDate } : {}),
        ...(typeMap[id] ? { type: { in: typeMap[id] } } : {}),
        ...(movementType ? { type: movementType } : {}),
        ...(itemId ? { itemId } : {}),
        ...(categoryId ? { item: { categoryId } } : {}),
      },
      include: { item: { include: { baseUnit: true, category: true } } },
      orderBy: { createdAt: "asc" },
    });
    return {
      title: titleOf(id),
      filters,
      metrics: [{ label: "Movements", value: String(movements.length) }],
      columns: [
        { key: "date", header: "Date" },
        { key: "item", header: "Item" },
        { key: "type", header: "Type" },
        { key: "quantity", header: "Quantity", align: "right", kind: "qty" },
        { key: "unit", header: "Unit" },
        { key: "balance", header: "Balance", align: "right", kind: "qty" },
      ],
      rows: movements.map((movement) => ({
        date: movement.createdAt.toISOString().slice(0, 10),
        item: movement.item.name,
        type: label(movement.type),
        quantity: qty(movement.baseQuantity),
        unit: movement.item.baseUnit.shortName,
        balance: qty(movement.afterBase),
      })),
    };
  }

  throw new Error("Unknown report.");
}
