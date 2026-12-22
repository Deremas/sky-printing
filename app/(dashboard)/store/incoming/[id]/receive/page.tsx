"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, qty, query } from "@/lib/client/api";
import { DataTable, Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

export default function ReceiveOrderPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<any>(null);
  const [shelves, setShelves] = useState<any[]>([]);
  const [shelfId, setShelfId] = useState("");
  const [notes, setNotes] = useState("");
  const [discrepancy, setDiscrepancy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    query<any>("order", { id }).then((data) => setOrder(data.order)).catch((err) => setError(err.message));
    query<any>("lookups").then((data) => { setShelves(data.shelves || []); setShelfId(data.shelves?.[0]?.id || ""); });
  }, [id]);
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try { await mutate("store.receive", { orderId: id, shelfId, notes, discrepancy }); router.push(`/orders/${id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to receive."); }
    }}>
      <PageHeader title="Receive completed order" backHref="/store/incoming" description={order ? `${order.reference} · ${order.customer.name}` : "Verify completeness, then assign one shelf."} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <DataTable rows={order?.lines || []} emptyTitle="Loading order lines..." columns={[
        { key: "service", header: "Service", render: (row) => row.service.name },
        { key: "quantity", header: "Ordered", align: "right", render: (row) => qty(row.quantity) },
        { key: "description", header: "Specifications" },
      ]} />
      <p className="text-sm">All required production work must already be complete. Receipt does not change raw material stock or the outstanding balance.</p>
      <FormSection title="Receipt">
        <Field label="Assign shelf" required><select className={inputClass} value={shelfId} onChange={(e) => setShelfId(e.target.value)}>{shelves.map((shelf) => <option key={shelf.id} value={shelf.id}>{shelf.name}</option>)}</select></Field>
        <Field label="Receipt notes"><textarea className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <Field label="Physical check"><select className={inputClass} value={String(discrepancy)} onChange={(e) => setDiscrepancy(e.target.value === "true")}><option value="false">Complete and acceptable</option><option value="true">Report issue and return to Production</option></select></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/store/incoming")}>Cancel</button><button className={buttonPrimary}>Confirm receipt</button></FormActions>
    </form>
  );
}
