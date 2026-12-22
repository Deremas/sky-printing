import { prisma } from "@/lib/prisma";
import type { Actor } from "@/lib/sky/actor";
import { can } from "@/lib/sky/actor";
import { paymentSummary } from "@/lib/sky/calc";
import { getSetting } from "@/lib/sky/settings";
import { storedOrderOverview } from "@/lib/sky/store";
import { workflowStage } from "@/lib/sky/workflow";

function pageParams(search: URLSearchParams) {
  const page = Math.max(1, Number(search.get("page") || 1));
  const pageSize = Math.min(50, Math.max(10, Number(search.get("pageSize") || 20)));
  const q = (search.get("q") || "").trim();
  return { page, pageSize, q, skip: (page - 1) * pageSize };
}

export async function dashboardData(actor: Actor) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [
    newLeads,
    newOrders,
    awaitingAdvance,
    pendingDesign,
    awaitingApproval,
    productionInProgress,
    awaitingStore,
    stored,
    readyPickup,
    awaitingDelivery,
    todayPayments,
    lowStockItems,
  ] = await Promise.all([
    can(actor, "leads.view") ? prisma.lead.count({ where: { status: "NEW" } }) : Promise.resolve(null),
    can(actor, "orders.view") ? prisma.customerOrder.count({ where: { createdAt: { gte: today } } }) : Promise.resolve(null),
    can(actor, "orders.view") ? prisma.customerOrder.count({ where: { orderStatus: "AWAITING_ADVANCE" } }) : Promise.resolve(null),
    can(actor, "design.view") ? prisma.designJob.count({ where: { status: { in: ["PENDING_ASSIGNMENT", "ASSIGNED", "IN_PROGRESS", "REVISION_REQUIRED"] } } }) : Promise.resolve(null),
    can(actor, "design.view") ? prisma.designJob.count({ where: { status: "AWAITING_APPROVAL" } }) : Promise.resolve(null),
    can(actor, "production.view") ? prisma.productionJob.count({ where: { status: "IN_PRODUCTION" } }) : Promise.resolve(null),
    can(actor, "store.view") ? prisma.customerOrder.count({ where: { storeStatus: "INCOMING" } }) : Promise.resolve(null),
    can(actor, "store.view") ? prisma.customerOrder.count({ where: { storeStatus: "STORED" } }) : Promise.resolve(null),
    can(actor, "store.view") ? prisma.customerOrder.count({ where: { storeStatus: "STORED", fulfillmentMethod: "PICKUP", orderStatus: "READY" } }) : Promise.resolve(null),
    can(actor, "store.view") ? prisma.customerOrder.count({ where: { fulfillmentMethod: "DELIVERY", orderStatus: { in: ["READY", "OUT_FOR_DELIVERY"] } } }) : Promise.resolve(null),
    can(actor, "payments.view")
      ? prisma.customerPayment.aggregate({
          where: { paymentDate: { gte: today }, reversedAt: null, verificationStatus: "VERIFIED" },
          _sum: { amount: true },
        })
      : Promise.resolve(null),
    can(actor, "stock.view") ? prisma.item.findMany({ where: { isActive: true }, include: { batches: true }, take: 200 }) : Promise.resolve([]),
  ]);

  const overdue = can(actor, "orders.view")
    ? await prisma.customerOrder.count({
        where: {
          expectedCompletionDate: { lt: new Date() },
          orderStatus: { notIn: ["COMPLETED", "CANCELLED", "DRAFT"] },
        },
      })
    : null;

  const outstanding = can(actor, "payments.view")
    ? await prisma.customerOrder.findMany({
        where: { orderStatus: { notIn: ["DRAFT", "CANCELLED"] } },
        select: { total: true, totalPaid: true },
      })
    : [];

  const lowStock = lowStockItems.filter((item) => {
    const balance = item.batches.reduce((sum, batch) => sum + Number(batch.remainingBase), 0);
    return balance <= Number(item.minStock);
  }).length;

  return {
    newLeads,
    newOrders,
    awaitingAdvance,
    pendingDesign,
    awaitingApproval,
    productionInProgress,
    overdue,
    awaitingStore,
    stored,
    readyPickup,
    awaitingDelivery,
    todayPayments: todayPayments == null ? null : (todayPayments._sum.amount?.toString() ?? "0"),
    outstanding: can(actor, "payments.view")
      ? outstanding.reduce((sum, order) => sum + Math.max(0, Number(order.total) - Number(order.totalPaid)), 0).toFixed(2)
      : null,
    lowStock: can(actor, "stock.view") ? lowStock : null,
  };
}

