"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, ItemSelect, PageHeader, QtyInput, QtyValue, UnitValue, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { LineItemGrid, LineItemScrollArea, LineItemSection, adjustmentLineGrid, adjustmentLineMinWidth, revealInvalidField } from "@/components/line-items";

export default function CreateAdjustmentPage() {
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ itemId: "", quantity: "", unitId: "", direction: "INCREASE", reason: "" });
  useEffect(() => { query<any>("items").then((data) => setItems(data.rows || [])); }, []);
  const item = items.find((entry) => entry.id === form.itemId);
  return (
    <form className="min-w-0 space-y-4" onInvalid={(event) => revealInvalidField(event.target)} onSubmit={async (event) => { event.preventDefault(); try { await mutate("stock.adjust", { ...form, unitId: form.unitId || item?.baseUnitId }); router.push("/stock/adjustments"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to adjust."); } }}>
      <PageHeader title="New Stock Adjustment" backHref="/stock/adjustments" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <LineItemSection title="Adjustment">
        <LineItemScrollArea label="Adjustment line" minWidth={adjustmentLineMinWidth}>
          <LineItemGrid columns={adjustmentLineGrid} header>
            <span>Item</span>
            <span className="text-right">Current stock</span>
            <span className="text-right">Quantity</span>
            <span className="pl-2">Unit</span>
            <span>Direction</span>
          </LineItemGrid>
          <LineItemGrid columns={adjustmentLineGrid}>
            <ItemSelect value={form.itemId} items={items} onChange={(itemId) => setForm({ ...form, itemId, unitId: items.find((entry) => entry.id === itemId)?.baseUnitId || "" })} />
            <QtyValue value={item ? item.balance : null} />
            <QtyInput value={form.quantity} onChange={(quantity) => setForm({ ...form, quantity })} required />
            <UnitValue value={item?.baseUnit?.shortName} />
            <select className={inputClass} value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
              <option value="INCREASE">Increase</option>
              <option value="DECREASE">Decrease</option>
            </select>
          </LineItemGrid>
        </LineItemScrollArea>
      </LineItemSection>
      <FormSection title="Adjustment reason">
        <div className="md:col-span-2">
          <Field label="Reason" required><textarea className={inputClass} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required /></Field>
        </div>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/adjustments")}>Cancel</button><button className={buttonPrimary}>Post adjustment</button></FormActions>
    </form>
  );
}
