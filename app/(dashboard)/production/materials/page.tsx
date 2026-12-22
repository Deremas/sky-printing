"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, qty } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";

export default function MaterialUsagePage() {
  const { data, loading, error } = useResource<any>("materials");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.job?.reference, row.job?.order?.reference, row.item?.name));
  return (
    <div>
      <PageHeader title="Material Usage" description="Issue materials once, then reconcile consumption, wastage, and returns." actions={<Link href="/production/materials/issue" className={buttonPrimary}>Issue materials</Link>} />
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search issue, job, order, or item..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No production material records yet." emptyDescription="Issue materials from an eligible production job." columns={[
        { key: "reference", header: "Issue", render: (row) => <Link className="underline" href={`/production/materials/${row.id}`}>{row.reference}</Link> },
        { key: "job", header: "Job", render: (row) => row.job.reference },
        { key: "order", header: "Order", render: (row) => row.job.order.reference },
        { key: "item", header: "Item", render: (row) => row.item?.name || "—" },
        { key: "issuedBase", header: "Issued", align: "right", render: (row) => qty(row.issuedBase) },
        { key: "consumedBase", header: "Consumed", align: "right", render: (row) => qty(row.consumedBase) },
        { key: "wastedBase", header: "Wasted", align: "right", render: (row) => qty(row.wastedBase) },
        { key: "returnedBase", header: "Returned", align: "right", render: (row) => qty(row.returnedBase) },
        { key: "unaccounted", header: "Unaccounted", align: "right", render: (row) => qty(row.unaccounted) },
        { key: "unitName", header: "Unit", render: (row) => row.item?.baseUnit?.shortName || row.unitName || "—" },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
        { key: "createdAt", header: "Date", render: (row) => date(row.createdAt) },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/production/materials/${row.id}/reconcile`}>Reconcile</Link> },
      ]} />
    </div>
  );
}
