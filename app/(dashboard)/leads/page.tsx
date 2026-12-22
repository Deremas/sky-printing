"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date } from "@/lib/client/api";
import { DataTable, PageHeader, Pagination, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField } from "@/components/filters";
import { LEAD_SOURCES, LEAD_STATUSES, label } from "@/lib/sky/labels";

export default function LeadsPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);
  const params = useMemo(() => ({ q, status, source, page: String(page) }), [q, status, source, page]);
  const { data, loading, error } = useResource<any>("leads", params);
  return (
    <div>
      <PageHeader title="Leads" description="Manually registered inquiries, including website requests entered by staff." actions={<Link href="/leads/create" className={buttonPrimary}>New Lead</Link>} />
      <Toolbar>
        <SearchInput value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Search leads..." />
        <FilterField label="Status"><select className={filterControlClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{LEAD_STATUSES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></FilterField>
        <FilterField label="Source"><select className={filterControlClass} value={source} onChange={(e) => setSource(e.target.value)}><option value="">All sources</option>{LEAD_SOURCES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setStatus(""); setSource(""); }}>Reset</button>
      </Toolbar>
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <DataTable loading={loading} rows={data?.rows || []} emptyTitle="No leads registered yet." emptyAction={<Link href="/leads/create" className={buttonPrimary}>New Lead</Link>} columns={[
        { key: "reference", header: "Reference", render: (row) => <Link className="underline" href={`/leads/${row.id}`}>{row.reference}</Link> },
        { key: "contactName", header: "Contact" },
        { key: "businessName", header: "Business", render: (row) => row.businessName || "—" },
        { key: "phone", header: "Phone", render: (row) => row.phone || "—" },
        { key: "source", header: "Source", render: (row) => label(row.source) },
        { key: "requestedService", header: "Service", render: (row) => row.requestedService || "—" },
        { key: "assignee", header: "Assigned", render: (row) => row.assignee ? `${row.assignee.firstName}` : "—" },
        { key: "followUpDate", header: "Follow-up", render: (row) => date(row.followUpDate) },
        { key: "status", header: "Status", render: (row) => <Status value={row.status} /> },
        { key: "createdAt", header: "Created", render: (row) => date(row.createdAt) },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/leads/${row.id}`}>View</Link>{row.status !== "CONVERTED" ? <Link href={`/leads/${row.id}/edit`}>Edit</Link> : null}</div> },
      ]} />
      <Pagination page={page} pageSize={data?.pageSize || 20} total={data?.total || 0} onPage={setPage} />
    </div>
  );
}
