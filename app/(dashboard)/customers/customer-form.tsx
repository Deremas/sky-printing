"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { CUSTOMER_TYPES, label } from "@/lib/sky/labels";

export function CustomerForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const search = useSearchParams();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    id: initial?.id,
    type: initial?.type || search.get("type") || (search.get("businessName") ? "BUSINESS" : "INDIVIDUAL"),
    name: initial?.name || search.get("name") || "",
    businessName: initial?.businessName || search.get("businessName") || "",
    phone: initial?.phone || search.get("phone") || "",
    email: initial?.email || search.get("email") || "",
    address: initial?.address || "",
    contactPerson: initial?.contactPerson || search.get("name") || "",
    notes: initial?.notes || "",
    isActive: initial?.isActive ?? true,
  });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const customer = await mutate<{ id: string }>("customer.save", form);
      const returnTo = search.get("returnTo");
      if (returnTo) {
        const url = new URL(returnTo, window.location.origin);
        url.searchParams.set("customerId", customer.id);
        router.push(`${url.pathname}${url.search}`);
        return;
      }
      router.push(`/customers/${customer.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save customer.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <PageHeader title={initial ? "Edit customer" : "Create Customer"} backHref="/customers" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Customer information">
        <Field label="Customer type" required>
          <select className={inputClass} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {CUSTOMER_TYPES.map((type) => <option key={type} value={type}>{label(type)}</option>)}
          </select>
        </Field>
        <Field label="Customer name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        {form.type === "BUSINESS" ? <Field label="Business name" required><input className={inputClass} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required /></Field> : null}
        {form.type === "BUSINESS" ? <Field label="Contact person"><input className={inputClass} value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} /></Field> : null}
        <Field label="Phone number"><input className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Email"><input className={inputClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label="Address"><input className={inputClass} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
        {initial ? (
          <Field label="Status">
            <select className={inputClass} value={String(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.value === "true" })}>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </Field>
        ) : null}
      </FormSection>
      <FormActions>
        <button type="button" className={buttonSecondary} onClick={() => router.push(search.get("returnTo") || "/customers")}>Cancel</button>
        <button className={buttonPrimary} disabled={saving}>{saving ? "Saving..." : "Save Customer"}</button>
      </FormActions>
    </form>
  );
}
