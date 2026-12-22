"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, dateTime, money, mutate, qty } from "@/lib/client/api";
import { Attachments } from "@/components/attachments";
import { Card, DataTable, DetailGrid, LoadingState, PageHeader, Status, Tabs, Timeline, buttonPrimary, buttonSecondary } from "@/components/ui";
import { label } from "@/lib/sky/labels";
import { workflowStage } from "@/lib/sky/workflow";

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const { data, loading, error, reload } = useResource<any>("order", { id });
  const [tab, setTab] = useState("Overview");
  const [message, setMessage] = useState("");
  const permissions = session?.user?.permissions || [];
  const isAdmin = session?.user?.role === "Super Admin";
  const can = (key: string) => isAdmin || permissions.includes(key);
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { order } = data;
  const summary = data.summary || { advanceSatisfied: order.designStatus !== "NOT_STARTED" || order.productionStatus !== "NOT_STARTED", advanceShortfall: 0, outstanding: 0, totalPaid: 0, paymentStatus: "UNPAID" };
  const stage = workflowStage(order);
  const shelf = order.shelfAssignments.find((entry: any) => entry.isActive)?.shelf?.name;
  const materials = order.productionJobs.flatMap((job: any) => (job.issues || []).map((issue: any) => ({ ...issue, job: job.reference })));
  const timeline = [
    { label: "Order confirmed", done: order.orderStatus !== "DRAFT" },
    { label: "Advance received", done: order.orderStatus !== "DRAFT" && order.orderStatus !== "AWAITING_ADVANCE" },
    { label: "Design approved", done: !order.designRequired || order.designStatus === "APPROVED" },
    { label: "Production completed", done: ["COMPLETED", "SENT_TO_STORE"].includes(order.productionStatus) },
    { label: "Received into Store", done: ["STORED", "RELEASED"].includes(order.storeStatus), detail: shelf ? `Shelf ${shelf}` : undefined },
    { label: "Customer contacted", done: order.communications.length > 0 },
    { label: "Final payment", done: can("payments.view") ? Number(summary.outstanding) === 0 && order.orderStatus !== "DRAFT" : ["COMPLETED"].includes(order.orderStatus) },
    { label: order.fulfillmentMethod === "DELIVERY" ? "Customer delivery" : "Customer pickup", done: ["COLLECTED", "DELIVERED"].includes(order.fulfillmentStatus) },
  ];
  const next = nextAction(order, summary, can);

  async function run(action: string, payload: Record<string, unknown>) {
    try { await mutate(action, payload); await reload(); setMessage(""); } catch (err) { setMessage(err instanceof Error ? err.message : "Action failed."); }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={order.reference}
        description={`${order.customer.name} · ${order.lines.map((line: any) => line.service.name).join(", ")}`}
        backHref="/orders"
        actions={
          <>
            {order.orderStatus === "DRAFT" && can("orders.create") ? <Link href={`/orders/${order.id}/edit`} className={buttonSecondary}>Edit</Link> : null}
            {order.orderStatus === "DRAFT" && can("orders.confirm") ? <button className={buttonPrimary} onClick={() => run("order.confirm", { id: order.id })}>Confirm order</button> : null}
            <a className={buttonSecondary} href={`/print/order/${order.id}`}>Print</a>
          </>
        }
      />
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <DetailGrid items={[
        { label: "Customer", value: <Link className="underline" href={`/customers/${order.customerId}`}>{order.customer.name}</Link> },
        { label: "Workflow stage", value: <Status value={stage} /> },
        { label: "Payment", value: can("payments.view") ? <Status value={summary.paymentStatus} /> : "Restricted" },
        ...(can("payments.view") ? [
          { label: "Order total", value: money(order.total) },
          { label: "Paid", value: money(summary.totalPaid) },
          { label: "Balance", value: money(summary.outstanding) },
        ] : []),
        { label: "Design", value: <Status value={order.designStatus} /> },
        { label: "Production", value: <Status value={order.productionStatus} /> },
        { label: "Store", value: <Status value={order.storeStatus} /> },
        { label: "Shelf", value: shelf || "None" },
      ]} />
      <Card className="space-y-2">
        <p className="text-sm text-muted">Next required action</p>
        <p className="font-medium">{next.title}</p>
        {next.detail ? <p className="text-sm text-muted">{next.detail}</p> : null}
        {next.href ? <Link href={next.href} className={buttonPrimary}>{next.action}</Link> : null}
      </Card>
      <Tabs tabs={["Overview", "Design", "Production", "Payments", "Materials", "Fulfillment", "History"]} value={tab} onChange={setTab} />
      {tab === "Overview" ? (
        <div className="space-y-4">
          <DataTable rows={order.lines} emptyTitle="No service lines." columns={[
            { key: "service", header: "Service", render: (row) => row.service.name },
            { key: "description", header: "Specifications" },
            { key: "quantity", header: "Qty", align: "right", render: (row) => qty(row.quantity) },
            { key: "unitPrice", header: "Price", render: (row) => can("payments.view") ? money(row.unitPrice) : "—" },
            { key: "lineTotal", header: "Total", align: "right", render: (row) => can("payments.view") ? money(row.lineTotal) : "—" },
          ]} />
          <Card><Timeline items={timeline} /></Card>
          <p className="text-sm">{order.instructions || "No additional specifications recorded."}</p>
        </div>
      ) : null}
      {tab === "Payments" ? (
        can("payments.view") ? (
          <div className="space-y-3">
            {Number(summary.outstanding) > 0 && order.orderStatus !== "DRAFT" && can("payments.record") ? <Link href={`/finance/payments/create?orderId=${order.id}`} className={buttonPrimary}>Record payment</Link> : null}
            <DataTable rows={order.payments} emptyTitle="No payments recorded." columns={[
              { key: "reference", header: "Payment", render: (row) => <Link className="underline" href={`/finance/payments/${row.id}`}>{row.reference}</Link> },
              { key: "amount", header: "Amount", render: (row) => money(row.amount) },
              { key: "verificationStatus", header: "Status", render: (row) => <Status value={row.verificationStatus} /> },
            ]} />
          </div>
        ) : <p className="text-sm text-muted">Payment information is restricted.</p>
      ) : null}
      {tab === "Design" ? <DataTable rows={order.designJobs} emptyTitle={order.designRequired ? "Design work appears after the advance is satisfied." : "This order does not require design."} columns={[
        { key: "reference", header: "Job", render: (row) => <Link className="underline" href={`/design/${row.id}`}>{row.reference}</Link> },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
      ]} /> : null}
      {tab === "Production" ? <DataTable rows={order.productionJobs} emptyTitle="Production jobs appear after advance and any required design approval." columns={[
        { key: "reference", header: "Job", render: (row) => <Link className="underline" href={`/production/${row.id}`}>{row.reference}</Link> },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
      ]} /> : null}
      {tab === "Materials" ? <DataTable rows={materials} emptyTitle="No materials issued for this order." columns={[
        { key: "reference", header: "Issue", render: (row) => <Link className="underline" href={`/production/materials/${row.id}`}>{row.reference}</Link> },
        { key: "job", header: "Job" },
        { key: "issuedBase", header: "Issued", align: "right", render: (row) => qty(row.issuedBase) },
        { key: "consumedBase", header: "Consumed", align: "right", render: (row) => qty(row.consumedBase) },
        { key: "wastedBase", header: "Wasted", align: "right", render: (row) => qty(row.wastedBase) },
        { key: "returnedBase", header: "Returned", align: "right", render: (row) => qty(row.returnedBase) },
        { key: "unitName", header: "Unit", render: (row) => data.items?.find((item: any) => item.id === row.itemId)?.baseUnit?.shortName || row.unitName || "—" },
      ]} /> : null}
      {tab === "Fulfillment" ? (
        <div className="space-y-3">
          <Card className="space-y-2 text-sm">
            <p>Shelf: {shelf || "None"}</p>
            <p>Method: {label(order.fulfillmentMethod)}</p>
            <p>Fulfillment: {label(order.fulfillmentStatus)}</p>
            {order.storeStatus === "STORED" && can("payments.view") && Number(summary.outstanding) > 0 ? <p>Physically ready. Full payment is still required before handover.</p> : null}
          </Card>
          <Link href={`/follow-ups/create?orderId=${order.id}`} className={buttonSecondary}>Record communication</Link>
          <DataTable rows={order.communications} emptyTitle="No communications recorded." columns={[
            { key: "contactedAt", header: "Date", render: (row) => date(row.contactedAt) },
            { key: "method", header: "Method", render: (row) => label(row.method) },
            { key: "outcome", header: "Outcome", render: (row) => label(row.outcome) },
            { key: "notes", header: "Notes" },
          ]} />
          <DataTable rows={order.fulfillments} emptyTitle="No pickup or delivery records." columns={[
            { key: "reference", header: "Record" },
            { key: "type", header: "Type", render: (row) => label(row.type) },
            { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
          ]} />
          <Attachments entityType="CustomerOrder" entityId={order.id} files={data.attachments} onUploaded={reload} />
        </div>
      ) : null}
      {tab === "History" ? <DataTable rows={data.activity} emptyTitle="No activity recorded." columns={[
        { key: "createdAt", header: "When", render: (row) => dateTime(row.createdAt) },
        { key: "actorName", header: "User" },
        { key: "action", header: "Action" },
        { key: "module", header: "Module" },
      ]} /> : null}
    </div>
  );
}

