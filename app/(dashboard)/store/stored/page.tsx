"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { SearchInput, Toolbar } from "@/components/ui";
import { money } from "@/lib/client/api";
import { DataTable, PageHeader, Status } from "@/components/ui";
import { label } from "@/lib/sky/labels";
export default function StoredOrdersPage() {
  const { data, loading, error } = useResource<any>("stored");
  const [q, setQ] = useState("");
  const rows = useMemo(() => (data?.orders || []).filter((row: any) => [row.reference, row.customer, row.phone, row.shelf].some((value) => String(value || "").toLowerCase().includes(q.trim().toLowerCase()))), [data, q]);
  return (
    <div>
      <PageHeader title="Stored Orders" description="Search by order, customer, phone, or shelf. Physically ready orders may still have an outstanding balance." />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search order, customer, phone, or shelf..." /></Toolbar>
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <DataTable loading={loading} rows={rows} emptyTitle="No stored orders." columns={[
        { key: "reference", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
        { key: "customer", header: "Customer" },
        { key: "shelf", header: "Shelf" },
        { key: "outstanding", header: "Outstanding", render: (row) => money(row.outstanding) },
        { key: "paymentStatus", header: "Payment", render: (row) => <Status value={row.paymentStatus} /> },
        { key: "fulfillmentMethod", header: "Fulfillment", render: (row) => label(row.fulfillmentMethod) },
        { key: "status", header: "Readiness" },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/store/stored/${row.id}`}>View</Link> },
      ]} />
    </div>
  );
}
