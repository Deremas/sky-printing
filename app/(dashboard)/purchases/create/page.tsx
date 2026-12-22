"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { money, mutate, query } from "@/lib/client/api";
import { preferredPurchaseUnit } from "@/lib/client/format";
import { Field, FormActions, FormSection, ItemSelect, LineAction, PageHeader, QtyInput, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

const emptyLine = { itemId: "", quantity: "1", unitId: "", unitCost: "0" };

export default function CreatePurchasePage() {
  const router = useRouter();
  const [lookups, setLookups] = useState<any>({ suppliers: [], items: [], units: [] });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ supplierId: "", purchaseDate: new Date().toISOString().slice(0, 10), supplierInvoice: "", notes: "", receiveNow: false, lines: [{ ...emptyLine }] });
  useEffect(() => { query<any>("purchases").then(setLookups); }, []);
  const total = useMemo(() => form.lines.reduce((sum, line) => sum + Number(line.quantity) * Number(line.unitCost), 0), [form.lines]);
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      setSaving(true);
      try { const purchase = await mutate<{ id: string }>("purchase.create", form); router.push(`/purchases/${purchase.id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save purchase."); setSaving(false); }
    }}>
      <PageHeader title="New Purchase" backHref="/purchases" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!(lookups.suppliers || []).length ? <p className="text-sm">Create a <a className="underline" href="/suppliers/create">supplier</a> before recording a purchase.</p> : null}
      {!(lookups.items || []).length ? <p className="text-sm">Create a <a className="underline" href="/stock/items/create">stock item</a> before adding purchase lines.</p> : null}
      <FormSection title="Purchase information">
        <Field label="Supplier" required><select className={inputClass} value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: e.target.value })} required><option value="">Select supplier</option>{(lookups.suppliers || []).map((supplier: any) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field>
        <Field label="Purchase date"><input type="date" className={inputClass} value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></Field>
        <Field label="Supplier invoice"><input className={inputClass} value={form.supplierInvoice} onChange={(e) => setForm({ ...form, supplierInvoice: e.target.value })} /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </FormSection>
      <FormSection title="Purchase items">
        <div className="md:col-span-2 space-y-2">
          <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_7rem_7.5rem_7.5rem_8.5rem_2.5rem] gap-3 text-xs text-muted">
            <span>Item</span>
            <span>Unit</span>
            <span className="text-right">Quantity</span>
            <span className="text-right">Unit cost</span>
            <span className="text-right">Line total</span>
            <span className="sr-only">Action</span>
          </div>
          {form.lines.map((line, index) => (
            <div key={index} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_7rem_7.5rem_7.5rem_8.5rem_2.5rem] md:items-center">
              <ItemSelect
                value={line.itemId}
                items={lookups.items || []}
                onChange={(itemId) => {
                  const item = (lookups.items || []).find((entry: any) => entry.id === itemId);
                  const lines = [...form.lines];
                  lines[index] = { ...line, itemId, unitId: preferredPurchaseUnit(item).unitId };
                  setForm({ ...form, lines });
                }}
              />
              <select className={inputClass} value={line.unitId} onChange={(e) => { const lines = [...form.lines]; lines[index] = { ...line, unitId: e.target.value }; setForm({ ...form, lines }); }}>
                <option value="">Unit</option>
                {(lookups.units || []).map((unit: any) => <option key={unit.id} value={unit.id}>{unit.shortName || unit.name}</option>)}
              </select>
              <QtyInput value={line.quantity} onChange={(quantity) => { const lines = [...form.lines]; lines[index] = { ...line, quantity }; setForm({ ...form, lines }); }} />
              <input className={`${inputClass} text-right tabular-nums`} inputMode="decimal" placeholder="Unit cost" value={line.unitCost} onChange={(e) => { const lines = [...form.lines]; lines[index] = { ...line, unitCost: e.target.value }; setForm({ ...form, lines }); }} />
              <span className="flex min-h-10 items-center justify-end text-sm tabular-nums">{money(Number(line.quantity) * Number(line.unitCost))}</span>
              <div className="flex justify-end md:block">
                <LineAction
                  first={index === 0}
                  onClear={() => { const lines = [...form.lines]; lines[0] = { ...emptyLine }; setForm({ ...form, lines }); }}
                  onRemove={() => setForm({ ...form, lines: form.lines.filter((_, lineIndex) => lineIndex !== index) })}
                />
              </div>
            </div>
          ))}
          <div className="flex justify-end">
            <button type="button" className={buttonSecondary} onClick={() => setForm({ ...form, lines: [...form.lines, { ...emptyLine }] })}>Add line</button>
          </div>
        </div>
      </FormSection>
      <FormSection title="Purchase summary">
        <p className="text-sm">Total {money(total)}</p>
        <Field label="Receipt option"><select className={inputClass} value={String(form.receiveNow)} onChange={(e) => setForm({ ...form, receiveNow: e.target.value === "true" })}><option value="false">Purchase pending receipt</option><option value="true">Purchase and receive now</option></select></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/purchases")}>Cancel</button><button className={buttonPrimary} disabled={saving}>{saving ? "Saving..." : "Save Purchase"}</button></FormActions>
    </form>
  );
}
