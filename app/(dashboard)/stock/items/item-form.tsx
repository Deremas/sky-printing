"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, QtyInput, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export function ItemForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const [lookups, setLookups] = useState<any>({ categories: [], units: [] });
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    id: initial?.id, code: initial?.code || "", name: initial?.name || "", categoryId: initial?.categoryId || "", description: initial?.description || "",
    baseUnitId: initial?.baseUnitId || "", purchaseUnitId: initial?.purchaseUnitId || "", usageUnitId: initial?.usageUnitId || "",
    minStock: initial?.minStock || "0", standardCost: initial?.standardCost || "0", isActive: initial?.isActive ?? true,
  });
  useEffect(() => { query<any>("items").then(setLookups); }, []);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { const item = await mutate<any>("item.save", form); router.push(`/stock/items/${item.id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title={initial ? "Edit item" : "New Item"} backHref="/stock/items" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!lookups.categories?.length ? <p className="text-sm">Create a <Link className="underline" href="/stock/categories/create">material category</Link> first.</p> : null}
      {!lookups.units?.length ? <p className="text-sm">Create a <Link className="underline" href="/stock/units/create">unit</Link> first.</p> : null}
      <FormSection title="Basic information">
        <Field label="Item code" required><input className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required /></Field>
        <Field label="Item name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Category" required><select className={inputClass} value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}><option value="">Select</option>{(lookups.categories || []).map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Description"><textarea className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </FormSection>
      <FormSection title="Units">
        <Field label="Base unit" required><select className={inputClass} value={form.baseUnitId} onChange={(e) => setForm({ ...form, baseUnitId: e.target.value, purchaseUnitId: form.purchaseUnitId || e.target.value, usageUnitId: form.usageUnitId || e.target.value })}><option value="">Select</option>{(lookups.units || []).map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Purchase unit"><select className={inputClass} value={form.purchaseUnitId} onChange={(e) => setForm({ ...form, purchaseUnitId: e.target.value })}>{(lookups.units || []).map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
        <Field label="Usage unit"><select className={inputClass} value={form.usageUnitId} onChange={(e) => setForm({ ...form, usageUnitId: e.target.value })}>{(lookups.units || []).map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      </FormSection>
      <FormSection title="Inventory information">
        <Field label="Minimum stock"><QtyInput value={String(form.minStock)} onChange={(minStock) => setForm({ ...form, minStock })} /></Field>
        <Field label="Standard cost"><input className={`${inputClass} text-right tabular-nums`} inputMode="decimal" value={form.standardCost} onChange={(e) => setForm({ ...form, standardCost: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/items")}>Cancel</button><button className={buttonPrimary}>Save Item</button></FormActions>
    </form>
  );
}