function nextAction(order: any, summary: any, can: (key: string) => boolean) {
  if (order.orderStatus === "CANCELLED") return { title: "This order is cancelled.", detail: "", action: "", href: "" };
  if (order.orderStatus === "COMPLETED") return { title: "Order completed.", detail: "Payment, fulfillment, and history are preserved.", action: "", href: "" };
  if (order.orderStatus === "DRAFT") return { title: "Confirm this order.", detail: "Finance will see the advance requirement after confirmation.", action: "", href: "" };
  if (order.orderStatus === "AWAITING_ADVANCE" || (can("payments.view") && !summary.advanceSatisfied)) {
    return can("payments.record")
      ? { title: `Record advance payment of ${money(summary.advanceShortfall)}.`, detail: "Design and production stay blocked until the agreed advance is received.", action: "Record payment", href: `/finance/payments/create?orderId=${order.id}` }
      : { title: "Waiting for the agreed advance.", detail: "Design and production stay blocked until Finance records the advance.", action: "", href: "" };
  }
  if (order.designRequired && order.designStatus !== "APPROVED") {
    const job = order.designJobs[0];
    if (!job) return { title: "Design work is being opened.", detail: "", action: "", href: "" };
    if (job.status === "AWAITING_APPROVAL") return can("design.view")
      ? { title: "Review the submitted design.", detail: "Production waits for the exact approved version.", action: "Review design", href: `/design/${job.id}` }
      : { title: "Waiting for design approval.", detail: "", action: "", href: "" };
    return can("design.view")
      ? { title: "Continue design preparation.", detail: "Assign, start, or upload the next design version.", action: "Open design job", href: `/design/${job.id}` }
      : { title: "Waiting for design preparation.", detail: "", action: "", href: "" };
  }
  const openJob = order.productionJobs.find((job: any) => !["COMPLETED", "SENT_TO_STORE"].includes(job.status));
  if (openJob) return can("production.view")
    ? { title: "Continue production.", detail: "Review, assign, issue materials, and complete quality checks.", action: "Open production job", href: `/production/${openJob.id}` }
    : { title: "Waiting for production.", detail: "", action: "", href: "" };
  if (order.productionJobs.length && order.productionJobs.every((job: any) => ["COMPLETED", "SENT_TO_STORE"].includes(job.status)) && !["INCOMING", "STORED", "RELEASED", "RETURNED"].includes(order.storeStatus)) {
    return { title: "Send the completed order to Store.", detail: "Every required production job is complete.", action: "Open completed jobs", href: "/production/completed" };
  }
  if (order.storeStatus === "INCOMING" || order.storeStatus === "RETURNED") {
    return can("store.receive")
      ? { title: "Receive the order and assign one shelf.", detail: "Store receipt does not change the outstanding balance.", action: "Receive order", href: `/store/incoming/${order.id}/receive` }
      : { title: "Waiting for Store receipt.", detail: "", action: "", href: "" };
  }
  if (order.storeStatus === "STORED" && order.communications.length === 0) {
    return can("communications.manage")
      ? { title: "Contact the customer.", detail: "Contact can be recorded even if payment is still outstanding.", action: "Record communication", href: `/follow-ups/create?orderId=${order.id}` }
      : { title: "Waiting for customer contact.", detail: "", action: "", href: "" };
  }
  if (order.storeStatus === "STORED" && can("payments.view") && Number(summary.outstanding) > 0) {
    return can("payments.record")
      ? { title: `Record remaining payment of ${money(summary.outstanding)} before pickup.`, detail: "The order is physically ready and still awaiting full payment.", action: "Record payment", href: `/finance/payments/create?orderId=${order.id}` }
      : { title: "Waiting for the remaining payment.", detail: "Pickup and delivery stay blocked until the balance is zero.", action: "", href: "" };
  }
  if (order.storeStatus === "STORED" && order.fulfillmentMethod === "DELIVERY") {
    return can("fulfillment.dispatch")
      ? { title: "Dispatch the paid order.", detail: "Dispatch releases the shelf. Delivery confirmation completes the order.", action: "Prepare delivery", href: `/store/fulfillment/${order.id}/dispatch` }
      : { title: "Ready for delivery.", detail: "Full payment is required before dispatch.", action: "", href: "" };
  }
  if (order.storeStatus === "STORED") {
    return can("fulfillment.pickup")
      ? { title: "Confirm customer pickup.", detail: "Record the actual collector. Partial pickup is not allowed.", action: "Confirm pickup", href: `/store/fulfillment/${order.id}/pickup` }
      : { title: "Ready for collection.", detail: "Full payment is required before handover.", action: "", href: "" };
  }
  if (order.fulfillmentStatus === "DISPATCHED") {
    const fulfillment = order.fulfillments[0];
    return { title: "Confirm delivery or record a failed attempt.", detail: "Dispatch alone does not complete the order.", action: "Open delivery", href: fulfillment ? `/store/fulfillment/records/${fulfillment.id}` : "/store/fulfillment" };
  }
  return { title: "No further action is required.", detail: "", action: "", href: "" };
}
