"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { APPROVAL_POLICIES, label } from "@/lib/sky/labels";

export function ServiceForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const [lookups, setLookups] = useState<any>({ categories: [], units: [] });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    id: initial?.id,
    code: initial?.code || "",
    name: initial?.name || "",
    categoryId: initial?.categoryId || "",
    description: initial?.description || "",
    unitId: initial?.unitId || "",
    standardPrice: initial?.standardPrice || "0",
    designNormallyRequired: initial?.designNormallyRequired ?? true,
    defaultApprovalPolicy: initial?.defaultApprovalPolicy || "CUSTOMER",
    isActive: initial?.isActive ?? true,
  });
  useEffect(() => {
    query<any>("services").then((data) => setLookups({ categories: data.categories || [], units: data.units || [] })).catch((err) => setError(err.message));
  }, []);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const service = await mutate<{ id: string }>("service.save", form);
      router.push(`/services/${service.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save service.");
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-4">
      <PageHeader title={initial ? "Edit service" : "New Service"} backHref="/services" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!lookups.categories.length ? <p className="text-sm">Create a <Link className="underline" href="/services/categories/create">service category</Link> first.</p> : null}
      {!lookups.units.length ? <p className="text-sm">Create a <Link className="underline" href="/stock/units/create">unit of measurement</Link> first.</p> : null}
      <FormSection title="Service information">
        <Field label="Service code" required><input className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
        <Field label="Service name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Category" required><select className={inputClass} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required><option value="">Select category</option>{lookups.categories.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Pricing unit" required><select className={inputClass} value={form.unitId} onChange={(e) => setForm({ ...form, unitId: e.target.value })} required><option value="">Select unit</option>{lookups.units.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Standard price" required><input className={inputClass} value={form.standardPrice} onChange={(e) => setForm({ ...form, standardPrice: e.target.value })} /></Field>
        <Field label="Design requirement"><select className={inputClass} value={String(form.designNormallyRequired)} onChange={(e) => setForm({ ...form, designNormallyRequired: e.target.value === "true" })}><option value="true">Normally required</option><option value="false">Not normally required</option></select></Field>
        <Field label="Default approval policy"><select className={inputClass} value={form.defaultApprovalPolicy} onChange={(e) => setForm({ ...form, defaultApprovalPolicy: e.target.value })}>{APPROVAL_POLICIES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></Field>
        <Field label="Description"><textarea className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </FormSection>
      <FormActions>
        <button type="button" className={buttonSecondary} onClick={() => router.push("/services")}>Cancel</button>
        <button className={buttonPrimary} disabled={saving}>{saving ? "Saving..." : "Save Service"}</button>
      </FormActions>
    </form>
  );
}
