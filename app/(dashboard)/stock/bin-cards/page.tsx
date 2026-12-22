"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { date, qty, query } from "@/lib/client/api";
import { DataTable, DetailGrid, PageHeader, buttonSecondary } from "@/components/ui";
import { FilterField, FilterGrid, filterControlClass } from "@/components/filters";
import { label } from "@/lib/sky/labels";
export default function BinCardsPage() { return <Suspense fallback={<p>Loading...</p>}><BinCard /></Suspense>; }
function BinCard() {
  const search = useSearchParams();
  const [items, setItems] = useState<any[]>([]);
  const [itemId, setItemId] = useState(search.get("itemId") || "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<any>(null);
  const dateError = from && to && from > to ? "From date cannot be later than To date." : "";
  useEffect(() => { query<any>("items").then((result) => { setItems(result.rows || []); if (!itemId && result.rows?.[0]) setItemId(result.rows[0].id); }); }, []);
  useEffect(() => { if (itemId && !dateError) query<any>("binCard", { itemId, from, to }).then(setData).catch(() => setData(null)); }, [itemId, from, to, dateError]);
  const unit = data?.item?.baseUnit?.shortName || "";
  return (
    <div className="space-y-4">
      <PageHeader title="Bin Cards" description="Item ledger with opening and closing balances." actions={<a className={buttonSecondary} href={`/print/bin-card?itemId=${itemId}&from=${from}&to=${to}`}><Printer className="w-4 h-4" /> Print</a>} />
      {dateError ? <p className="text-sm text-red-700">{dateError}</p> : null}
      <FilterGrid>
        <FilterField label="Item" span={2}>
          <select className={filterControlClass} value={itemId} onChange={(e) => setItemId(e.target.value)}>{items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </FilterField>
        <div className="col-span-2 grid min-w-0 grid-cols-2 gap-3">
          <FilterField label="From date"><input type="date" className={filterControlClass} value={from} onChange={(e) => setFrom(e.target.value)} /></FilterField>
          <FilterField label="To date"><input type="date" className={filterControlClass} value={to} onChange={(e) => setTo(e.target.value)} /></FilterField>
        </div>
      </FilterGrid>
      {data ? <DetailGrid items={[{ label: "Unit", value: unit || "—" }, { label: "Opening", value: qty(data.opening) }, { label: "Receipts", value: qty(data.receipts) }, { label: "Issues", value: qty(data.issues) }, { label: "Closing", value: qty(data.closing) }, { label: "Current balance", value: qty(data.current) }]} /> : null}
      <DataTable rows={data?.rows || []} emptyTitle="No stock movements recorded." columns={[
        { key: "createdAt", header: "Date", render: (row) => date(row.createdAt) },
        { key: "type", header: "Type", render: (row) => label(row.type) },
        { key: "received", header: "Received", align: "right", render: (row) => qty(row.received) },
        { key: "issued", header: "Issued", align: "right", render: (row) => qty(row.issued) },
        { key: "running", header: "Running balance", align: "right", render: (row) => qty(row.running) },
        { key: "unit", header: "Unit", render: () => unit || "—" },
        { key: "note", header: "Remarks" },
      ]} />
    </div>
  );
}
