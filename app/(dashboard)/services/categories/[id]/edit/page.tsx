"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function EditServiceCategoryPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [form, setForm] = useState({ id, name: "", description: "", isActive: true });
  const [error, setError] = useState("");
  useEffect(() => { query<any>("serviceCategories").then((data) => { const row = data.rows.find((item: any) => item.id === id); if (row) setForm({ id, name: row.name, description: row.description || "", isActive: row.isActive }); }); }, [id]);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("serviceCategory.save", form); router.push("/services"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title="Edit service category" backHref="/services" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Category">
        <Field label="Name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Description"><input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
        <Field label="Status"><select className={inputClass} value={String(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.value === "true" })}><option value="true">Active</option><option value="false">Inactive</option></select></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/services")}>Cancel</button><button className={buttonPrimary}>Save Category</button></FormActions>
    </form>
  );
}
