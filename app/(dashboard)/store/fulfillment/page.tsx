"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
import { label } from "@/lib/sky/labels";
export default function FulfillmentPage() {
  const [tab, setTab] = useState("Awaiting Pickup");
  const [q, setQ] = useState("");
  const { data, loading } = useResource<any>("fulfillments");
  const awaiting = data?.awaiting || [];
  const pickup = awaiting.filter((row: any) => row.fulfillmentMethod === "PICKUP" && matchesQuery(q, row.reference, row.customer?.name, row.customer?.phone));
  const delivery = awaiting.filter((row: any) => row.fulfillmentMethod === "DELIVERY" && row.orderStatus !== "OUT_FOR_DELIVERY" && matchesQuery(q, row.reference, row.customer?.name, row.customer?.phone));
  const out = (data?.rows || []).filter((row: any) => row.status === "DISPATCHED" && matchesQuery(q, row.reference, row.order?.reference, row.order?.customer?.name));
  const completed = (data?.rows || []).filter((row: any) => ["COLLECTED", "DELIVERED"].includes(row.status) && matchesQuery(q, row.reference, row.order?.reference, row.order?.customer?.name));
  const failed = (data?.rows || []).filter((row: any) => row.status === "FAILED" && matchesQuery(q, row.reference, row.order?.reference, row.order?.customer?.name));
  return (
    <div className="space-y-4">
      <PageHeader title="Pickup & Delivery" description="Full payment and one active shelf are required before handover or dispatch." />
      <Tabs tabs={["Awaiting Pickup", "Awaiting Delivery", "Out for Delivery", "Completed", "Failed or Returned"]} value={tab} onChange={setTab} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search order or customer..." /></Toolbar>
      {tab === "Awaiting Pickup" ? <DataTable loading={loading} rows={pickup} emptyTitle="No orders awaiting pickup." columns={awaitingCols("pickup")} /> : null}
      {tab === "Awaiting Delivery" ? <DataTable rows={delivery} emptyTitle="No orders awaiting delivery." columns={awaitingCols("dispatch")} /> : null}
      {tab === "Out for Delivery" ? <DataTable rows={out} emptyTitle="No deliveries currently out." columns={fulfillCols()} /> : null}
      {tab === "Completed" ? <DataTable rows={completed} emptyTitle="No completed fulfillments." columns={fulfillCols()} /> : null}
      {tab === "Failed or Returned" ? <DataTable rows={failed} emptyTitle="No failed deliveries." columns={fulfillCols()} /> : null}
    </div>
  );
}
function awaitingCols(kind: "pickup" | "dispatch") {
  return [
    { key: "reference", header: "Order", render: (row: any) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
    { key: "customer", header: "Customer", render: (row: any) => row.customer.name },
    { key: "phone", header: "Phone", render: (row: any) => row.customer.phone || "—" },
    { key: "shelf", header: "Shelf", render: (row: any) => row.shelfAssignments?.[0]?.shelf?.name || "—" },
    { key: "outstanding", header: "Outstanding", render: (row: any) => money(Number(row.total) - Number(row.totalPaid)) },
    { key: "actions", header: "Actions", render: (row: any) => <Link href={kind === "pickup" ? `/store/fulfillment/${row.id}/pickup` : `/store/fulfillment/${row.id}/dispatch`}>{kind === "pickup" ? "Confirm pickup" : "Prepare delivery"}</Link> },
  ];
}
function fulfillCols() {
  return [
    { key: "reference", header: "Reference" },
    { key: "order", header: "Order", render: (row: any) => row.order.reference },
    { key: "customer", header: "Customer", render: (row: any) => row.order.customer.name },
    { key: "status", header: "Status", render: (row: any) => <Status value={row.status} /> },
    { key: "type", header: "Method", render: (row: any) => label(row.type) },
    { key: "actions", header: "Actions", render: (row: any) => row.status === "DISPATCHED" ? <Link href={`/store/fulfillment/records/${row.id}`}>Confirm or fail</Link> : "—" },
  ];
}
