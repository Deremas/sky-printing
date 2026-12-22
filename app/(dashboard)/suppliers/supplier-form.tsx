"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export function SupplierForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const [form, setForm] = useState({ id: initial?.id, name: initial?.name || "", contactPerson: initial?.contactPerson || "", phone: initial?.phone || "", email: initial?.email || "", address: initial?.address || "", note: initial?.note || "", isActive: initial?.isActive ?? true });
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { const supplier = await mutate<any>("supplier.save", form); router.push(`/suppliers/${supplier.id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title={initial ? "Edit supplier" : "New Supplier"} backHref="/suppliers" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Supplier information">
        <Field label="Supplier name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Contact person"><input className={inputClass} value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></Field>
        <Field label="Phone"><input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Email"><input className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Address"><input className={inputClass} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/suppliers")}>Cancel</button><button className={buttonPrimary}>Save Supplier</button></FormActions>
    </form>
  );
}
