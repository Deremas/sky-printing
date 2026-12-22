"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate } from "@/lib/client/api";
import { Attachments } from "@/components/attachments";
import { Card, DetailGrid, Field, LoadingState, PageHeader, Status, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { label } from "@/lib/sky/labels";

export default function DesignApprovalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading, error, reload } = useResource<any>("designApproval", { id });
  const [comments, setComments] = useState("");
  const [customerContactName, setCustomerContactName] = useState("");
  const [contactMethod, setContactMethod] = useState("PHONE");
  const [approvalMethod, setApprovalMethod] = useState<"INTERNAL" | "CUSTOMER">("INTERNAL");
  const [message, setMessage] = useState("");
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { version } = data;
  async function decide(decision: "APPROVED" | "REJECTED" | "REVISION") {
    try {
      await mutate("design.decide", { jobId: version.jobId, versionId: version.id, approvalType: approvalMethod, decision, comments, customerContactName, contactMethod });
      await reload();
      router.push("/design/approvals");
    } catch (err) { setMessage(err instanceof Error ? err.message : "Unable to record decision."); }
  }
  return (
    <div className="space-y-4">
      <PageHeader title="Review design" description={`${version.job.order.reference} · Design version ${version.versionNo}`} backHref="/design/approvals" />
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <DetailGrid items={[
        { label: "Order", value: version.job.order.reference },
        { label: "Customer", value: version.job.order.customer.name },
        { label: "Job", value: version.job.reference },
        { label: "Version", value: `Version ${version.versionNo}` },
        { label: "Status", value: <Status value={version.job.status} /> },
        { label: "Approval policy", value: label(version.job.order.approvalPolicy) },
        { label: "Notes", value: version.notes || "—" },
      ]} />
      <Attachments entityType="DesignVersion" entityId={version.id} files={data.attachments} onUploaded={reload} />
      <Card className="space-y-3">
        <Field label="Approval method">
          <select className={inputClass} value={approvalMethod} onChange={(e) => setApprovalMethod(e.target.value as "INTERNAL" | "CUSTOMER")}>
            <option value="INTERNAL">Internal approval</option>
            <option value="CUSTOMER">Record customer approval</option>
          </select>
        </Field>
        <Field label="Approval comments"><textarea className={inputClass} value={comments} onChange={(e) => setComments(e.target.value)} /></Field>
        {approvalMethod === "CUSTOMER" ? (
          <>
            <Field label="Customer contact name"><input className={inputClass} value={customerContactName} onChange={(e) => setCustomerContactName(e.target.value)} /></Field>
            <Field label="Contact method"><select className={inputClass} value={contactMethod} onChange={(e) => setContactMethod(e.target.value)}><option value="PHONE">Phone</option><option value="IN_PERSON">In person</option><option value="EMAIL">Email</option></select></Field>
          </>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <button className={buttonPrimary} onClick={() => decide("APPROVED")}>{approvalMethod === "CUSTOMER" ? "Record customer approval" : "Approve design"}</button>
          <button className={buttonSecondary} onClick={() => decide("REVISION")}>Request revision</button>
          <button className={buttonSecondary} onClick={() => decide("REJECTED")}>Reject</button>
        </div>
      </Card>
    </div>
  );
}
