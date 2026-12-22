"use client";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { money, mutate, query } from "@/lib/client/api";
import { Card, Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

export default function PickupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [collectorName, setCollectorName] = useState("");
  const [collectorPhone, setCollectorPhone] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { query<any>("order", { id }).then(setData).catch((err) => setError(err.message)); }, [id]);
  const order = data?.order;
  const shelf = order?.shelfAssignments?.find((entry: any) => entry.isActive)?.shelf?.name;
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("fulfillment.pickup", { orderId: id, collectorName, collectorPhone }); router.push(`/orders/${id}`); } catch (err) { setError(err instanceof Error ? err.message : "Pickup rejected."); } }}>
      <PageHeader title="Confirm customer pickup" backHref="/store/fulfillment" description={order ? `${order.reference} · ${order.customer.name}${shelf ? ` · ${shelf}` : ""}` : "Full payment is required."} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {data ? (
        <Card className="space-y-1 text-sm">
          <p>All production work completed: {["COMPLETED", "SENT_TO_STORE"].includes(order.productionStatus) ? "Yes" : "No"}</p>
          <p>Entire order received into Store: {order.storeStatus === "STORED" ? "Yes" : "No"}</p>
          <p>Full payment received: {Number(data.summary.outstanding) === 0 ? "Yes" : `No, ${money(data.summary.outstanding)} outstanding`}</p>
          <p>Order has not been collected: {order.fulfillmentStatus !== "COLLECTED" ? "Yes" : "No"}</p>
        </Card>
      ) : null}
      <FormSection title="Collector">
        <Field label="Collected by" required><input className={inputClass} placeholder="Collector name" value={collectorName} onChange={(e) => setCollectorName(e.target.value)} required /></Field>
        <Field label="Collector phone" required><input className={inputClass} placeholder="Phone number" value={collectorPhone} onChange={(e) => setCollectorPhone(e.target.value)} required /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/store/fulfillment")}>Cancel</button><button className={buttonPrimary}>Confirm pickup</button></FormActions>
    </form>
  );
}
