"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { money, mutate, query } from "@/lib/client/api";
import { Card, Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function RecordPaymentPage() { return <Suspense fallback={<p>Loading...</p>}><Form /></Suspense>; }
function Form() {
  const router = useRouter();
  const search = useSearchParams();
  const [orders, setOrders] = useState<any[]>([]);
  const [context, setContext] = useState<any>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ orderId: search.get("orderId") || "", payerName: "", amount: "", paymentDate: new Date().toISOString().slice(0, 10), method: "CASH", bankAccountId: "", transactionRef: "", notes: "" });
  useEffect(() => { query<any>("orders").then((data) => setOrders((data.rows || []).filter((row: any) => row.orderStatus !== "DRAFT" && row.orderStatus !== "CANCELLED"))); }, []);
  useEffect(() => {
    if (!form.orderId) return;
    query<any>("paymentContext", { id: form.orderId }).then((data) => {
      setContext(data);
      setForm((current) => ({ ...current, payerName: current.payerName || data.order.customer.name, amount: current.amount || String(data.summary.advanceSatisfied ? data.summary.outstanding : data.summary.advanceShortfall) }));
    }).catch((err) => setError(err.message));
  }, [form.orderId]);
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try {
        const payment = await mutate<{ id: string }>("payment.record", { ...form, idempotencyKey: crypto.randomUUID() });
        router.push(`/finance/payments/${payment.id}`);
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to record payment."); }
    }}>
      <PageHeader title="Record Payment" backHref="/finance/payments" description={context ? `${context.order.reference} · ${context.order.customer.name}` : "Record a payment against the original customer order."} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Order">
        <Field label="Customer order" required><select className={inputClass} value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value, payerName: "", amount: "" })} required><option value="">Select order</option>{orders.map((order) => <option key={order.id} value={order.id}>{order.reference}</option>)}</select></Field>
      </FormSection>
      {context ? (
        <Card className="grid gap-2 text-sm md:grid-cols-2">
          <p>Total order amount: {money(context.summary.total)}</p>
          <p>Required advance: {money(context.summary.advanceRequired)}</p>
          <p>Total received: {money(context.summary.totalPaid)}</p>
          <p>Advance shortfall: {money(context.summary.advanceShortfall)}</p>
          <p>Outstanding balance: {money(context.summary.outstanding)}</p>
          {!context.summary.advanceSatisfied ? <p className="md:col-span-2">Design and production stay blocked until the agreed advance is received.</p> : <p className="md:col-span-2">Advance requirement is satisfied.</p>}
        </Card>
      ) : null}
      <FormSection title="Payment">
        <Field label="Payer" required><input className={inputClass} value={form.payerName} onChange={(e) => setForm({ ...form, payerName: e.target.value })} required /></Field>
        <Field label="Amount" required><input className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required /></Field>
        <Field label="Date"><input type="date" className={inputClass} value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} /></Field>
        <Field label="Method"><select className={inputClass} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="CASH">Cash</option><option value="BANK">Bank</option></select></Field>
        {form.method === "BANK" ? <Field label="Receiving account"><select className={inputClass} value={form.bankAccountId} onChange={(e) => setForm({ ...form, bankAccountId: e.target.value })}><option value="">Select account</option>{(context?.accounts || []).filter((account: any) => account.accountType === "BANK").map((account: any) => <option key={account.id} value={account.id}>{account.displayName}</option>)}</select></Field> : null}
        <Field label="Transaction reference"><input className={inputClass} value={form.transactionRef} onChange={(e) => setForm({ ...form, transactionRef: e.target.value })} /></Field>
        <Field label="Notes"><textarea className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/finance/payments")}>Cancel</button><button className={buttonPrimary}>Save Payment</button></FormActions>
    </form>
  );
}
