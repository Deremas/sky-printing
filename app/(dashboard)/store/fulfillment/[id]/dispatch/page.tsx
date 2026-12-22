"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function DispatchPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState({ recipientName: "", recipientPhone: "", address: "", notes: "" });
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("fulfillment.dispatch", { orderId: id, ...form }); router.push("/store/fulfillment"); } catch (err) { setError(err instanceof Error ? err.message : "Dispatch rejected."); } }}>
      <PageHeader title="Prepare delivery" backHref="/store/fulfillment" description="Dispatch does not complete the order. Full payment is required." />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Delivery">
        <Field label="Recipient" required><input className={inputClass} value={form.recipientName} onChange={(e) => setForm({ ...form, recipientName: e.target.value })} required /></Field>
        <Field label="Phone" required><input className={inputClass} value={form.recipientPhone} onChange={(e) => setForm({ ...form, recipientPhone: e.target.value })} required /></Field>
        <Field label="Address" required><input className={inputClass} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} required /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/store/fulfillment")}>Cancel</button><button className={buttonPrimary}>Confirm dispatch</button></FormActions>
    </form>
  );
}
