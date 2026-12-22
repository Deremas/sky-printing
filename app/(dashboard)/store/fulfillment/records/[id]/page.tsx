"use client";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function DeliveryRecordPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  return (
    <div className="space-y-4">
      <PageHeader title="Delivery confirmation" backHref="/store/fulfillment" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Outcome">
        <Field label="Notes"><textarea className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </FormSection>
      <FormActions>
        <button className={buttonSecondary} onClick={async () => { try { await mutate("fulfillment.fail", { fulfillmentId: id, notes }); router.push("/store/fulfillment"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to fail delivery."); } }}>Record failed delivery</button>
        <button className={buttonPrimary} onClick={async () => { try { await mutate("fulfillment.confirm", { fulfillmentId: id, notes }); router.push("/store/fulfillment"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to confirm."); } }}>Confirm delivery</button>
      </FormActions>
    </div>
  );
}
