"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, mutate } from "@/lib/client/api";
import { Attachments } from "@/components/attachments";
import { Card, DataTable, DetailGrid, Field, LoadingState, PageHeader, Status, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { label } from "@/lib/sky/labels";

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useResource<any>("lead", { id });
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { lead } = data;
  async function updateStatus(status: string, notes?: string) {
    try {
      await mutate("lead.save", { ...lead, status, notes: notes ?? lead.notes, followUpDate: lead.followUpDate ? String(lead.followUpDate).slice(0, 10) : "" });
      await reload();
      setMessage("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Unable to update lead.");
    }
  }
  return (
    <div className="space-y-4">
      <PageHeader title={lead.reference} description={lead.contactName} backHref="/leads" actions={
        <>
          {lead.status !== "CONVERTED" ? <Link href={`/leads/${lead.id}/edit`} className={buttonSecondary}>Edit</Link> : null}
          {lead.status !== "CONVERTED" && lead.status !== "LOST" ? <Link href={`/orders/create?leadId=${lead.id}`} className={buttonPrimary}>Convert to Order</Link> : null}
        </>
      } />
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <DetailGrid items={[
        { label: "Phone", value: lead.phone || "—" },
        { label: "Email", value: lead.email || "—" },
        { label: "Business", value: lead.businessName || "—" },
        { label: "Source", value: label(lead.source) },
        { label: "Requested service", value: lead.requestedService || "—" },
        { label: "Assigned", value: data.assignee ? data.assignee.firstName : "—" },
        { label: "Follow-up", value: date(lead.followUpDate) },
        { label: "Status", value: <Status value={lead.status} /> },
      ]} />
      <Card><p className="text-sm">{lead.details || "No inquiry details recorded."}</p></Card>
      {lead.status !== "CONVERTED" && lead.status !== "LOST" ? (
        <Card className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {lead.status === "NEW" ? <button className={buttonSecondary} onClick={() => updateStatus("CONTACTED")}>Mark contacted</button> : null}
            {["NEW", "CONTACTED"].includes(lead.status) ? <button className={buttonSecondary} onClick={() => updateStatus("QUALIFIED")}>Mark in discussion</button> : null}
          </div>
          <Field label="Close as unsuccessful"><input className={inputClass} placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
          <button className={buttonSecondary} onClick={() => updateStatus("LOST", reason)}>Close inquiry</button>
        </Card>
      ) : null}
      {lead.status === "LOST" ? <Card><p className="text-sm">Closed: {lead.notes || "No reason recorded."}</p></Card> : null}
      {lead.order ? <Card><Link className="underline" href={`/orders/${lead.order.id}`}>Converted order {lead.order.reference}</Link></Card> : null}
      <DataTable rows={lead.communications} emptyTitle="No communication history yet." columns={[
        { key: "contactedAt", header: "Date", render: (row) => date(row.contactedAt) },
        { key: "method", header: "Method", render: (row) => label(row.method) },
        { key: "outcome", header: "Outcome", render: (row) => label(row.outcome) },
        { key: "notes", header: "Notes" },
      ]} />
      <Attachments entityType="Lead" entityId={lead.id} files={data.attachments} onUploaded={reload} />
      {lead.status !== "CONVERTED" ? <Link href={`/follow-ups/create?leadId=${lead.id}`} className={buttonSecondary}>Record communication</Link> : null}
    </div>
  );
}
