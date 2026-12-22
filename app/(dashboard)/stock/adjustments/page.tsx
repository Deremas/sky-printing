"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, qty } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
import { label } from "@/lib/sky/labels";
export default function AdjustmentsPage() {
  const { data, loading } = useResource<any>("adjustments");
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.item?.name, row.note, row.type) && (!type || row.type === type));
  return (
    <div>
      <PageHeader title="Stock Adjustments" actions={<><Link href="/stock/adjustments/opening" className={buttonSecondary}>Record Opening Stock</Link><Link href="/stock/adjustments/create" className={buttonPrimary}>New Stock Adjustment</Link></>} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search item or reason..." />
        <FilterField label="Movement type"><select className={filterControlClass} value={type} onChange={(e) => setType(e.target.value)}><option value="">All types</option><option value="OPENING">Opening stock</option><option value="ADJUSTMENT_IN">Adjustment increase</option><option value="ADJUSTMENT_OUT">Adjustment decrease</option><option value="WASTAGE">Wastage</option></select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setType(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No stock adjustments recorded." columns={[
        { key: "createdAt", header: "Date", render: (row) => date(row.createdAt) },
        { key: "type", header: "Type", render: (row) => label(row.type) },
        { key: "item", header: "Item", render: (row) => row.item.name },
        { key: "baseQuantity", header: "Quantity", align: "right", render: (row) => qty(row.baseQuantity) },
        { key: "unit", header: "Unit", render: (row) => row.item?.baseUnit?.shortName || row.unitName || "—" },
        { key: "note", header: "Reason" },
      ]} />
    </div>
  );
}
