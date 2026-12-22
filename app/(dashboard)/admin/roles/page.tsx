"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";
export default function RolesPage() {
  const { data, loading } = useResource<any>("roles");
  const [q, setQ] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.name, row.description));
  return (
    <div>
      <PageHeader title="Roles & Permissions" actions={<Link href="/admin/roles/create" className={buttonPrimary}>New Role</Link>} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search roles..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No roles configured." columns={[
        { key: "name", header: "Role", render: (row) => <Link className="underline" href={`/admin/roles/${row.id}`}>{row.name}</Link> },
        { key: "description", header: "Description" },
        { key: "permissions", header: "Permissions", render: (row) => row.permissions?.length || 0 },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/admin/roles/${row.id}`}>View</Link><Link href={`/admin/roles/${row.id}/edit`}>Edit</Link></div> },
      ]} />
    </div>
  );
}
