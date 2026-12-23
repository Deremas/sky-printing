"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { mutate, qty } from "@/lib/client/api";
import { FormActions, LoadingState, PageHeader, QtyInput, buttonPrimary, buttonSecondary } from "@/components/ui";
import { LineItemGrid, LineItemScrollArea, LineItemSection, receiveLineGrid, receiveLineMinWidth, revealInvalidField } from "@/components/line-items";
export default function ReceivePurchasePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, loading } = useResource<any>("purchase", { id });
  const [error, setError] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  if (loading) return <LoadingState />;
  const lines = data?.purchase?.lines || [];
  return (
    <form className="min-w-0 space-y-4" onInvalid={(event) => revealInvalidField(event.target)} onSubmit={async (event) => {
      event.preventDefault();
      try {
        await mutate("purchase.receive", { purchaseId: id, lines: lines.map((line: any) => ({ purchaseLineId: line.id, quantity: quantities[line.id] ?? String(line.quantity) })) });
        router.push(`/purchases/${id}`);
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to receive."); }
    }}>
      <PageHeader title="Receive purchase" backHref={`/purchases/${id}`} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <LineItemSection title="Receipt lines">
        <LineItemScrollArea label="Receipt lines" minWidth={receiveLineMinWidth}>
          <LineItemGrid columns={receiveLineGrid} header>
            <span>Item</span>
            <span className="text-right">Ordered</span>
            <span className="pl-2">Unit</span>
            <span className="text-right">Received</span>
          </LineItemGrid>
          {lines.map((line: any) => {
            const item = (data.items || []).find((entry: any) => entry.id === line.itemId);
            return (
              <LineItemGrid key={line.id} columns={receiveLineGrid}>
                <p className="min-w-0 truncate text-sm" title={item?.name || "Item"}>{item?.name || "Item"}</p>
                <p className="flex min-h-10 items-center justify-end text-sm tabular-nums">{qty(line.quantity)}</p>
                <p className="flex min-h-10 items-center pl-2 text-sm">{line.unitName || "—"}</p>
                <QtyInput value={quantities[line.id] ?? String(line.quantity)} onChange={(quantity) => setQuantities({ ...quantities, [line.id]: quantity })} />
              </LineItemGrid>
            );
          })}
        </LineItemScrollArea>
      </LineItemSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push(`/purchases/${id}`)}>Cancel</button><button className={buttonPrimary}>Post receipt</button></FormActions>
    </form>
  );
}
