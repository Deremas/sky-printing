"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export function ShelfForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const [form, setForm] = useState({ id: initial?.id, code: initial?.code || "", name: initial?.name || "", description: initial?.description || "", isActive: initial?.isActive ?? true });
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { const shelf = await mutate<any>("shelf.save", form); router.push(`/store/shelves/${shelf.id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title={initial ? "Edit shelf" : "New Shelf"} backHref="/store/shelves" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Shelf">
        <Field label="Shelf code" required><input className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
        <Field label="Shelf name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Physical position"><input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/store/shelves")}>Cancel</button><button className={buttonPrimary}>Save Shelf</button></FormActions>
    </form>
  );
}
