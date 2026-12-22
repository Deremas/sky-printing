"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function CreateCategoryPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", code: "", description: "" });
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("category.save", form); router.push("/stock/categories"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title="New material category" backHref="/stock/categories" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Category">
        <Field label="Name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Code"><input className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
        <Field label="Description"><input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/categories")}>Cancel</button><button className={buttonPrimary}>Save Category</button></FormActions>
    </form>
  );
}
