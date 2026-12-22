"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DataTable, PageHeader, Pagination, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField } from "@/components/filters";
import { label } from "@/lib/sky/labels";

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const params = useMemo(() => ({ q, status, page: String(page) }), [q, status, page]);
  const { data, loading, error } = useResource<{ total: number; pageSize: number; rows: any[] }>("customers", params);

  return (
    <div>
      <PageHeader
        title="Customers"
        description="Individual and business customers for Sky Printing orders."
        actions={<Link href="/customers/create" className={buttonPrimary}>New Customer</Link>}
      />
      <Toolbar>
        <SearchInput value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Search customers..." />
        <FilterField label="Status">
          <select className={filterControlClass} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setStatus(""); setPage(1); }}>Reset</button>
      </Toolbar>
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <DataTable
        loading={loading}
        rows={data?.rows || []}
        emptyTitle="No customers registered yet."
        emptyDescription="Create the first customer before registering an order."
        emptyAction={<Link href="/customers/create" className={buttonPrimary}>New Customer</Link>}
        columns={[
          { key: "code", header: "Code", render: (row) => <Link className="underline" href={`/customers/${row.id}`}>{row.code}</Link> },
          { key: "name", header: "Name" },
          { key: "type", header: "Type", render: (row) => label(row.type) },
          { key: "businessName", header: "Business", render: (row) => row.businessName || "—" },
          { key: "phone", header: "Phone", render: (row) => row.phone || "—" },
          { key: "email", header: "Email", render: (row) => row.email || "—" },
          { key: "orderCount", header: "Orders" },
          { key: "outstanding", header: "Outstanding", align: "right", render: (row) => row.outstanding == null ? "—" : money(row.outstanding) },
          { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
          { key: "actions", header: "Actions", render: (row) => (
            <div className="flex gap-2">
              <Link href={`/customers/${row.id}`}>View</Link>
              <Link href={`/customers/${row.id}/edit`}>Edit</Link>
            </div>
          ) },
        ]}
      />
      <Pagination page={page} pageSize={data?.pageSize || 20} total={data?.total || 0} onPage={setPage} />
    </div>
  );
}
