"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { UNIT_CLASSES, label } from "@/lib/sky/labels";
export default function CreateUnitPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", shortName: "", description: "", classification: "COUNT" });
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("unit.save", form); router.push("/stock/units"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title="New unit" backHref="/stock/units" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Unit">
        <Field label="Name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Symbol" required><input className={inputClass} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} required /></Field>
        <Field label="Classification"><select className={inputClass} value={form.classification} onChange={(e) => setForm({ ...form, classification: e.target.value })}>{UNIT_CLASSES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/units")}>Cancel</button><button className={buttonPrimary}>Save Unit</button></FormActions>
    </form>
  );
}
