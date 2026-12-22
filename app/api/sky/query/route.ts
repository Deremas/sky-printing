import { requireActor, assertCan, can } from "@/lib/sky/actor";
import { jsonError, jsonOk, serialize } from "@/lib/sky/http";
import { RESOURCE_PERMISSION } from "@/lib/sky/mutate";
import { customerDetail, dashboardData, listResource, orderDetail } from "@/lib/sky/queries";
import {
  binCard,
  designApprovalDetail,
  designJobDetail,
  itemDetail,
  leadDetail,
  materialIssueDetail,
  orderPaymentContext,
  paymentDetail,
  productionJobDetail,
  purchaseDetail,
  receiptDetail,
  roleDetail,
  serviceDetail,
  shelfDetail,
  supplierDetail,
  supplierPaymentDetail,
  userDetail,
} from "@/lib/sky/details";
import { REPORT_CATALOG, runReport } from "@/lib/sky/reports";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const actor = await requireActor();
    const url = new URL(request.url);
    const resource = url.searchParams.get("resource") || "";
    const id = url.searchParams.get("id") || "";
    if (resource === "dashboard") {
      assertCan(actor, "dashboard.view");
      return jsonOk(serialize(await dashboardData(actor)));
    }
    if (resource === "order") {
      assertCan(actor, "orders.view");
      const detail = await orderDetail(id);
      if (!can(actor, "payments.view")) {
        detail.order.total = null as never;
        detail.order.totalPaid = null as never;
        detail.order.advanceRequired = null as never;
        detail.order.advanceReceived = null as never;
        detail.order.payments = [];
        detail.order.arrangement = null as never;
        detail.order.lines = detail.order.lines.map((line) => ({ ...line, unitPrice: null as never, discount: null as never, lineTotal: null as never }));
        detail.summary = null as never;
      }
      return jsonOk(serialize(detail));
    }
    if (resource === "customer") {
      assertCan(actor, "customers.view");
      return jsonOk(serialize(await customerDetail(id)));
    }
    if (resource === "lead") {
      assertCan(actor, "leads.view");
      return jsonOk(serialize(await leadDetail(id)));
    }
    if (resource === "service") {
      assertCan(actor, "services.view");
      return jsonOk(serialize(await serviceDetail(id)));
    }
    if (resource === "designJob") {
      assertCan(actor, "design.view");
      return jsonOk(serialize(await designJobDetail(id)));
    }
    if (resource === "designApproval") {
      assertCan(actor, "design.view");
      return jsonOk(serialize(await designApprovalDetail(id)));
    }
    if (resource === "productionJob") {
      assertCan(actor, "production.view");
      return jsonOk(serialize(await productionJobDetail(id)));
    }
    if (resource === "materialIssue") {
      assertCan(actor, "production.view");
      return jsonOk(serialize(await materialIssueDetail(id)));
    }
    if (resource === "purchase") {
      assertCan(actor, "purchases.view");
      return jsonOk(serialize(await purchaseDetail(id)));
    }
    if (resource === "supplier") {
      assertCan(actor, "purchases.view");
      return jsonOk(serialize(await supplierDetail(id)));
    }
    if (resource === "payment") {
      assertCan(actor, "payments.view");
      return jsonOk(serialize(await paymentDetail(id)));
    }
    if (resource === "supplierPayment") {
      assertCan(actor, "purchases.view");
      return jsonOk(serialize(await supplierPaymentDetail(id)));
    }
    if (resource === "shelf") {
      assertCan(actor, "store.view");
      return jsonOk(serialize(await shelfDetail(id)));
    }
    if (resource === "item") {
      assertCan(actor, "stock.view");
      return jsonOk(serialize(await itemDetail(id)));
    }
    if (resource === "user") {
      assertCan(actor, "admin.users");
      return jsonOk(serialize(await userDetail(id)));
    }
    if (resource === "role") {
      assertCan(actor, "admin.roles");
      return jsonOk(serialize(await roleDetail(id)));
    }
    if (resource === "receipt") {
      assertCan(actor, "stock.view");
      return jsonOk(serialize(await receiptDetail(id)));
    }
    if (resource === "binCard") {
      assertCan(actor, "stock.view");
      return jsonOk(serialize(await binCard(url.searchParams.get("itemId") || "", url.searchParams.get("from") || undefined, url.searchParams.get("to") || undefined, url.searchParams.get("type") || undefined)));
    }
    if (resource === "paymentContext") {
      assertCan(actor, "payments.view");
      return jsonOk(serialize(await orderPaymentContext(id)));
    }
    if (resource === "reportCatalog") {
      assertCan(actor, "reports.view");
      return jsonOk(serialize(REPORT_CATALOG));
    }
    if (resource === "report") {
      assertCan(actor, "reports.view");
      return jsonOk(serialize(await runReport(actor, url.searchParams.get("id") || "", url.searchParams)));
    }
    const permission = RESOURCE_PERMISSION[resource];
    if (!permission) throw new Error("Unknown resource.");
    if (resource !== "lookups" && resource !== "notifications") assertCan(actor, permission);
    return jsonOk(serialize(await listResource(actor, resource, url.searchParams)));
  } catch (error) {
    return jsonError(error);
  }
}
