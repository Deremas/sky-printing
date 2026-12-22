"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate, qty, query } from "@/lib/client/api";
import { Attachments } from "@/components/attachments";
import { Card, DataTable, DetailGrid, LoadingState, PageHeader, Status, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { label } from "@/lib/sky/labels";

export default function DesignJobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useResource<any>("designJob", { id });
  const [users, setUsers] = useState<any[]>([]);
  const [designerId, setDesignerId] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => { query<any>("lookups").then((lookups) => setUsers(lookups.users || [])); }, []);
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { job } = data;
  async function run(action: string, payload: Record<string, unknown>) {
    try { await mutate(action, payload); await reload(); setMessage(""); } catch (err) { setMessage(err instanceof Error ? err.message : "Action failed."); }
  }
  const pending = ["PENDING_ASSIGNMENT", "ASSIGNED"].includes(job.status);
  return (
    <div className="space-y-4">
      <PageHeader title={job.reference} description={`Customer order ${job.order.reference}`} backHref="/design" actions={<Link href={`/orders/${job.orderId}`} className={buttonSecondary}>Open order</Link>} />
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <DetailGrid items={[
        { label: "Customer", value: job.order.customer.name },
        { label: "Status", value: <Status value={pending ? "PENDING" : job.status} /> },
        { label: "Designer", value: data.designer ? data.designer.firstName : "Unassigned" },
        { label: "Approval policy", value: label(job.order.approvalPolicy) },
        { label: "Due", value: job.expectedDate ? String(job.expectedDate).slice(0, 10) : "—" },
      ]} />
      <Card className="space-y-2 text-sm">
        <p className="font-medium">Customer requirements</p>
        <p>{job.order.instructions || "No additional specifications recorded."}</p>
        <DataTable rows={job.order.lines || []} emptyTitle="No service lines." columns={[
          { key: "service", header: "Service", render: (row) => row.service.name },
          { key: "description", header: "Specifications" },
          { key: "quantity", header: "Qty", align: "right", render: (row) => qty(row.quantity) },
        ]} />
      </Card>
      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {job.status !== "APPROVED" ? (
            <>
              <select className={inputClass} value={designerId} onChange={(e) => setDesignerId(e.target.value)}><option value="">Select designer</option>{users.map((user) => <option key={user.id} value={user.id}>{user.firstName}</option>)}</select>
              <button className={buttonSecondary} onClick={() => run("design.assign", { jobId: job.id, designerId })}>Assign designer</button>
            </>
          ) : null}
          {["ASSIGNED", "REVISION_REQUIRED", "PENDING_ASSIGNMENT"].includes(job.status) ? <button className={buttonSecondary} onClick={() => run("design.start", { jobId: job.id })}>Start design</button> : null}
          {["IN_PROGRESS", "REVISION_REQUIRED"].includes(job.status) ? <Link href={`/design/${job.id}/versions/create`} className={buttonPrimary}>Upload completed design</Link> : null}
        </div>
      </Card>
      <DataTable rows={job.versions} emptyTitle="No design versions uploaded yet." columns={[
        { key: "versionNo", header: "Version" },
        { key: "notes", header: "Notes" },
        { key: "approvals", header: "Approvals", render: (row) => row.approvals?.map((item: any) => `${label(item.approvalType)}: ${label(item.decision)}`).join(", ") || "—" },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/design/approvals/${row.id}`}>Review</Link> },
      ]} />
      <Attachments entityType="DesignJob" entityId={job.id} files={data.attachments} onUploaded={reload} />
    </div>
  );
}
