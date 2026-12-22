"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

export default function RecordCommunicationPage() {
  return <Suspense fallback={<p>Loading...</p>}><Form /></Suspense>;
}

function Form() {
  const router = useRouter();
  const search = useSearchParams();
  const [orders, setOrders] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    orderId: search.get("orderId") || "",
    leadId: search.get("leadId") || "",
    method: "PHONE",
    outcome: "CUSTOMER_CONTACTED",
    notes: "",
    contactedAt: new Date().toISOString().slice(0, 16),
    nextFollowUp: "",
  });
  useEffect(() => {
    query<any>("orders").then((data) => setOrders(data.rows || [])).catch(() => undefined);
    query<any>("leads").then((data) => setLeads(data.rows || [])).catch(() => undefined);
  }, []);
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try {
        await mutate("communication.record", form);
        router.push(form.orderId ? `/orders/${form.orderId}` : "/follow-ups");
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); }
    }}>
      <PageHeader title="Record customer communication" backHref="/follow-ups" description="This records an internal contact. It does not send SMS or WhatsApp messages." />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Communication">
        <Field label="Order"><select className={inputClass} value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}><option value="">Select order</option>{orders.map((order) => <option key={order.id} value={order.id}>{order.reference}</option>)}</select></Field>
        <Field label="Lead"><select className={inputClass} value={form.leadId} onChange={(e) => setForm({ ...form, leadId: e.target.value })}><option value="">Select lead</option>{leads.map((lead) => <option key={lead.id} value={lead.id}>{lead.reference} · {lead.contactName}</option>)}</select></Field>
        <Field label="Method"><select className={inputClass} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="PHONE">Phone</option><option value="IN_PERSON">In person</option><option value="EMAIL">Email</option><option value="WHATSAPP">WhatsApp note</option></select></Field>
        <Field label="Date and time"><input type="datetime-local" className={inputClass} value={form.contactedAt} onChange={(e) => setForm({ ...form, contactedAt: e.target.value })} /></Field>
        <Field label="Outcome"><select className={inputClass} value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value })}><option value="CUSTOMER_CONTACTED">Customer contacted</option><option value="PICKUP_SCHEDULED">Pickup scheduled</option><option value="DELIVERY_ARRANGED">Delivery arranged</option><option value="NO_ANSWER">No answer</option><option value="CALL_BACK">Call back</option></select></Field>
        <Field label="Next follow-up"><input type="date" className={inputClass} value={form.nextFollowUp} onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })} /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/follow-ups")}>Cancel</button><button className={buttonPrimary}>Save communication</button></FormActions>
    </form>
  );
}
