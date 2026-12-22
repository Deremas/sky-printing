"use client";

import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { DataTable, PageHeader, SearchInput, Status, Tabs, Toolbar } from "@/components/ui";
import { matchesQuery } from "@/components/filters";

export default function DesignApprovalsPage() {
  const [tab, setTab] = useState("Pending Approval");
  const [q, setQ] = useState("");
  const status = tab === "Pending Approval" ? "AWAITING_APPROVAL" : tab === "Revision Requested" ? "REVISION_REQUIRED" : tab === "Approved" ? "APPROVED" : "";
  const { data, loading } = useResource<any>("design", status ? { status } : {});
  const rows = (data?.rows || []).flatMap((job: any) => (job.versions || []).slice(-1).map((version: any) => ({ ...version, job, id: version.id }))).filter((row: any) => matchesQuery(q, row.job?.reference, row.job?.order?.reference, row.job?.order?.customer?.name));
  return (
    <div className="space-y-4">
      <PageHeader title="Design Approvals" description="Approve the exact submitted design version. A later version is never approved automatically." />
      <Tabs tabs={["Pending Approval", "Revision Requested", "Approved", "Rejected"]} value={tab} onChange={setTab} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search job, order, or customer..." /></Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No designs awaiting approval." emptyDescription="Submitted design versions appear here for review." columns={[
        { key: "job", header: "Job", render: (row) => <Link className="underline" href={`/design/${row.job.id}`}>{row.job.reference}</Link> },
        { key: "order", header: "Order", render: (row) => row.job.order.reference },
        { key: "customer", header: "Customer", render: (row) => row.job.order.customer.name },
        { key: "versionNo", header: "Version" },
        { key: "status", header: "Status", render: (row) => <Status value={row.job.status} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/design/approvals/${row.id}`}>Review</Link> },
      ]} />
    </div>
  );
}
