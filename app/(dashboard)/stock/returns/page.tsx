"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { qty } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function ReturnsPage() {
  const { data, loading } = useResource<any>("materials");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => Number(row.returnedBase) > 0 && matchesQuery(q, row.reference, row.job?.reference, row.item?.name));
  return (
    <div>
      <PageHeader title="Stock Returns" description="Returns are posted against the original stock issue." actions={<Link href="/stock/returns/create" className={buttonPrimary}>New Stock Return</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search return, job, or item..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No stock returns recorded." columns={[
        { key: "reference", header: "Issue", render: (row) => <Link className="underline" href={`/production/materials/${row.id}`}>{row.reference}</Link> },
        { key: "job", header: "Job", render: (row) => row.job.reference },
        { key: "item", header: "Item", render: (row) => row.item?.name || "—" },
        { key: "returnedBase", header: "Returned", align: "right", render: (row) => qty(row.returnedBase) },
        { key: "unit", header: "Unit", render: (row) => row.item?.baseUnit?.shortName || row.unitName || "—" },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/production/materials/${row.id}/reconcile`}>Reconcile</Link> },
      ]} />
    </div>
  );
}
