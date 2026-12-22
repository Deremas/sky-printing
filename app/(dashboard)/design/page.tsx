"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";

const TABS: Array<[string, string]> = [
  ["Awaiting Assignment", "PENDING_ASSIGNMENT"],
  ["Assigned", "ASSIGNED"],
  ["In Progress", "IN_PROGRESS"],
  ["Revision Required", "REVISION_REQUIRED"],
  ["Awaiting Approval", "AWAITING_APPROVAL"],
  ["Approved", "APPROVED"],
];

export default function DesignJobsPage() {
  const [tab, setTab] = useState("Awaiting Assignment");
  const [q, setQ] = useState("");
  const status = TABS.find((item) => item[0] === tab)?.[1] || "";
  const { data, loading, error } = useResource<any>("design", { status });
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.order?.reference, row.order?.customer?.name));
  return (
    <div className="space-y-4">
      <PageHeader title="Design Jobs" description="Design jobs originate from confirmed customer orders after the advance is satisfied." />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <Tabs tabs={TABS.map((item) => item[0])} value={tab} onChange={setTab} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search job, order, or customer..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No design jobs awaiting assignment." emptyDescription="Jobs appear after a design-required order satisfies its advance payment." columns={[
        { key: "reference", header: "Job", render: (row) => <Link className="underline" href={`/design/${row.id}`}>{row.reference}</Link> },
        { key: "order", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.orderId}`}>{row.order.reference}</Link> },
        { key: "customer", header: "Customer", render: (row) => row.order.customer.name },
        { key: "versions", header: "Version", render: (row) => row.versions?.length || 0 },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
        { key: "expectedDate", header: "Due", render: (row) => date(row.expectedDate) },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/design/${row.id}`}>Open</Link> },
      ]} />
    </div>
  );
}
