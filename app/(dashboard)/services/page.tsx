"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar, buttonPrimary } from "@/components/ui";

export default function ServicesPage() {
  const [tab, setTab] = useState("Services");
  const [q, setQ] = useState("");
  const services = useResource<any>("services");
  const categories = useResource<any>("serviceCategories");
  const rows = (services.data?.rows || []).filter((row: any) => !q || `${row.code} ${row.name}`.toLowerCase().includes(q.toLowerCase()));
  const categoryRows = (categories.data?.rows || []).filter((row: any) => !q || String(row.name || "").toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-4">
      <PageHeader title="Services & Pricing" description="Printing services and prices used on customer orders. Historical order prices stay independent of later catalog changes." actions={
        tab === "Services" ? <Link href="/services/create" className={buttonPrimary}>New Service</Link> : <Link href="/services/categories/create" className={buttonPrimary}>New Category</Link>
      } />
      <Tabs tabs={["Services", "Categories"]} value={tab} onChange={setTab} />
      {tab === "Services" ? (
        <>
          <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search services..." /></Toolbar>
          {!services.data?.categories?.length ? <p className="text-sm">No service categories exist yet. <Link className="underline" href="/services/categories/create">Create a service category</Link> before adding services.</p> : null}
          <DataTable loading={services.loading} rows={rows} emptyTitle="No services registered yet." emptyAction={<Link href="/services/create" className={buttonPrimary}>New Service</Link>} columns={[
            { key: "code", header: "Code", render: (row) => <Link className="underline" href={`/services/${row.id}`}>{row.code}</Link> },
            { key: "name", header: "Service" },
            { key: "category", header: "Category", render: (row) => row.category?.name },
            { key: "unit", header: "Unit", render: (row) => row.unit?.shortName },
            { key: "standardPrice", header: "Standard price", align: "right", render: (row) => money(row.standardPrice) },
            { key: "designNormallyRequired", header: "Design", render: (row) => row.designNormallyRequired ? "Required" : "Optional" },
            { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
            { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/services/${row.id}`}>View</Link><Link href={`/services/${row.id}/edit`}>Edit</Link></div> },
          ]} />
        </>
      ) : (
        <>
        <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search categories..." /></Toolbar>
        <DataTable loading={categories.loading} rows={categoryRows} emptyTitle="No service categories yet." emptyAction={<Link href="/services/categories/create" className={buttonPrimary}>New Category</Link>} columns={[
          { key: "name", header: "Category" },
          { key: "services", header: "Services", render: (row) => row.services?.length || 0 },
          { key: "isActive", header: "Status", render: (row) => <Status value={row.isActive ? "Active" : "Inactive"} /> },
          { key: "actions", header: "Actions", render: (row) => <Link href={`/services/categories/${row.id}/edit`}>Edit</Link> },
        ]} />
        </>
      )}
    </div>
  );
}
