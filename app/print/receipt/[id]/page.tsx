"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { money, query } from "@/lib/client/api";
import { label } from "@/lib/sky/labels";

export default function PrintReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const [payment, setPayment] = useState<any>(null);
  useEffect(() => {
    query<any>("payment", { id }).then((data) => setPayment(data.payment)).catch(() => undefined);
  }, [id]);
  if (!payment) return <p className="p-8">Loading receipt...</p>;
  return (
    <main className="max-w-xl mx-auto p-8 bg-white">
      <h1 className="text-2xl font-semibold">Sky Printing</h1>
      <p>Payment receipt</p>
      <p className="mt-4">{payment.reference}</p>
      <p>{payment.customer.name}</p>
      <p>{payment.order.reference}</p>
      <p>{money(payment.amount)}</p>
      <p>{label(payment.method)}</p>
      <p>{payment.payerName}</p>
      <button className="no-print mt-6 border px-3 py-1" onClick={() => window.print()}>Print</button>
    </main>
  );
}
