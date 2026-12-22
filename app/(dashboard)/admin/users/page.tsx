"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
export default function UsersPage() {
  const { data, loading } = useResource<any>("users");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.username, row.firstName, row.lastName, row.roleRecord?.name, row.department) && (!status || (status === "ACTIVE" ? row.isActive : !row.isActive)));
  return (
    <div>
      <PageHeader title="Users" actions={<Link href="/admin/users/create" className={buttonPrimary}>New User</Link>} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search users..." />
        <FilterField label="Status"><select className={filterControlClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setStatus(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No users found." columns={[
        { key: "username", header: "Username", render: (row) => <Link className="underline" href={`/admin/users/${row.id}`}>{row.username}</Link> },
        { key: "name", header: "Name", render: (row) => `${row.firstName} ${row.lastName || ""}` },
        { key: "role", header: "Role", render: (row) => row.roleRecord?.name || row.role },
        { key: "department", header: "Department", render: (row) => row.department || "—" },
        { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/admin/users/${row.id}`}>View</Link><Link href={`/admin/users/${row.id}/edit`}>Edit</Link></div> },
      ]} />
    </div>
  );
}
