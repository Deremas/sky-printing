"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function ReceiptsPage() {
  const { data, loading } = useResource<any>("receipts");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.purchase?.reference, row.purchase?.supplier?.name));
  return (
    <div>
      <PageHeader title="Stock Receipts" description="Receipts are posted from purchases or authorized opening stock." />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search receipt, purchase, or supplier..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No stock receipts recorded." columns={[
        { key: "reference", header: "Receipt" },
        { key: "receivedAt", header: "Date", render: (row) => date(row.receivedAt) },
        { key: "purchase", header: "Purchase", render: (row) => <Link className="underline" href={`/purchases/${row.purchaseId}`}>{row.purchase.reference}</Link> },
        { key: "supplier", header: "Supplier", render: (row) => row.purchase.supplier.name },
        { key: "lines", header: "Items", render: (row) => row.lines.length },
      ]} />
    </div>
  );
}
