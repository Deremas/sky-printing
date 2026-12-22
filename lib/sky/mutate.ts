import type { Actor } from "@/lib/sky/actor";
import { assertCan } from "@/lib/sky/actor";
import { saveRole, saveSettings, saveUser } from "@/lib/sky/admin";
import { recordCommunication, saveCategory, saveConversion, saveCustomer, saveItem, saveLead, saveService, saveServiceCategory, saveSupplier, saveUnit } from "@/lib/sky/catalog";
import { assignDesignJob, recordDesignDecision, startDesignJob, submitDesignVersion } from "@/lib/sky/design";
import { confirmDelivery, confirmPickup, dispatchDelivery, failDelivery } from "@/lib/sky/fulfillment";
import { cancelOrder, confirmOrder, createDraftOrder, updateDraftOrder } from "@/lib/sky/orders";
import { recordPayment, reversePayment, verifyPayment } from "@/lib/sky/payments";
import { completeProductionJob, issueMaterial, reconcileMaterial, scheduleProduction, sendOrderToStore, startProduction } from "@/lib/sky/production";
import { createPurchase, paySupplier, receivePurchase } from "@/lib/sky/purchases";
import { adjustStock } from "@/lib/sky/stock";
import { receiveOrder, reassignShelf, saveShelf } from "@/lib/sky/store";
import { prisma } from "@/lib/prisma";
import { runSerializable } from "@/lib/sky/tx";
import { writeAudit } from "@/lib/sky/audit";

export async function mutate(actor: Actor, action: string, payload: Record<string, unknown>) {
  switch (action) {
    case "customer.save":
      assertCan(actor, "customers.manage");
      return saveCustomer(actor, payload as never);
    case "lead.save":
      assertCan(actor, "leads.manage");
      return saveLead(actor, payload as never);
    case "service.save":
      assertCan(actor, "services.manage");
      return saveService(actor, payload as never);
    case "serviceCategory.save":
      assertCan(actor, "services.manage");
      return saveServiceCategory(actor, payload as never);
    case "order.create":
      assertCan(actor, "orders.create");
      return createDraftOrder(actor, payload as never);
    case "order.update":
      assertCan(actor, "orders.create");
      return updateDraftOrder(actor, String(payload.id), payload as never);
    case "order.confirm":
      assertCan(actor, "orders.confirm");
      return confirmOrder(actor, String(payload.id));
    case "order.cancel":
      assertCan(actor, "orders.cancel");
      return cancelOrder(actor, String(payload.id), String(payload.reason || ""));
    case "payment.record":
      assertCan(actor, "payments.record");
      return recordPayment(actor, payload as never);
    case "payment.verify":
      assertCan(actor, "payments.verify");
      return verifyPayment(actor, String(payload.id));
    case "payment.reverse":
      assertCan(actor, "payments.reverse");
      return reversePayment(actor, String(payload.id), String(payload.reason || ""));
    case "design.assign":
      assertCan(actor, "design.assign");
      return assignDesignJob(actor, String(payload.jobId), String(payload.designerId));
    case "design.start":
      assertCan(actor, "design.work");
      return startDesignJob(actor, String(payload.jobId));
    case "design.submit":
      assertCan(actor, "design.work");
      return submitDesignVersion(actor, String(payload.jobId), String(payload.notes || ""));
    case "design.decide":
      if (payload.approvalType === "CUSTOMER") assertCan(actor, "design.record_customer_approval");
      else assertCan(actor, "design.approve");
      return recordDesignDecision(actor, payload as never);
    case "production.schedule":
      assertCan(actor, "production.manage");
      return scheduleProduction(actor, String(payload.jobId), payload as never);
    case "production.start":
      assertCan(actor, "production.work");
      return startProduction(actor, String(payload.jobId));
    case "production.issue":
      assertCan(actor, "stock.issue");
      return issueMaterial(actor, payload as never);
    case "production.reconcile":
      assertCan(actor, "stock.return");
      return reconcileMaterial(actor, String(payload.issueId), payload as never);
    case "production.complete":
      assertCan(actor, "production.complete");
      return completeProductionJob(actor, String(payload.jobId), String(payload.qcNotes || ""));
    case "production.sendToStore":
      assertCan(actor, "production.complete");
      return sendOrderToStore(actor, String(payload.orderId));
    case "store.receive":
      assertCan(actor, "store.receive");
      return receiveOrder(actor, String(payload.orderId), payload as never);
    case "store.reassign":
      assertCan(actor, "store.reassign_shelf");
      return reassignShelf(actor, String(payload.orderId), String(payload.shelfId), String(payload.reason || ""));
    case "shelf.save":
      assertCan(actor, "store.shelves");
      return saveShelf(actor, payload as never);
    case "fulfillment.pickup":
      assertCan(actor, "fulfillment.pickup");
      return confirmPickup(actor, payload as never);
    case "fulfillment.dispatch":
      assertCan(actor, "fulfillment.dispatch");
      return dispatchDelivery(actor, payload as never);
    case "fulfillment.confirm":
      assertCan(actor, "fulfillment.confirm");
      return confirmDelivery(actor, String(payload.fulfillmentId), String(payload.notes || ""));
    case "fulfillment.fail":
      assertCan(actor, "fulfillment.confirm");
      return failDelivery(actor, String(payload.fulfillmentId), String(payload.notes || ""));
    case "communication.record":
      assertCan(actor, "communications.manage");
      return recordCommunication(actor, payload as never);
    case "item.save":
      assertCan(actor, "stock.manage");
      return saveItem(actor, payload as never);
    case "conversion.save":
      assertCan(actor, "stock.manage");
      return saveConversion(actor, payload as never);
    case "category.save":
      assertCan(actor, "stock.manage");
      return saveCategory(actor, payload as never);
    case "unit.save":
      assertCan(actor, "stock.manage");
      return saveUnit(actor, payload as never);
    case "stock.adjust":
      assertCan(actor, "stock.adjust");
      return adjustStock(actor, payload as never);
    case "purchase.create":
      assertCan(actor, "purchases.manage");
      return createPurchase(actor, payload as never);
    case "purchase.receive":
      assertCan(actor, "stock.receive");
      return receivePurchase(actor, String(payload.purchaseId), payload.lines as never);
    case "purchase.pay":
      assertCan(actor, "purchases.pay");
      return paySupplier(actor, payload as never);
    case "supplier.save":
      assertCan(actor, "purchases.manage");
      return saveSupplier(actor, payload as never);
    case "user.save":
      assertCan(actor, "admin.users");
      return saveUser(actor, payload as never);
    case "role.save":
      assertCan(actor, "admin.roles");
      return saveRole(actor, payload as never);
    case "settings.save":
      assertCan(actor, "admin.settings");
      return saveSettings(actor, payload as Record<string, string>);
    case "notification.read":
      return prisma.notification.updateMany({
        where: { id: String(payload.id), userId: actor.id },
        data: { readAt: new Date() },
      });
    case "account.save":
      assertCan(actor, "finance.accounts");
      return prisma.bankAccount.create({
        data: {
          accountType: String(payload.accountType || "BANK"),
          displayName: String(payload.displayName || "").trim(),
          bankName: String(payload.bankName || "") || null,
          accountNumber: String(payload.accountNumber || "") || null,
        },
      });
    case "openingStock":
      assertCan(actor, "stock.adjust");
      return runSerializable(async (tx) => {
        const { postStockIn } = await import("@/lib/sky/stock");
        const movement = await postStockIn(tx, actor, {
          itemId: String(payload.itemId),
          type: "OPENING",
          quantity: payload.quantity as never,
          unitId: String(payload.unitId),
          referenceType: "OPENING",
          referenceId: `opening-${payload.itemId}-${Date.now()}`,
          unitCost: payload.unitCost,
          note: String(payload.note || "Opening stock"),
        });
        await writeAudit(tx, actor, { action: "OPENING", module: "Stock", entityType: "InventoryMovement", entityId: movement.id });
        return movement;
      });
    default:
      throw new Error("Unknown action.");
  }
}

