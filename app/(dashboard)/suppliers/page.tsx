"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
export default function SuppliersPage() {
  const { data, loading } = useResource<any>("suppliers");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.code, row.name, row.contactPerson, row.phone) && (!status || (status === "ACTIVE" ? row.isActive : !row.isActive)));
  return (
    <div>
      <PageHeader title="Suppliers" actions={<Link href="/suppliers/create" className={buttonPrimary}>New Supplier</Link>} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search suppliers..." />
        <FilterField label="Status"><select className={filterControlClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setStatus(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No suppliers registered yet." emptyAction={<Link href="/suppliers/create" className={buttonPrimary}>New Supplier</Link>} columns={[
        { key: "code", header: "Code", render: (row) => row.code || "—" },
        { key: "name", header: "Supplier", render: (row) => <Link className="underline" href={`/suppliers/${row.id}`}>{row.name}</Link> },
        { key: "contactPerson", header: "Contact", render: (row) => row.contactPerson || "—" },
        { key: "phone", header: "Phone", render: (row) => row.phone || "—" },
        { key: "email", header: "Email", render: (row) => row.email || "—" },
        { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/suppliers/${row.id}`}>View</Link><Link href={`/suppliers/${row.id}/edit`}>Edit</Link></div> },
      ]} />
    </div>
  );
}
