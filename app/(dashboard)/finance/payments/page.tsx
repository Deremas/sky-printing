"use client";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField, matchesQuery } from "@/components/filters";
import { label } from "@/lib/sky/labels";
export default function PaymentsPage() {
  const { data, loading, error } = useResource<any>("payments");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const rows = (data?.rows || []).filter((row: any) => matchesQuery(q, row.reference, row.customer?.name, row.order?.reference, row.payerName) && (!status || row.verificationStatus === status) && (!method || row.method === method));
  return (
    <div>
      <PageHeader title="Customer Payments" description="Posted payments are reversed rather than edited." actions={<Link href="/finance/payments/create" className={buttonPrimary}>Record Payment</Link>} />
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <Toolbar>
        <SearchInput value={q} onChange={setQ} placeholder="Search payment, customer, or order..." />
        <FilterField label="Status"><select className={filterControlClass} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="VERIFIED">Verified</option><option value="PENDING">Pending</option><option value="REVERSED">Reversed</option></select></FilterField>
        <FilterField label="Method"><select className={filterControlClass} value={method} onChange={(e) => setMethod(e.target.value)}><option value="">All methods</option><option value="CASH">Cash</option><option value="BANK">Bank</option></select></FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setStatus(""); setMethod(""); }}>Reset</button>
      </Toolbar>
      <DataTable loading={loading} rows={rows} emptyTitle="No customer payments recorded." emptyAction={<Link href="/finance/payments/create" className={buttonPrimary}>Record Payment</Link>} columns={[
        { key: "reference", header: "Payment", render: (row) => <Link className="underline" href={`/finance/payments/${row.id}`}>{row.reference}</Link> },
        { key: "paymentDate", header: "Date", render: (row) => date(row.paymentDate) },
        { key: "customer", header: "Customer", render: (row) => row.customer.name },
        { key: "order", header: "Order", render: (row) => row.order.reference },
        { key: "payerName", header: "Payer" },
        { key: "method", header: "Method", render: (row) => label(row.method) },
        { key: "amount", header: "Amount", align: "right", render: (row) => money(row.amount) },
        { key: "verificationStatus", header: "Status", render: (row) => <Status value={row.verificationStatus} /> },
        { key: "actions", header: "Actions", render: (row) => <Link href={`/finance/payments/${row.id}`}>View</Link> },
      ]} />
    </div>
  );
}
