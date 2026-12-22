"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function EditUnitPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState({ id, name: "", shortName: "", classification: "COUNT", isActive: true });
  useEffect(() => { query<any>("units").then((data) => { const row = data.rows.find((item: any) => item.id === id); if (row) setForm({ id, name: row.name, shortName: row.shortName, classification: row.classification || "COUNT", isActive: row.isActive !== false }); }); }, [id]);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); await mutate("unit.save", form); router.push("/stock/units"); }}>
      <PageHeader title="Edit unit" backHref="/stock/units" />
      <FormSection title="Unit">
        <Field label="Name"><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Symbol"><input className={inputClass} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/units")}>Cancel</button><button className={buttonPrimary}>Save</button></FormActions>
    </form>
  );
}
