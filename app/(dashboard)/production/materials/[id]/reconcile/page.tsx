"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate, qty } from "@/lib/client/api";
import { FormActions, LoadingState, PageHeader, QtyInput, UnitValue, buttonPrimary, buttonSecondary } from "@/components/ui";
import { LineItemGrid, LineItemScrollArea, LineItemSection, reconcileLineGrid, reconcileLineMinWidth, revealInvalidField } from "@/components/line-items";

export default function ReconcileMaterialPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading } = useResource<any>("materialIssue", { id });
  const [form, setForm] = useState({ consumed: "0", wasted: "0", returned: "0" });
  const [error, setError] = useState("");
  if (loading) return <LoadingState />;
  const unit = data?.item?.baseUnit?.shortName || data?.issue?.unitName || "";
  return (
    <form className="min-w-0 space-y-4" onInvalid={(event) => revealInvalidField(event.target)} onSubmit={async (event) => {
      event.preventDefault();
      try { await mutate("production.reconcile", { issueId: id, ...form }); router.push(`/production/materials/${id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to reconcile."); }
    }}>
      <PageHeader title="Reconcile material usage" backHref={`/production/materials/${id}`} description={`Issued ${qty(data?.issue?.issuedBase)}${unit ? ` ${unit}` : ""}. Consumed + wasted + returned cannot exceed issued.`} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <LineItemSection title="Reconciliation" description={data?.item?.name ? data.item.name : undefined}>
        <LineItemScrollArea label="Reconciliation quantities" minWidth={reconcileLineMinWidth}>
          <LineItemGrid columns={reconcileLineGrid} header>
            <span className="text-right">Consumed</span>
            <span className="text-right">Wasted</span>
            <span className="text-right">Returned</span>
            <span className="pl-2">Unit</span>
          </LineItemGrid>
          <LineItemGrid columns={reconcileLineGrid}>
            <QtyInput value={form.consumed} onChange={(consumed) => setForm({ ...form, consumed })} />
            <QtyInput value={form.wasted} onChange={(wasted) => setForm({ ...form, wasted })} />
            <QtyInput value={form.returned} onChange={(returned) => setForm({ ...form, returned })} />
            <UnitValue value={unit} />
          </LineItemGrid>
        </LineItemScrollArea>
      </LineItemSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.back()}>Cancel</button><button className={buttonPrimary}>Post reconciliation</button></FormActions>
    </form>
  );
}
