"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money, qty } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
export default function ItemsPage() {
  const { data, loading } = useResource<any>("items");
  const [q, setQ] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stock, setStock] = useState("");
  const rows = (data?.rows || []).filter((row: any) => {
    const status = Number(row.balance) <= 0 ? "OUT_OF_STOCK" : Number(row.balance) <= Number(row.minStock) ? "LOW_STOCK" : "IN_STOCK";
    return matchesQuery(q, row.code, row.name, row.category?.name) && (!categoryId || row.categoryId === categoryId) && (!stock || status === stock);
  });
  return (
    <div>
      <PageHeader title="Items" description="Raw materials and supplies. Services are managed separately under Services & Pricing." actions={<Link href="/stock/items/create" className={buttonPrimary}>New Item</Link>} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search items..." />
        <FilterField label="Category"><select className={filterControlClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}><option value="">All categories</option>{(data?.categories || []).map((category: any) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></FilterField>
        <FilterField label="Stock status"><select className={filterControlClass} value={stock} onChange={(e) => setStock(e.target.value)}><option value="">All statuses</option><option value="IN_STOCK">In stock</option><option value="LOW_STOCK">Low stock</option><option value="OUT_OF_STOCK">Out of stock</option></select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setCategoryId(""); setStock(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No stock items registered yet." emptyAction={<Link href="/stock/items/create" className={buttonPrimary}>New Item</Link>} columns={[
        { key: "code", header: "Code", render: (row) => <Link className="underline" href={`/stock/items/${row.id}`}>{row.code}</Link> },
        { key: "name", header: "Item" },
        { key: "category", header: "Category", render: (row) => row.category.name },
        { key: "baseUnit", header: "Base unit", render: (row) => row.baseUnit.shortName },
        { key: "balance", header: "Available", align: "right", render: (row) => qty(row.balance) },
        { key: "minStock", header: "Minimum", align: "right", render: (row) => qty(row.minStock) },
        { key: "standardCost", header: "Cost", align: "right", render: (row) => money(row.standardCost) },
        { key: "status", header: "Stock", render: (row) => <Status value={Number(row.balance) <= 0 ? "OUT_OF_STOCK" : Number(row.balance) <= Number(row.minStock) ? "LOW_STOCK" : "IN_STOCK"} /> },
        { key: "isActive", header: "Active", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/stock/items/${row.id}`}>View</Link><Link href={`/stock/items/${row.id}/edit`}>Edit</Link></div> },
      ]} />
    </div>
  );
}
