"use client";

import Link from "next/link";
import { useResource } from "@/lib/client/hooks";
import { date, mutate } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
import { useState } from "react";

export default function CompletedJobsPage() {
  const { data, loading, reload } = useResource<any>("production", { status: "COMPLETED" });
  const sent = useResource<any>("production", { status: "SENT_TO_STORE" });
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const rows = [...(data?.rows || []), ...(sent.data?.rows || [])].filter((row: any) => matchesQuery(q, row.reference, row.order?.reference, row.order?.customer?.name));
  return (
    <div>
      <PageHeader title="Completed Jobs" description="Production completion and Store receipt remain separate events." />
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search job, order, or customer..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No completed production jobs." columns={[
        { key: "reference", header: "Job", render: (row) => <Link className="underline" href={`/production/${row.id}`}>{row.reference}</Link> },
        { key: "order", header: "Order", render: (row) => row.order.reference },
        { key: "customer", header: "Customer", render: (row) => row.order.customer.name },
        { key: "completedAt", header: "Completed", render: (row) => date(row.completedAt) },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
        { key: "actions", header: "Actions", render: (row) => row.status === "COMPLETED" ? <button onClick={async () => { try { await mutate("production.sendToStore", { orderId: row.orderId }); await reload(); await sent.reload(); } catch (err) { setError(err instanceof Error ? err.message : "Unable to send."); } }}>Send to Store</button> : "Sent" },
      ]} />
    </div>
  );
}
