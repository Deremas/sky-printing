"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, qty } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function IssuesPage() {
  const { data, loading } = useResource<any>("issues");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.job?.reference, row.item?.name));
  return (
    <div>
      <PageHeader title="Stock Issues" description="Production issues use the same stock posting mechanism as Material Usage." actions={<Link href="/production/materials/issue" className={buttonPrimary}>New Stock Issue</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search issue, job, or item..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No stock issues recorded." columns={[
        { key: "reference", header: "Issue", render: (row) => <Link className="underline" href={`/production/materials/${row.id}`}>{row.reference}</Link> },
        { key: "createdAt", header: "Date", render: (row) => date(row.createdAt) },
        { key: "job", header: "Production order", render: (row) => row.job.reference },
        { key: "item", header: "Item", render: (row) => row.item?.name },
        { key: "issuedBase", header: "Issued", align: "right", render: (row) => qty(row.issuedBase) },
        { key: "unit", header: "Unit", render: (row) => row.item?.baseUnit?.shortName || row.unitName || "—" },
      ]} />
    </div>
  );
}
