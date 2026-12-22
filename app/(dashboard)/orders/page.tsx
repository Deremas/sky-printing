"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { date, money } from "@/lib/client/api";
import { DataTable, PageHeader, Pagination, SearchInput, Status, Toolbar, buttonPrimary, buttonSecondary, filterControlClass } from "@/components/ui";
import { FilterField } from "@/components/filters";
import { label } from "@/lib/sky/labels";

export default function OrdersPage() {
  return <Suspense fallback={<p className="text-sm text-muted">Loading orders...</p>}><OrdersList /></Suspense>;
}

function OrdersList() {
  const search = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(search.get("status") || "");
  const [overdue, setOverdue] = useState(search.get("overdue") || "");
  const [page, setPage] = useState(1);
  const params = useMemo(() => ({ q, status, overdue, page: String(page) }), [q, status, overdue, page]);
  const { data, loading, error } = useResource<any>("orders", params);
  return (
    <div>
      <PageHeader title="Orders" description="Customer printing orders from confirmation through fulfillment." actions={<Link href="/orders/create" className={buttonPrimary}>New Order</Link>} />
      <Toolbar>
        <SearchInput value={q} onChange={(value) => { setQ(value); setPage(1); }} placeholder="Search orders..." />
        <FilterField label="Status">
          <select className={filterControlClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {["DRAFT", "AWAITING_ADVANCE", "DESIGN", "AWAITING_DESIGN_APPROVAL", "PRODUCTION", "AWAITING_STORE", "READY_FOR_COLLECTION", "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"].map((item) => <option key={item} value={item}>{label(item)}</option>)}
          </select>
        </FilterField>
        <FilterField label="Overdue">
          <label className="h-10 flex items-center gap-2 text-sm"><input type="checkbox" checked={overdue === "1"} onChange={(e) => setOverdue(e.target.checked ? "1" : "")} /> Overdue only</label>
        </FilterField>
        <button className={buttonSecondary} onClick={() => { setQ(""); setStatus(""); setOverdue(""); }}>Reset</button>
      </Toolbar>
      {error ? <p className="text-sm text-red-700 mb-3">{error}</p> : null}
      <DataTable loading={loading} rows={data?.rows || []} emptyTitle="No customer orders registered yet." emptyAction={<Link href="/orders/create" className={buttonPrimary}>New Order</Link>} columns={[
        { key: "reference", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
        { key: "orderDate", header: "Date", render: (row) => date(row.orderDate) },
        { key: "customer", header: "Customer", render: (row) => <Link className="underline" href={`/customers/${row.customerId}`}>{row.customer.name}</Link> },
        { key: "lines", header: "Services", render: (row) => row.lines?.map((line: any) => line.service.name).join(", ") },
        { key: "total", header: "Total", align: "right", render: (row) => row.total == null ? "—" : money(row.total) },
        { key: "paid", header: "Paid", align: "right", render: (row) => row.summary ? money(row.summary.totalPaid) : "—" },
        { key: "outstanding", header: "Outstanding", align: "right", render: (row) => row.summary ? money(row.summary.outstanding) : "—" },
        { key: "workflowStage", header: "Stage", render: (row) => <Status value={row.workflowStage || row.orderStatus} /> },
        { key: "paymentStatus", header: "Payment", render: (row) => row.summary ? <Status value={row.summary.paymentStatus || "UNPAID"} /> : "—" },
        { key: "expectedCompletionDate", header: "Expected", render: (row) => date(row.expectedCompletionDate) },
        { key: "actions", header: "Actions", render: (row) => <div className="flex gap-2"><Link href={`/orders/${row.id}`}>View</Link>{row.orderStatus === "DRAFT" ? <Link href={`/orders/${row.id}/edit`}>Edit</Link> : null}</div> },
      ]} />
      <Pagination page={page} pageSize={data?.pageSize || 20} total={data?.total || 0} onPage={setPage} />
    </div>
  );
}
