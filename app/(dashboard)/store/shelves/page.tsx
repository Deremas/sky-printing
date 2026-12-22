"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function ShelvesPage() {
  const { data, loading } = useResource<any>("shelves");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.code, row.name, row.description));
  return (
    <div>
      <PageHeader title="Shelves" description="One active shelf per customer order. Multiple orders may share a shelf." actions={<Link href="/store/shelves/create" className={buttonPrimary}>New Shelf</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search shelves..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No shelves configured yet." emptyAction={<Link href="/store/shelves/create" className={buttonPrimary}>New Shelf</Link>} columns={[
        { key: "code", header: "Code", render: (row) => <Link className="underline" href={`/store/shelves/${row.id}`}>{row.code}</Link> },
        { key: "name", header: "Name" },
        { key: "description", header: "Position", render: (row) => row.description || "—" },
        { key: "assignments", header: "Active orders", render: (row) => row.assignments?.length || 0 },
        { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/store/shelves/${row.id}`}>View</Link><Link href={`/store/shelves/${row.id}/edit`}>Edit</Link></div> },
      ]} />
    </div>
  );
}
