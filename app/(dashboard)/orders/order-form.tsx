"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { mutate, query, money, uploadFile } from "@/lib/client/api";
import { Field, FormActions, FormSection, LineAction, PageHeader, QtyInput, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { AddLineButton, LineItemGrid, LineItemScrollArea, LineItemSection, newLineId, orderLineGrid, orderLineMinWidth, revealInvalidField } from "@/components/line-items";
import { ADVANCE_PRESETS, APPROVAL_POLICIES, label } from "@/lib/sky/labels";

const emptyOrderLine = () => ({ id: newLineId(), serviceId: "", description: "", quantity: "1", unitPrice: "0", discount: "0", designRequired: true });

export function OrderForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const search = useSearchParams();
  const [lookups, setLookups] = useState<any>({ customers: [], services: [] });
  const [customerQuery, setCustomerQuery] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [leadNote, setLeadNote] = useState("");
  const [leadContact, setLeadContact] = useState({ name: "", phone: "", email: "", businessName: "" });
  const [form, setForm] = useState({
    id: initial?.id,
    customerId: initial?.customerId || search.get("customerId") || "",
    leadId: initial?.leadId || search.get("leadId") || "",
    source: initial?.source || "WALK_IN",
    fulfillmentMethod: initial?.fulfillmentMethod || "PICKUP",
    designRequired: initial?.designRequired ?? true,
    approvalPolicy: initial?.approvalPolicy || "CUSTOMER",
    expectedCompletionDate: initial?.expectedCompletionDate ? String(initial.expectedCompletionDate).slice(0, 10) : "",
    instructions: initial?.instructions || "",
    internalNotes: initial?.internalNotes || "",
    arrangement: { preset: initial?.arrangement?.preset || "P50", advancePercent: initial?.arrangement?.advancePercent || "", advanceAmount: initial?.arrangement?.advanceAmount || "" },
    lines: initial?.lines?.map((line: any) => ({ id: line.id || newLineId(), serviceId: line.serviceId, description: line.description || "", quantity: String(line.quantity), unitPrice: String(line.unitPrice), discount: String(line.discount || 0), designRequired: line.designRequired })) || [emptyOrderLine()],
  });

  useEffect(() => {
    query<any>("lookups").then(setLookups).catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    const leadId = search.get("leadId");
    if (!leadId || initial) return;
    query<any>("lead", { id: leadId }).then((data) => {
      const lead = data.lead;
      const matched = (lookups.customers || []).find((customer: any) =>
        (lead.phone && customer.phone === lead.phone) || (lead.email && customer.email === lead.email) || customer.id === lead.customerId,
      );
      const service = (lookups.services || []).find((entry: any) => entry.name === lead.requestedService);
      setLeadNote(`${lead.reference} · ${lead.contactName}`);
      setLeadContact({ name: lead.contactName || "", phone: lead.phone || "", email: lead.email || "", businessName: lead.businessName || "" });
      setForm((current) => ({
        ...current,
        leadId,
        source: lead.source,
        customerId: search.get("customerId") || matched?.id || current.customerId,
        instructions: lead.details || current.instructions,
        lines: service ? [{ id: current.lines[0]?.id || newLineId(), serviceId: service.id, description: lead.details || "", quantity: "1", unitPrice: String(service.standardPrice || 0), discount: "0", designRequired: service.designNormallyRequired ?? true }] : current.lines,
        designRequired: service ? Boolean(service.designNormallyRequired) : current.designRequired,
      }));
    }).catch(() => undefined);
  }, [search, lookups.customers, lookups.services, initial]);

  const customers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    if (!q) return lookups.customers || [];
    return (lookups.customers || []).filter((customer: any) => [customer.name, customer.phone, customer.businessName, customer.code].some((value) => String(value || "").toLowerCase().includes(q)));
  }, [customerQuery, lookups.customers]);

  const total = useMemo(() => form.lines.reduce((sum, line) => sum + (Number(line.quantity) * Number(line.unitPrice) - Number(line.discount || 0)), 0), [form.lines]);
  const advance = form.arrangement.preset === "P40" ? total * 0.4
    : form.arrangement.preset === "P60" ? total * 0.6
    : form.arrangement.preset === "P100" ? total
    : form.arrangement.preset === "CUSTOM_PERCENT" ? total * (Number(form.arrangement.advancePercent || 0) / 100)
    : form.arrangement.preset === "CUSTOM_AMOUNT" ? Number(form.arrangement.advanceAmount || 0)
    : total * 0.5;

  const returnTo = `/orders/create?${new URLSearchParams({ ...(form.leadId ? { leadId: form.leadId } : {}) }).toString()}`;
  const selectedLeadCustomer = lookups.customers?.find((customer: any) => customer.id === form.customerId);

  async function save(confirm: boolean) {
    setSaving(true);
    try {
      const payload = { ...form, lines: form.lines.map(({ id, ...line }) => line) };
      const order = initial
        ? await mutate<{ id: string }>("order.update", payload)
        : await mutate<{ id: string }>("order.create", payload);
      for (const file of files) await uploadFile("CustomerOrder", order.id, file);
      if (confirm) await mutate("order.confirm", { id: order.id });
      router.push(`/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save order.");
      setSaving(false);
    }
  }

  return (
    <div className="min-w-0 space-y-4" onInvalid={(event) => revealInvalidField(event.target)}>
      <PageHeader title={initial ? "Edit draft order" : "New Order"} backHref="/orders" description={leadNote ? `Converted from ${leadNote}` : "Direct orders do not require a lead."} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {!lookups.services.length ? <p className="text-sm">Create a <Link className="underline" href="/services/create">service</Link> first.</p> : null}
      <FormSection title="1. Customer and order information">
        <Field label="Find customer"><input className={inputClass} placeholder="Search name or phone" value={customerQuery} onChange={(e) => setCustomerQuery(e.target.value)} /></Field>
        <Field label="Customer" required>
          <select className={inputClass} value={form.customerId} onChange={(e) => setForm({ ...form, customerId: e.target.value })}>
            <option value="">Select existing customer</option>
            {customers.map((customer: any) => <option key={customer.id} value={customer.id}>{customer.name}{customer.phone ? ` · ${customer.phone}` : ""}</option>)}
          </select>
        </Field>
        <p className="text-sm md:col-span-2">Customer not listed? <Link className="underline" href={`/customers/create?${new URLSearchParams({ returnTo, name: leadContact.name, phone: leadContact.phone, email: leadContact.email, businessName: leadContact.businessName, ...(leadContact.businessName ? { type: "BUSINESS" } : {}) }).toString()}`}>Add new customer</Link></p>
        {form.leadId && !form.customerId ? <p className="text-sm md:col-span-2">No matching customer was found for this lead. Add the customer, then continue this order.</p> : null}
        {selectedLeadCustomer ? <p className="text-sm text-muted md:col-span-2">{selectedLeadCustomer.phone || "No phone"} · {selectedLeadCustomer.email || "No email"}</p> : null}
        <Field label="Expected completion"><input type="date" className={inputClass} value={form.expectedCompletionDate} onChange={(e) => setForm({ ...form, expectedCompletionDate: e.target.value })} /></Field>
      </FormSection>
      <LineItemSection title="2. Requested services">
        <LineItemScrollArea label="Requested services" minWidth={orderLineMinWidth}>
          <LineItemGrid columns={orderLineGrid} header>
            <span>Service</span>
            <span>Specifications</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Price</span>
            <span className="text-right">Total</span>
            <span className="sr-only">Actions</span>
          </LineItemGrid>
          {form.lines.map((line, index) => (
            <LineItemGrid key={line.id} columns={orderLineGrid}>
              <select className={inputClass} value={line.serviceId} onChange={(e) => {
                const service = lookups.services.find((entry: any) => entry.id === e.target.value);
                const lines = [...form.lines];
                lines[index] = { ...line, serviceId: e.target.value, unitPrice: service?.standardPrice || line.unitPrice, designRequired: service?.designNormallyRequired ?? true };
                setForm({ ...form, lines, designRequired: lines.some((entry) => entry.designRequired) });
              }}>
                <option value="">Select service</option>
                {lookups.services.map((service: any) => <option key={service.id} value={service.id}>{service.name}</option>)}
              </select>
              <input className={inputClass} placeholder="Specifications" value={line.description} onChange={(e) => { const lines = [...form.lines]; lines[index] = { ...line, description: e.target.value }; setForm({ ...form, lines }); }} />
              <QtyInput value={line.quantity} onChange={(quantity) => { const lines = [...form.lines]; lines[index] = { ...line, quantity }; setForm({ ...form, lines }); }} />
              <input className={`${inputClass} text-right tabular-nums`} inputMode="decimal" value={line.unitPrice} onChange={(e) => { const lines = [...form.lines]; lines[index] = { ...line, unitPrice: e.target.value }; setForm({ ...form, lines }); }} />
              <span className="flex min-h-10 items-center justify-end text-sm tabular-nums">{money(Number(line.quantity) * Number(line.unitPrice) - Number(line.discount || 0))}</span>
              <LineAction
                first={index === 0}
                onClear={() => {
                  const lines = [...form.lines];
                  lines[0] = { ...emptyOrderLine(), id: form.lines[0].id };
                  setForm({ ...form, lines, designRequired: lines.some((entry) => entry.designRequired) });
                }}
                onRemove={() => {
                  const lines = form.lines.filter((_, lineIndex) => lineIndex !== index);
                  setForm({ ...form, lines, designRequired: lines.some((entry) => entry.designRequired) });
                }}
              />
            </LineItemGrid>
          ))}
        </LineItemScrollArea>
        <AddLineButton label="Add service" onClick={() => setForm({ ...form, lines: [...form.lines, emptyOrderLine()] })} />
      </LineItemSection>
      <FormSection title="3. Job requirements">
        <Field label="Design required"><select className={inputClass} value={String(form.designRequired)} onChange={(e) => setForm({ ...form, designRequired: e.target.value === "true" })}><option value="true">Yes</option><option value="false">No, use existing artwork</option></select></Field>
        <Field label="Approval policy"><select className={inputClass} value={form.approvalPolicy} onChange={(e) => setForm({ ...form, approvalPolicy: e.target.value })}>{APPROVAL_POLICIES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></Field>
        <Field label="Customer specifications"><textarea className={inputClass} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></Field>
        <Field label="Artwork attachments"><input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files || []))} /></Field>
      </FormSection>
      <FormSection title="4. Payment arrangement">
        <Field label="Advance"><select className={inputClass} value={form.arrangement.preset} onChange={(e) => setForm({ ...form, arrangement: { ...form.arrangement, preset: e.target.value } })}>{ADVANCE_PRESETS.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></Field>
        {form.arrangement.preset === "CUSTOM_PERCENT" ? <Field label="Advance percent"><input className={inputClass} value={form.arrangement.advancePercent} onChange={(e) => setForm({ ...form, arrangement: { ...form.arrangement, advancePercent: e.target.value } })} /></Field> : null}
        {form.arrangement.preset === "CUSTOM_AMOUNT" ? <Field label="Advance amount"><input className={inputClass} value={form.arrangement.advanceAmount} onChange={(e) => setForm({ ...form, arrangement: { ...form.arrangement, advanceAmount: e.target.value } })} /></Field> : null}
        <p className="text-sm">Advance {money(advance)}</p>
        <p className="text-sm">Remaining {money(Math.max(0, total - advance))}</p>
      </FormSection>
      <FormSection title="5. Fulfillment method">
        <label className="text-sm flex items-center gap-2"><input type="radio" checked={form.fulfillmentMethod === "PICKUP"} onChange={() => setForm({ ...form, fulfillmentMethod: "PICKUP" })} /> Customer pickup</label>
        <label className="text-sm flex items-center gap-2"><input type="radio" checked={form.fulfillmentMethod === "DELIVERY"} onChange={() => setForm({ ...form, fulfillmentMethod: "DELIVERY" })} /> Delivery</label>
      </FormSection>
      <FormSection title="Order summary">
        <p className="md:col-span-2 text-right text-lg font-semibold">Total order amount: {money(total)}</p>
      </FormSection>
      <FormActions>
        <button type="button" className={buttonSecondary} onClick={() => router.push("/orders")}>Cancel</button>
        <button type="button" className={buttonSecondary} disabled={saving} onClick={() => save(false)}>Save draft</button>
        <button type="button" className={buttonPrimary} disabled={saving} onClick={() => save(true)}>{saving ? "Saving..." : "Confirm order"}</button>
      </FormActions>
    </div>
  );
}
