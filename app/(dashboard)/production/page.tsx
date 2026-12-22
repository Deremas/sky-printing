"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";

const TABS: Array<[string, string]> = [
  ["Pending Review", "PENDING_REVIEW"],
  ["Scheduled", "SCHEDULED"],
  ["In Production", "IN_PRODUCTION"],
  ["On Hold", "ON_HOLD"],
  ["Quality Check", "QUALITY_CHECK"],
  ["Completed", "COMPLETED"],
];

export default function ProductionPage() {
  const [tab, setTab] = useState("Pending Review");
  const [q, setQ] = useState("");
  const status = TABS.find((item) => item[0] === tab)?.[1] || "";
  const { data, loading, error } = useResource<any>("production", { status });
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.order?.reference, row.order?.customer?.name));
  return (
    <div className="space-y-4">
      <PageHeader title="Production Orders" description="Production jobs originate from eligible customer orders after advance payment and any required design approval." />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <Tabs tabs={TABS.map((item) => item[0])} value={tab} onChange={setTab} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search job, order, or customer..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No production orders in progress." emptyDescription="Jobs appear after an eligible order is ready for Production Manager review." columns={[
        { key: "reference", header: "Job", render: (row) => <Link className="underline" href={`/production/${row.id}`}>{row.reference}</Link> },
        { key: "order", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.orderId}`}>{row.order.reference}</Link> },
        { key: "customer", header: "Customer", render: (row) => row.order.customer.name },
        { key: "priority", header: "Priority" },
        { key: "expectedDate", header: "Expected", render: (row) => date(row.expectedDate) },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/production/${row.id}`}>Open</Link> },
      ]} />
    </div>
  );
}
