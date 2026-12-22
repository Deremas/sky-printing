"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function PurchasePaymentsPage() {
  const { data, loading } = useResource<any>("purchases");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => Number(row.debtAmount) > 0 && matchesQuery(q, row.reference, row.supplier?.name));
  return (
    <div>
      <PageHeader title="Purchase Payments" actions={<Link href="/finance/purchase-payments/create" className={buttonPrimary}>Record Purchase Payment</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search purchase or supplier..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No outstanding supplier balances." columns={[
        { key: "reference", header: "Purchase", render: (row) => <Link className="underline" href={`/purchases/${row.id}`}>{row.reference}</Link> },
        { key: "supplier", header: "Supplier", render: (row) => row.supplier.name },
        { key: "debtAmount", header: "Balance", align: "right", render: (row) => money(row.debtAmount) },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/finance/purchase-payments/create?purchaseId=${row.id}`}>Pay</Link> },
      ]} />
    </div>
  );
}
