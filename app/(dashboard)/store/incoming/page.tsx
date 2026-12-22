"use client";
import Link from "next/link";
import { useResource } from "@/lib/client/hooks";
import { date } from "@/lib/client/api";
import { useState } from "react";
import { DataTable, PageHeader, SearchInput, Status, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function IncomingOrdersPage() {
  const { data, loading, error } = useResource<any>("incoming");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.customer?.name));
  return (
    <div>
      <PageHeader title="Incoming Orders" description="Completed customer orders sent from Production. Receipt and shelf assignment happen on a dedicated page." />
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search order or customer..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No completed orders awaiting Store receipt." emptyDescription="Orders appear here after Production sends the completed work to Store." columns={[
        { key: "reference", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
        { key: "customer", header: "Customer", render: (row) => row.customer.name },
        { key: "updatedAt", header: "Sent", render: (row) => date(row.updatedAt) },
        { key: "storeStatus", header: "Receipt status", render: (row) => <Status value={row.storeStatus} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/store/incoming/${row.id}/receive`}>Receive</Link> },
      ]} />
    </div>
  );
}
