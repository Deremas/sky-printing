"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, money } from "@/lib/client/api";
import { Card, DataTable, DetailGrid, LoadingState, PageHeader, Status, Tabs, buttonPrimary } from "@/components/ui";
import { label } from "@/lib/sky/labels";

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("customer", { id });
  const [tab, setTab] = useState("Overview");
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error || "Customer not found."}</p>;
  const { customer } = data;
  return (
    <div className="space-y-4">
      <PageHeader
        title={customer.name}
        description={`${customer.code} · ${label(customer.type)}`}
        backHref="/customers"
        actions={<Link href={`/customers/${customer.id}/edit`} className={buttonPrimary}>Edit</Link>}
      />
      <DetailGrid items={[
        { label: "Phone", value: customer.phone || "—" },
        { label: "Email", value: customer.email || "—" },
        { label: "Address", value: customer.address || "—" },
        { label: "Business", value: customer.businessName || "—" },
        { label: "Orders", value: customer.orders.length },
        { label: "Outstanding", value: money(data.outstanding) },
        { label: "Status", value: <Status value={customer.isActive ? "Active" : "Inactive"} /> },
        { label: "Created", value: date(customer.createdAt) },
      ]} />
      <Tabs tabs={["Overview", "Orders", "Payments", "Outstanding Balances", "Communications", "Activity"]} value={tab} onChange={setTab} />
      {tab === "Overview" ? <Card><p className="text-sm">{customer.notes || "No notes recorded."}</p></Card> : null}
      {tab === "Orders" ? <DataTable rows={customer.orders} emptyTitle="No orders for this customer." columns={[
        { key: "reference", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
        { key: "orderStatus", header: "Status", render: (row) => <Status value={row.orderStatus} /> },
        { key: "total", header: "Total", align: "right", render: (row) => money(row.total) },
      ]} /> : null}
      {tab === "Payments" ? <DataTable rows={customer.payments} emptyTitle="No payments recorded." columns={[
        { key: "reference", header: "Payment", render: (row) => <Link className="underline" href={`/finance/payments/${row.id}`}>{row.reference}</Link> },
        { key: "amount", header: "Amount", align: "right", render: (row) => money(row.amount) },
        { key: "verificationStatus", header: "Status", render: (row) => <Status value={row.verificationStatus} /> },
      ]} /> : null}
      {tab === "Outstanding Balances" ? <DataTable rows={customer.orders.filter((row: any) => Number(row.total) - Number(row.totalPaid) > 0 && !["DRAFT", "CANCELLED"].includes(row.orderStatus))} emptyTitle="No outstanding balances." columns={[
        { key: "reference", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
        { key: "balance", header: "Outstanding", align: "right", render: (row) => money(Number(row.total) - Number(row.totalPaid)) },
      ]} /> : null}
      {tab === "Communications" ? <DataTable rows={data.communications} emptyTitle="No communications recorded." columns={[
        { key: "contactedAt", header: "Date", render: (row) => date(row.contactedAt) },
        { key: "method", header: "Method", render: (row) => label(row.method) },
        { key: "outcome", header: "Outcome", render: (row) => label(row.outcome) },
        { key: "notes", header: "Notes" },
      ]} /> : null}
      {tab === "Activity" ? <DataTable rows={data.activity || []} emptyTitle="No activity recorded for this customer." columns={[
        { key: "createdAt", header: "When", render: (row) => date(row.createdAt) },
        { key: "actorName", header: "User" },
        { key: "action", header: "Action" },
        { key: "module", header: "Module" },
        { key: "summary", header: "Summary", render: (row) => row.summary || row.entityType },
      ]} /> : null}
    </div>
  );
}