export const RESOURCE_PERMISSION: Record<string, string> = {
  leads: "leads.view",
  customers: "customers.view",
  orders: "orders.view",
  services: "services.view",
  design: "design.view",
  production: "production.view",
  incoming: "store.view",
  stored: "store.view",
  shelves: "store.view",
  payments: "payments.view",
  balances: "payments.view",
  items: "stock.view",
  purchases: "purchases.view",
  suppliers: "purchases.view",
  movements: "stock.view",
  users: "admin.users",
  roles: "admin.roles",
  activity: "admin.activity",
  notifications: "dashboard.view",
  lookups: "dashboard.view",
  "follow-ups": "communications.manage",
  lead: "leads.view",
  service: "services.view",
  designJob: "design.view",
  designApproval: "design.view",
  productionJob: "production.view",
  materialIssue: "production.view",
  materials: "production.view",
  purchase: "purchases.view",
  supplier: "purchases.view",
  payment: "payments.view",
  supplierPayment: "purchases.view",
  shelf: "store.view",
  item: "stock.view",
  user: "admin.users",
  role: "admin.roles",
  receipt: "stock.view",
  binCard: "stock.view",
  fulfillments: "store.view",
  receipts: "stock.view",
  issues: "stock.view",
  adjustments: "stock.view",
  categories: "stock.view",
  units: "stock.view",
  serviceCategories: "services.view",
  report: "reports.view",
  reportCatalog: "reports.view",
  paymentContext: "payments.view",
};