export async function listResource(actor: Actor, resource: string, search: URLSearchParams) {
  const { page, pageSize, q, skip } = pageParams(search);
  const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;

  if (resource === "leads") {
    const status = search.get("status") || undefined;
    const source = search.get("source") || undefined;
    const assignedToId = search.get("assignedToId") || undefined;
    const where = {
      ...(status ? { status } : {}),
      ...(source ? { source } : {}),
      ...(assignedToId ? { assignedToId } : {}),
      ...(q ? { OR: [{ reference: contains }, { contactName: contains }, { phone: contains }, { businessName: contains }, { requestedService: contains }] } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: pageSize }),
    ]);
    const users = await prisma.user.findMany({ select: { id: true, firstName: true, lastName: true } });
    return { total, page, pageSize, rows: rows.map((row) => ({ ...row, assignee: users.find((user) => user.id === row.assignedToId) || null })) };
  }
  if (resource === "customers") {
    const status = search.get("status") || undefined;
    const where = {
      ...(status === "ACTIVE" ? { isActive: true } : status === "INACTIVE" ? { isActive: false } : {}),
      ...(q ? { OR: [{ code: contains }, { name: contains }, { phone: contains }, { email: contains }, { businessName: contains }] } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.customer.count({ where }),
      prisma.customer.findMany({ where, include: { orders: true }, orderBy: { createdAt: "desc" }, skip, take: pageSize }),
    ]);
    return {
      total,
      page,
      pageSize,
      rows: rows.map((row) => ({
        ...row,
        orderCount: row.orders.length,
        outstanding: can(actor, "payments.view")
          ? row.orders.filter((order) => !["DRAFT", "CANCELLED"].includes(order.orderStatus)).reduce((sum, order) => sum + Math.max(0, Number(order.total) - Number(order.totalPaid)), 0)
          : null,
      })),
    };
  }
  if (resource === "orders") {
    const status = search.get("status") || undefined;
    const paymentStatus = search.get("paymentStatus") || undefined;
    const customerId = search.get("customerId") || undefined;
    const overdue = search.get("overdue") === "1";
    const workflowStatuses = ["DESIGN", "AWAITING_DESIGN_APPROVAL", "PRODUCTION", "AWAITING_STORE", "READY_FOR_COLLECTION", "READY_FOR_DELIVERY"];
    const where = {
      ...(status && !workflowStatuses.includes(status) ? { orderStatus: status } : {}),
      ...(customerId ? { customerId } : {}),
      ...(overdue ? { expectedCompletionDate: { lt: new Date() }, orderStatus: { notIn: ["COMPLETED", "CANCELLED", "DRAFT"] } } : {}),
      ...(q ? { OR: [{ reference: contains }, { customer: { name: contains } }, { customer: { phone: contains } }] } : {}),
    };
    const workflowFilter = Boolean(status && workflowStatuses.includes(status));
    const [total, found] = await Promise.all([
      prisma.customerOrder.count({ where }),
      prisma.customerOrder.findMany({
        where,
        include: { customer: true, lines: { include: { service: true } }, payments: true },
        orderBy: { createdAt: "desc" },
        ...(workflowFilter ? {} : { skip, take: pageSize }),
      }),
    ]);
    const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
    const mapped = found.map((order) => ({
      ...order,
      payments: can(actor, "payments.view") ? order.payments : [],
      summary: can(actor, "payments.view")
        ? paymentSummary({ total: order.total, advanceRequired: order.advanceRequired, payments: order.payments, requireVerification })
        : null,
      total: can(actor, "payments.view") ? order.total : null,
      totalPaid: can(actor, "payments.view") ? order.totalPaid : null,
      advanceRequired: can(actor, "payments.view") ? order.advanceRequired : null,
      workflowStage: workflowStage(order),
    })).filter((order) => (!paymentStatus || order.summary?.paymentStatus === paymentStatus) && (!workflowFilter || order.workflowStage === status));
    const rows = workflowFilter ? mapped.slice(skip, skip + pageSize) : mapped;
    return { total: workflowFilter ? mapped.length : total, page, pageSize, rows };
  }
  if (resource === "services") {
    const rows = await prisma.service.findMany({ include: { category: true, unit: true }, orderBy: { name: "asc" } });
    return { rows, categories: await prisma.serviceCategory.findMany(), units: await prisma.unit.findMany({ orderBy: { name: "asc" } }) };
  }
  if (resource === "design") {
    const rows = await prisma.designJob.findMany({
      where: search.get("status") ? { status: search.get("status")! } : {},
      include: { order: { include: { customer: true } }, versions: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return { rows };
  }
  if (resource === "production") {
    const status = search.get("status");
    const rows = await prisma.productionJob.findMany({
      where: status ? { status } : {},
      include: { order: { include: { customer: true } }, issues: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    });
    return { rows };
  }
  if (resource === "incoming") {
    const rows = await prisma.customerOrder.findMany({
      where: { storeStatus: { in: ["INCOMING", "RETURNED", "DISCREPANCY"] } },
      include: { customer: true },
      orderBy: { updatedAt: "desc" },
    });
    return { rows, shelves: await prisma.shelf.findMany({ where: { isActive: true } }) };
  }
  if (resource === "stored") return storedOrderOverview();
  if (resource === "shelves") {
    const shelves = await prisma.shelf.findMany({
      include: { assignments: { where: { isActive: true }, include: { order: { include: { customer: true } } } } },
      orderBy: { code: "asc" },
    });
    return { rows: shelves };
  }
  if (resource === "payments") {
    const rows = await prisma.customerPayment.findMany({
      include: { customer: true, order: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { rows, accounts: await prisma.bankAccount.findMany({ where: { isActive: true } }) };
  }
  if (resource === "balances") {
    const orders = await prisma.customerOrder.findMany({
      where: { orderStatus: { notIn: ["DRAFT", "CANCELLED"] } },
      include: { customer: true, payments: true, arrangement: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
    return {
      rows: orders.map((order) => ({
        ...order,
        summary: paymentSummary({
          total: order.total,
          advanceRequired: order.advanceRequired,
          payments: order.payments,
          requireVerification,
        }),
      })),
    };
  }
  if (resource === "items") {
    const rows = await prisma.item.findMany({
      include: { category: true, baseUnit: true, purchaseUnit: true, usageUnit: true, conversions: true, batches: true },
      orderBy: { name: "asc" },
    });
    return {
      rows: rows.map((item) => ({
        ...item,
        balance: item.batches.reduce((sum, batch) => sum + Number(batch.remainingBase), 0),
      })),
      categories: await prisma.category.findMany(),
      units: await prisma.unit.findMany({ orderBy: { name: "asc" } }),
    };
  }
  if (resource === "purchases") {
    const rows = await prisma.purchase.findMany({
      include: { supplier: true, lines: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { rows, suppliers: await prisma.supplier.findMany({ where: { isActive: true } }), items: await prisma.item.findMany({ where: { isActive: true }, include: { purchaseUnit: true, baseUnit: true, conversions: true } }), units: await prisma.unit.findMany() };
  }
  if (resource === "suppliers") return { rows: await prisma.supplier.findMany({ orderBy: { name: "asc" } }) };
  if (resource === "movements") {
    const type = search.get("type");
    const rows = await prisma.inventoryMovement.findMany({
      where: type ? { type } : {},
      include: { item: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return { rows };
  }
  if (resource === "users") {
    return { rows: await prisma.user.findMany({ include: { roleRecord: true }, orderBy: { createdAt: "desc" } }), roles: await prisma.role.findMany() };
  }
  if (resource === "roles") {
    return { rows: await prisma.role.findMany({ include: { permissions: { include: { permission: true } } } }), permissions: await prisma.permission.findMany({ orderBy: { module: "asc" } }) };
  }
  if (resource === "activity") {
    const rows = await prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
    return { rows };
  }
  if (resource === "notifications") {
    const rows = await prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 30 });
    return { rows, unread: rows.filter((row) => !row.readAt).length };
  }
  if (resource === "lookups") {
    return {
      customers: can(actor, "customers.view") ? await prisma.customer.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }) : [],
      services: can(actor, "services.view") || can(actor, "orders.create") ? await prisma.service.findMany({ where: { isActive: true }, include: { unit: true } }) : [],
      users: await prisma.user.findMany({ where: { isActive: true }, select: { id: true, firstName: true, lastName: true, username: true, department: true } }),
      shelves: can(actor, "store.view") ? await prisma.shelf.findMany({ where: { isActive: true } }) : [],
      accounts: can(actor, "payments.view") || can(actor, "purchases.pay") ? await prisma.bankAccount.findMany({ where: { isActive: true } }) : [],
      items: can(actor, "stock.view") ? await prisma.item.findMany({ where: { isActive: true }, include: { usageUnit: true, baseUnit: true, purchaseUnit: true, conversions: true, batches: true } }).then((rows) => rows.map((item) => ({ ...item, balance: item.batches.reduce((sum, batch) => sum + Number(batch.remainingBase), 0) }))) : [],
      units: await prisma.unit.findMany(),
      categories: can(actor, "stock.view") ? await prisma.category.findMany() : [],
      suppliers: can(actor, "purchases.view") ? await prisma.supplier.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }) : [],
      settings: await prisma.setting.findMany(),
    };
  }
  if (resource === "follow-ups") {
    const rows = await prisma.customerCommunication.findMany({
      include: { order: { include: { customer: true } }, lead: true },
      orderBy: { contactedAt: "desc" },
      take: 100,
    });
    const ready = await prisma.customerOrder.findMany({
      where: { storeStatus: "STORED" },
      include: { customer: true, communications: { orderBy: { contactedAt: "desc" } }, shelfAssignments: { where: { isActive: true }, include: { shelf: true } } },
      orderBy: { updatedAt: "desc" },
    });
    const dueLeads = await prisma.lead.findMany({
      where: { status: { notIn: ["CONVERTED", "LOST"] }, followUpDate: { not: null } },
      orderBy: { followUpDate: "asc" },
    });
    return { rows, ready, dueLeads };
  }
  if (resource === "materials" || resource === "issues") {
    const rows = await prisma.materialIssue.findMany({
      include: { job: { include: { order: { include: { customer: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    const items = await prisma.item.findMany({ include: { baseUnit: true } });
    return {
      rows: rows.map((row) => ({
        ...row,
        item: items.find((item) => item.id === row.itemId) || null,
        unaccounted: Number(row.issuedBase) - Number(row.consumedBase) - Number(row.wastedBase) - Number(row.returnedBase),
        status: Number(row.consumedBase) + Number(row.wastedBase) + Number(row.returnedBase) >= Number(row.issuedBase) ? "RECONCILED" : "OPEN",
      })),
    };
  }
  if (resource === "fulfillments") {
    const rows = await prisma.fulfillment.findMany({ include: { order: { include: { customer: true, shelfAssignments: { where: { isActive: true }, include: { shelf: true } } } } }, orderBy: { createdAt: "desc" }, take: 200 });
    const awaiting = await prisma.customerOrder.findMany({
      where: { storeStatus: "STORED" },
      include: { customer: true, payments: true, shelfAssignments: { where: { isActive: true }, include: { shelf: true } } },
    });
    return { rows, awaiting };
  }
  if (resource === "receipts") {
    const rows = await prisma.purchaseReceipt.findMany({ include: { purchase: { include: { supplier: true } }, lines: true }, orderBy: { createdAt: "desc" }, take: 200 });
    return { rows };
  }
  if (resource === "adjustments") {
    const rows = await prisma.inventoryMovement.findMany({
      where: { type: { in: ["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "OPENING", "WASTAGE"] } },
      include: { item: { include: { baseUnit: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return { rows };
  }
  if (resource === "categories") return { rows: await prisma.category.findMany({ include: { items: true }, orderBy: { name: "asc" } }) };
  if (resource === "units") return { rows: await prisma.unit.findMany({ orderBy: { name: "asc" } }) };
  if (resource === "serviceCategories") return { rows: await prisma.serviceCategory.findMany({ include: { services: true }, orderBy: { name: "asc" } }) };
  throw new Error("Unknown resource.");
}

export async function orderDetail(id: string) {
  const order = await prisma.customerOrder.findUnique({
    where: { id },
    include: {
      customer: true,
      lead: true,
      lines: { include: { service: true } },
      arrangement: true,
      payments: { orderBy: { createdAt: "desc" } },
      designJobs: { include: { versions: true, approvals: true } },
      productionJobs: { include: { issues: true } },
      shelfAssignments: { include: { shelf: true }, orderBy: { assignedAt: "desc" } },
      storeEvents: { orderBy: { createdAt: "desc" } },
      communications: { orderBy: { contactedAt: "desc" } },
      fulfillments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) throw new Error("Order was not found.");
  const requireVerification = (await getSetting("requirePaymentVerification")) === "true";
  const summary = paymentSummary({
    total: order.total,
    advanceRequired: order.advanceRequired,
    payments: order.payments,
    requireVerification,
  });
  const attachments = await prisma.attachment.findMany({
    where: { OR: [{ entityType: "CustomerOrder", entityId: id }, { entityType: "DesignJob", entityId: { in: order.designJobs.map((job) => job.id) } }] },
  });
  const activity = await prisma.auditLog.findMany({
    where: { OR: [{ entityId: id }, { entityId: { in: [...order.payments.map((p) => p.id), ...order.designJobs.map((j) => j.id), ...order.productionJobs.map((j) => j.id)] } }] },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const issueItemIds = order.productionJobs.flatMap((job) => job.issues.map((issue) => issue.itemId));
  const items = issueItemIds.length ? await prisma.item.findMany({ where: { id: { in: issueItemIds } }, include: { baseUnit: true } }) : [];
  return { order, summary, attachments, activity, items };
}

export async function customerDetail(id: string) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: {
      leads: { orderBy: { createdAt: "desc" } },
      orders: { orderBy: { createdAt: "desc" }, include: { payments: true } },
      payments: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!customer) throw new Error("Customer was not found.");
  const confirmed = customer.orders.filter((order) => order.orderStatus !== "DRAFT" && order.orderStatus !== "CANCELLED");
  const totalValue = confirmed.reduce((sum, order) => sum + Number(order.total), 0);
  const outstanding = confirmed.reduce((sum, order) => sum + Math.max(0, Number(order.total) - Number(order.totalPaid)), 0);
  const communications = await prisma.customerCommunication.findMany({
    where: { OR: [{ order: { customerId: id } }, { lead: { customerId: id } }] },
    include: { order: true, lead: true },
    orderBy: { contactedAt: "desc" },
  });
  const activity = await prisma.auditLog.findMany({ where: { OR: [{ entityId: id }, { entityId: { in: customer.orders.map((order) => order.id) } }] }, orderBy: { createdAt: "desc" }, take: 80 });
  return { customer, totalValue, outstanding, communications, activity };
}
