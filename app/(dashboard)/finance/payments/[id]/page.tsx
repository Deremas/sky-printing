"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { money, mutate } from "@/lib/client/api";
import { DetailGrid, LoadingState, PageHeader, Status, buttonSecondary } from "@/components/ui";
import { label } from "@/lib/sky/labels";
export default function PaymentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error, reload } = useResource<any>("payment", { id });
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { payment } = data;
  return (
    <div className="space-y-4">
      <PageHeader title={payment.reference} backHref="/finance/payments" actions={<a className={buttonSecondary} href={`/print/receipt/${payment.id}`}>Print receipt</a>} />
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <DetailGrid items={[
        { label: "Customer", value: payment.customer.name },
        { label: "Order", value: payment.order.reference },
        { label: "Amount", value: money(payment.amount) },
        { label: "Method", value: label(payment.method) },
        { label: "Account", value: payment.bankAccount?.displayName || "—" },
        { label: "Status", value: <Status value={payment.verificationStatus} /> },
      ]} />
      {!payment.reversedAt ? (
        <div className="flex gap-2">
          <input className="border border-line rounded-md px-3 py-2 text-sm" placeholder="Reversal reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <button className={buttonSecondary} onClick={async () => { try { await mutate("payment.reverse", { id: payment.id, reason }); await reload(); } catch (err) { setMessage(err instanceof Error ? err.message : "Unable to reverse."); } }}>Reverse payment</button>
        </div>
      ) : null}
    </div>
  );
}
