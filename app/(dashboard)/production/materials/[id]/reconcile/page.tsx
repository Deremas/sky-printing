"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate, qty } from "@/lib/client/api";
import { Field, FormActions, FormSection, LoadingState, PageHeader, QtyInput, buttonPrimary, buttonSecondary } from "@/components/ui";
export default function ReconcileMaterialPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading } = useResource<any>("materialIssue", { id });
  const [form, setForm] = useState({ consumed: "0", wasted: "0", returned: "0" });
  const [error, setError] = useState("");
  if (loading) return <LoadingState />;
  const unit = data?.item?.baseUnit?.shortName || data?.issue?.unitName || "";
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try { await mutate("production.reconcile", { issueId: id, ...form }); router.push(`/production/materials/${id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to reconcile."); }
    }}>
      <PageHeader title="Reconcile material usage" backHref={`/production/materials/${id}`} description={`Issued ${qty(data?.issue?.issuedBase)}${unit ? ` ${unit}` : ""}. Consumed + wasted + returned cannot exceed issued.`} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Reconciliation">
        <Field label="Unit"><span className="flex min-h-10 items-center text-sm">{unit || "—"}</span></Field>
        <Field label="Consumed"><QtyInput value={form.consumed} onChange={(consumed) => setForm({ ...form, consumed })} /></Field>
        <Field label="Wasted"><QtyInput value={form.wasted} onChange={(wasted) => setForm({ ...form, wasted })} /></Field>
        <Field label="Returned"><QtyInput value={form.returned} onChange={(returned) => setForm({ ...form, returned })} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.back()}>Cancel</button><button className={buttonPrimary}>Post reconciliation</button></FormActions>
    </form>
  );
}
