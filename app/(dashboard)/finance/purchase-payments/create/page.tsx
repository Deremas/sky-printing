"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function RecordPurchasePaymentPage() { return <Suspense fallback={<p>Loading...</p>}><Form /></Suspense>; }
function Form() {
  const router = useRouter();
  const search = useSearchParams();
  const [purchases, setPurchases] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ purchaseId: search.get("purchaseId") || "", amount: "", method: "CASH", bankAccountId: "", paymentDate: new Date().toISOString().slice(0, 10), note: "" });
  useEffect(() => { query<any>("purchases").then((data) => setPurchases(data.rows || [])); query<any>("lookups").then((data) => setAccounts(data.accounts || [])); }, []);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("purchase.pay", form); router.push("/finance/purchase-payments"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to pay."); } }}>
      <PageHeader title="Record Purchase Payment" backHref="/finance/purchase-payments" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Payment">
        <Field label="Purchase" required><select className={inputClass} value={form.purchaseId} onChange={(e) => setForm({ ...form, purchaseId: e.target.value })}>{purchases.map((purchase) => <option key={purchase.id} value={purchase.id}>{purchase.reference}</option>)}</select></Field>
        <Field label="Amount" required><input className={inputClass} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
        <Field label="Method"><select className={inputClass} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}><option value="CASH">Cash</option><option value="BANK">Bank</option></select></Field>
        {form.method === "BANK" ? <Field label="Account"><select className={inputClass} value={form.bankAccountId} onChange={(e) => setForm({ ...form, bankAccountId: e.target.value })}>{accounts.filter((account) => account.accountType === "BANK").map((account) => <option key={account.id} value={account.id}>{account.displayName}</option>)}</select></Field> : null}
        <Field label="Date"><input type="date" className={inputClass} value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/finance/purchase-payments")}>Cancel</button><button className={buttonPrimary}>Save Payment</button></FormActions>
    </form>
  );
}
