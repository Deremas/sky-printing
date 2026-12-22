"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
import { label } from "@/lib/sky/labels";
export default function UnitsPage() {
  const { data, loading } = useResource<any>("units");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.name, row.shortName, row.classification));
  return (
    <div>
      <PageHeader title="Units of Measurement" actions={<Link href="/stock/units/create" className={buttonPrimary}>New Unit</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search units..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No units configured yet." emptyAction={<Link href="/stock/units/create" className={buttonPrimary}>New Unit</Link>} columns={[
        { key: "name", header: "Unit" },
        { key: "shortName", header: "Symbol" },
        { key: "classification", header: "Class", render: (row) => label(row.classification || "COUNT") },
        { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive === false ? "Inactive" : "Active"} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/stock/units/${row.id}/edit`}>Edit</Link> },
      ]} />
    </div>
  );
}
