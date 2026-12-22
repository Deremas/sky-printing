"use client";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { dateTime } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Toolbar } from "@/components/ui";
export default function ActivityPage() {
  const [q, setQ] = useState("");
  const { data, loading } = useResource<any>("activity");
  const rows = (data?.rows || []).filter((row: any) => !q || `${row.actorName} ${row.action} ${row.module}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader title="Activity Logs" description="Historical records remain available after users are deactivated." />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search activity..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No activity recorded yet." columns={[
        { key: "createdAt", header: "When", render: (row) => dateTime(row.createdAt) },
        { key: "actorName", header: "User" },
        { key: "action", header: "Action" },
        { key: "module", header: "Module" },
        { key: "entityType", header: "Record" },
        { key: "reason", header: "Summary", render: (row) => row.reason || "—" },
      ]} />
    </div>
  );
}
