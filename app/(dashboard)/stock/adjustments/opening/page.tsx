"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, ItemSelect, PageHeader, QtyInput, UnitValue, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function OpeningStockPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ itemId: "", quantity: "", unitId: "", unitCost: "0", note: "Opening stock" });
  useEffect(() => { query<any>("items").then((data) => setItems(data.rows || [])); }, []);
  const item = items.find((entry) => entry.id === form.itemId);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("openingStock", form); router.push("/stock/adjustments"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to post opening stock."); } }}>
      <PageHeader title="Record Opening Stock" backHref="/stock/adjustments" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Opening stock">
        <Field label="Item" required>
          <ItemSelect value={form.itemId} items={items} onChange={(itemId) => setForm({ ...form, itemId, unitId: items.find((entry) => entry.id === itemId)?.baseUnitId || "" })} />
        </Field>
        <Field label="Unit"><UnitValue value={item?.baseUnit?.shortName} /></Field>
        <Field label="Quantity" required><QtyInput value={form.quantity} onChange={(quantity) => setForm({ ...form, quantity })} required /></Field>
        <Field label="Unit cost"><input className={`${inputClass} text-right tabular-nums`} inputMode="decimal" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/adjustments")}>Cancel</button><button className={buttonPrimary}>Post opening stock</button></FormActions>
    </form>
  );
}
