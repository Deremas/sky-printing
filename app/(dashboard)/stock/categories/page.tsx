"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function CategoriesPage() {
  const { data, loading } = useResource<any>("categories");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.name, row.code));
  return (
    <div>
      <PageHeader title="Categories" description="Material categories, separate from service categories." actions={<Link href="/stock/categories/create" className={buttonPrimary}>New Category</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search categories..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No material categories yet." emptyAction={<Link href="/stock/categories/create" className={buttonPrimary}>New Category</Link>} columns={[
        { key: "name", header: "Category" },
        { key: "code", header: "Code", render: (row) => row.code || "—" },
        { key: "items", header: "Items", render: (row) => row.items?.length || 0 },
        { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/stock/categories/${row.id}/edit`}>Edit</Link> },
      ]} />
    </div>
  );
}
