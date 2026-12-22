"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate, qty } from "@/lib/client/api";
import { FormActions, LoadingState, PageHeader, QtyInput, buttonPrimary, buttonSecondary } from "@/components/ui";
export default function ReceivePurchasePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading } = useResource<any>("purchase", { id });
  const [error, setError] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  if (loading) return <LoadingState />;
  const lines = data?.purchase?.lines || [];
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try {
        await mutate("purchase.receive", { purchaseId: id, lines: lines.map((line: any) => ({ purchaseLineId: line.id, quantity: quantities[line.id] ?? String(line.quantity) })) });
        router.push(`/purchases/${id}`);
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to receive."); }
    }}>
      <PageHeader title="Receive purchase" backHref={`/purchases/${id}`} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="hidden md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,0.6fr)_minmax(0,0.8fr)] gap-2 text-xs text-muted">
        <span>Item</span>
        <span className="text-right">Ordered</span>
        <span>Unit</span>
        <span className="text-right">Received</span>
      </div>
      {lines.map((line: any) => {
        const item = (data.items || []).find((entry: any) => entry.id === line.itemId);
        return (
          <div key={line.id} className="grid gap-2 md:grid-cols-[minmax(0,1.4fr)_minmax(0,0.7fr)_minmax(0,0.6fr)_minmax(0,0.8fr)] md:items-center">
            <p className="text-sm">{item?.name || "Item"}</p>
            <p className="text-sm text-right tabular-nums">{qty(line.quantity)}</p>
            <p className="text-sm">{line.unitName || "—"}</p>
            <QtyInput value={quantities[line.id] ?? String(line.quantity)} onChange={(quantity) => setQuantities({ ...quantities, [line.id]: quantity })} />
          </div>
        );
      })}
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push(`/purchases/${id}`)}>Cancel</button><button className={buttonPrimary}>Post receipt</button></FormActions>
    </form>
  );
}
