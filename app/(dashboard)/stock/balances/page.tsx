"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { qty } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
export default function BalancesPage() {
  const [tab, setTab] = useState("All");
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const { data, loading } = useResource<any>("items");
  const rows = (data?.rows || []).filter((row: any) => {
    const matchesTab = tab === "Low Stock" ? Number(row.balance) > 0 && Number(row.balance) <= Number(row.minStock) : tab === "Out of Stock" ? Number(row.balance) <= 0 : true;
    return matchesTab && matchesQuery(q, row.code, row.name, row.category?.name) && (!categoryId || row.categoryId === categoryId);
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Stock Balances" description="Balances come from posted inventory batches." />
      <Tabs tabs={["All", "Low Stock", "Out of Stock"]} value={tab} onChange={setTab} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search items..." />
        <FilterField label="Category"><select className={filterControlClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">All categories</option>{(data?.categories || []).map((category: any) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setCategoryId(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No stock balances to display." columns={[
        { key: "code", header: "Code" },
        { key: "name", header: "Item", render: (row) => <Link className="underline" href={`/stock/items/${row.id}`}>{row.name}</Link> },
        { key: "category", header: "Category", render: (row) => row.category.name },
        { key: "baseUnit", header: "Unit", render: (row) => row.baseUnit.shortName },
        { key: "balance", header: "Available", align: "right", render: (row) => qty(row.balance) },
        { key: "minStock", header: "Minimum", align: "right", render: (row) => qty(row.minStock) },
        { key: "status", header: "Status", render: (row) => <Status value={Number(row.balance) <= 0 ? "OUT_OF_STOCK" : Number(row.balance) <= Number(row.minStock) ? "LOW_STOCK" : "IN_STOCK"} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/stock/bin-cards?itemId=${row.id}`}>Bin card</Link> },
      ]} />
    </div>
  );
}
