"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { qty, query } from "@/lib/client/api";

export default function PrintBinCardPage() {
  return <Suspense fallback={<p className="p-8">Loading bin card...</p>}><BinCardPrint /></Suspense>;
}

function BinCardPrint() {
  const search = useSearchParams();
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    const itemId = search.get("itemId") || "";
    if (!itemId) return;
    query<any>("binCard", { itemId, from: search.get("from") || "", to: search.get("to") || "" }).then(setData).catch(() => undefined);
  }, [search]);
  if (!data) return <p className="p-8">Select an item to print its bin card.</p>;
  const unit = data.item.baseUnit?.shortName || "";
  return (
    <main className="p-8 bg-white">
      <h1 className="text-2xl font-semibold">Sky Printing bin card</h1>
      <p>{data.item.code} · {data.item.name}{unit ? ` · ${unit}` : ""}</p>
      <p>Opening {qty(data.opening)} · Receipts {qty(data.receipts)} · Issues {qty(data.issues)} · Closing {qty(data.closing)}</p>
      <table className="w-full text-sm mt-4">
        <thead><tr><th className="text-left">Date</th><th className="text-left">Type</th><th className="text-right">Received</th><th className="text-right">Issued</th><th className="text-right">Balance</th><th className="text-left">Unit</th></tr></thead>
        <tbody>
          {data.rows.map((row: any) => <tr key={row.id}><td>{String(row.createdAt).slice(0, 10)}</td><td>{row.type}</td><td className="text-right">{qty(row.received)}</td><td className="text-right">{qty(row.issued)}</td><td className="text-right">{qty(row.running)}</td><td>{unit || "—"}</td></tr>)}
        </tbody>
      </table>
      <button className="no-print mt-6 border px-3 py-1" onClick={() => window.print()}>Print</button>
    </main>
  );
}
