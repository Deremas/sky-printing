"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function EditCategoryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState({ id, name: "", code: "", description: "", isActive: true });
  useEffect(() => { query<any>("categories").then((data) => { const row = data.rows.find((item: any) => item.id === id); if (row) setForm({ id, name: row.name, code: row.code || "", description: row.description || "", isActive: row.isActive }); }); }, [id]);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); await mutate("category.save", form); router.push("/stock/categories"); }}>
      <PageHeader title="Edit category" backHref="/stock/categories" />
      <FormSection title="Category">
        <Field label="Name"><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Code"><input className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/categories")}>Cancel</button><button className={buttonPrimary}>Save</button></FormActions>
    </form>
  );
}
