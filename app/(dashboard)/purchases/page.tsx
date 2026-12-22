"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
export default function PurchasesPage() {
  const { data, loading } = useResource<any>("purchases");
  const [q, setQ] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [receiptStatus, setReceiptStatus] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.supplier?.name) && (!supplierId || row.supplierId === supplierId) && (!paymentStatus || row.paymentStatus === paymentStatus) && (!receiptStatus || row.receiptStatus === receiptStatus));
  return (
    <div>
      <PageHeader title="Purchases" description="Stock increases only when a receipt is posted." actions={<Link href="/purchases/create" className={buttonPrimary}>New Purchase</Link>} />
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search purchase or supplier..." />
        <FilterField label="Supplier"><select className={filterControlClass} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">All suppliers</option>{(data?.suppliers || []).map((supplier: any) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></FilterField>
        <FilterField label="Payment status"><select className={filterControlClass} value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}><option value="">All statuses</option><option value="UNPAID">Unpaid</option><option value="PARTIAL">Partially paid</option><option value="PAID">Paid</option></select></FilterField>
        <FilterField label="Receipt status"><select className={filterControlClass} value={receiptStatus} onChange={(e) => setReceiptStatus(e.target.value)}><option value="">All statuses</option><option value="PENDING">Pending</option><option value="PARTIAL">Partial</option><option value="RECEIVED">Received</option></select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setSupplierId(""); setPaymentStatus(""); setReceiptStatus(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No purchases recorded yet." emptyAction={<Link href="/purchases/create" className={buttonPrimary}>New Purchase</Link>} columns={[
        { key: "reference", header: "Purchase", render: (row) => <Link className="underline" href={`/purchases/${row.id}`}>{row.reference}</Link> },
        { key: "supplier", header: "Supplier", render: (row) => row.supplier.name },
        { key: "purchaseDate", header: "Date", render: (row) => date(row.purchaseDate) },
        { key: "lines", header: "Items", render: (row) => row.lines.length },
        { key: "totalAmount", header: "Total", align: "right", render: (row) => money(row.totalAmount) },
        { key: "paidAmount", header: "Paid", align: "right", render: (row) => money(row.paidAmount) },
        { key: "debtAmount", header: "Outstanding", align: "right", render: (row) => money(row.debtAmount) },
        { key: "receiptStatus", header: "Receipt", render: (row) => <Status value={row.receiptStatus} /> },
        { key: "paymentStatus", header: "Payment", render: (row) => <Status value={row.paymentStatus === "PARTIAL" ? "PARTIALLY_PAID" : row.paymentStatus} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/purchases/${row.id}`}>View</Link> },
      ]} />
    </div>
  );
}
