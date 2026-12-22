"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function BalancesPage() {
  const [tab, setTab] = useState("All Outstanding Balances");
  const [q, setQ] = useState("");
  const { data, loading } = useResource<any>("balances");
  const rows = (data?.rows || []).filter((row: any) => Number(row.summary.outstanding) > 0);
  const filtered = (tab === "Awaiting Advance" ? rows.filter((row: any) => !row.summary.advanceSatisfied)
    : tab === "Partially Paid" ? rows.filter((row: any) => row.summary.paymentStatus === "PARTIALLY_PAID")
    : tab === "Ready Orders Awaiting Final Payment" ? rows.filter((row: any) => row.storeStatus === "STORED")
    : rows).filter((row: any) => matchesQuery(q, row.reference, row.customer?.name));
  return (
    <div className="space-y-4">
      <PageHeader title="Outstanding Balances" description="Outstanding balances are not cash received." />
      <Tabs tabs={["Awaiting Advance", "Partially Paid", "Ready Orders Awaiting Final Payment", "All Outstanding Balances"]} value={tab} onChange={setTab} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search order or customer..." /></Toolbar>
      <DataTable loading={loading} rows={filtered} emptyTitle="No outstanding customer balances." columns={[
        { key: "reference", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
        { key: "customer", header: "Customer", render: (row) => row.customer.name },
        { key: "total", header: "Total", align: "right", render: (row) => money(row.total) },
        { key: "advanceRequired", header: "Advance", align: "right", render: (row) => money(row.advanceRequired) },
        { key: "advanceShortfall", header: "Shortfall", align: "right", render: (row) => money(row.summary.advanceShortfall) },
        { key: "paid", header: "Paid", align: "right", render: (row) => money(row.summary.totalPaid) },
        { key: "outstanding", header: "Outstanding", align: "right", render: (row) => money(row.summary.outstanding) },
        { key: "orderStatus", header: "Stage", render: (row) => <Status value={row.summary.advanceSatisfied ? row.orderStatus : "AWAITING_ADVANCE"} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/finance/payments/create?orderId=${row.id}`}>Record Payment</Link> },
      ]} />
    </div>
  );
}
