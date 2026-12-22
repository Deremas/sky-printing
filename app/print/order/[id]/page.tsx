"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { money, qty, query } from "@/lib/client/api";

export default function PrintOrderPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  useEffect(() => { query("order", { id }).then(setData).catch(() => undefined); }, [id]);
  if (!data) return <p className="p-8">Loading...</p>;
  const { order, summary } = data;
  return (
    <main className="max-w-3xl mx-auto p-8 bg-white">
      <h1 className="text-2xl font-semibold">Sky Printing</h1>
      <p>Customer order summary</p>
      <p className="mt-4">{order.reference} · {order.customer.name}</p>
      {order.lines.map((line: any) => <p key={line.id}>{line.service.name} · {qty(line.quantity)} · {money(line.lineTotal)}</p>)}
      <p className="mt-4">Total {money(order.total)}</p>
      <p>Paid {money(summary.totalPaid)}</p>
      <p>Outstanding {money(summary.outstanding)}</p>
      <button className="no-print mt-6 border px-3 py-1" onClick={() => window.print()}>Print</button>
    </main>
  );
}
