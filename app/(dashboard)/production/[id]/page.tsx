"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate, qty, query } from "@/lib/client/api";
import { Card, DataTable, DetailGrid, LoadingState, PageHeader, Status, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

export default function ProductionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useResource<any>("productionJob", { id });
  const [users, setUsers] = useState<any[]>([]);
  const [assignedToId, setAssignedToId] = useState("");
  const [qcNotes, setQcNotes] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { query<any>("lookups").then((lookups) => setUsers(lookups.users || [])); }, []);
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { job } = data;
  const approved = job.order.designJobs?.flatMap((design: any) => design.versions || []).find((version: any) => version.id === job.approvedVersionId);
  async function run(action: string, payload: Record<string, unknown>) {
    try { await mutate(action, payload); await reload(); setMessage(""); } catch (err) { setMessage(err instanceof Error ? err.message : "Action failed."); }
  }
  return (
    <div className="space-y-4">
      <PageHeader title={job.reference} description={`Customer order ${job.order.reference}`} backHref="/production" actions={<Link href={`/orders/${job.orderId}`} className={buttonSecondary}>Open order</Link>} />
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <DetailGrid items={[
        { label: "Customer", value: job.order.customer.name },
        { label: "Status", value: <Status value={job.status} /> },
        { label: "Assigned", value: data.assignee?.firstName || "—" },
        { label: "Approved design", value: approved ? `Version ${approved.versionNo}` : job.order.designRequired ? "Pending approval" : "Not required" },
      ]} />
      <Card className="space-y-2 text-sm">
        <p className="font-medium">Order specifications</p>
        <p>{job.order.instructions || "No additional specifications recorded."}</p>
        <DataTable rows={job.order.lines || []} emptyTitle="No service lines." columns={[
          { key: "service", header: "Service", render: (row) => row.service.name },
          { key: "description", header: "Specifications" },
          { key: "quantity", header: "Ordered", align: "right", render: (row) => qty(row.quantity) },
        ]} />
      </Card>
      <Card className="space-y-3">
        {["PENDING_REVIEW", "SCHEDULED", "ON_HOLD"].includes(job.status) ? (
          <div className="flex flex-wrap gap-2">
            <select className={inputClass} value={assignedToId} onChange={(e) => setAssignedToId(e.target.value)}><option value="">Assign employee</option>{users.map((user) => <option key={user.id} value={user.id}>{user.firstName}</option>)}</select>
            <button className={buttonSecondary} onClick={() => run("production.schedule", { jobId: job.id, assignedToId })}>Assign production</button>
          </div>
        ) : null}
        {["SCHEDULED", "PENDING_REVIEW"].includes(job.status) ? <button className={buttonSecondary} onClick={() => run("production.start", { jobId: job.id })}>Start production</button> : null}
        {["IN_PRODUCTION", "SCHEDULED", "QUALITY_CHECK", "ON_HOLD"].includes(job.status) ? <Link href={`/production/materials/issue?jobId=${job.id}`} className={buttonSecondary}>Issue materials</Link> : null}
        {["IN_PRODUCTION", "QUALITY_CHECK"].includes(job.status) ? (
          <>
            <input className={inputClass} placeholder="Quality check notes" value={qcNotes} onChange={(e) => setQcNotes(e.target.value)} />
            <button className={buttonPrimary} onClick={() => run("production.complete", { jobId: job.id, qcNotes })}>Complete production</button>
          </>
        ) : null}
        {job.status === "COMPLETED" ? <button className={buttonPrimary} onClick={() => run("production.sendToStore", { orderId: job.orderId })}>Send complete order to Store</button> : null}
      </Card>
      <DataTable rows={job.issues} emptyTitle="No materials issued to this job." columns={[
        { key: "reference", header: "Issue", render: (row) => <Link className="underline" href={`/production/materials/${row.id}`}>{row.reference}</Link> },
        { key: "issuedBase", header: "Issued", align: "right", render: (row) => qty(row.issuedBase) },
        { key: "consumedBase", header: "Consumed", align: "right", render: (row) => qty(row.consumedBase) },
        { key: "wastedBase", header: "Wasted", align: "right", render: (row) => qty(row.wastedBase) },
        { key: "returnedBase", header: "Returned", align: "right", render: (row) => qty(row.returnedBase) },
        { key: "unit", header: "Unit", render: (row) => data.items.find((item: any) => item.id === row.itemId)?.baseUnit?.shortName || row.unitName || "—" },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/production/materials/${row.id}/reconcile`}>Record usage</Link> },
      ]} />
    </div>
  );
}
