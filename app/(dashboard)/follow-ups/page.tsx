"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { useResource } from "@/lib/client/hooks";
import { date, money } from "@/lib/client/api";
import { DataTable, PageHeader, SearchInput, Tabs, Toolbar, buttonPrimary } from "@/components/ui";
import { matchesQuery } from "@/components/filters";

export default function FollowUpsPage() {
  const [tab, setTab] = useState("Pending Contact");
  const [q, setQ] = useState("");
  const { data: session } = useSession();
  const canSeeMoney = session?.user?.role === "Super Admin" || (session?.user?.permissions || []).includes("payments.view");
  const { data, loading, error } = useResource<any>("follow-ups");
  const ready = data?.ready || [];
  const pending = ready.filter((order: any) => !(order.communications || []).length && matchesQuery(q, order.reference, order.customer?.name, order.customer?.phone));
  const contacted = ready.filter((order: any) => (order.communications || []).length && matchesQuery(q, order.reference, order.customer?.name, order.customer?.phone));
  const dueLeads = (data?.dueLeads || []).filter((lead: any) => lead.followUpDate && new Date(lead.followUpDate) >= new Date(new Date().toDateString()) && matchesQuery(q, lead.reference, lead.contactName, lead.phone));
  const overdue = (data?.dueLeads || []).filter((lead: any) => lead.followUpDate && new Date(lead.followUpDate) < new Date(new Date().toDateString()) && matchesQuery(q, lead.reference, lead.contactName, lead.phone));
  const history = (data?.rows || []).filter((row: any) => matchesQuery(q, row.order?.reference, row.lead?.reference, row.method, row.outcome, row.notes));
  return (
    <div className="space-y-4">
      <PageHeader title="Customer Follow-ups" description="Ready orders appear here after Store receipt and shelf assignment." actions={<Link href="/follow-ups/create" className={buttonPrimary}>Record communication</Link>} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <Tabs tabs={["Pending Contact", "Follow-ups Due", "Overdue Follow-ups", "Contacted", "Communication History"]} value={tab} onChange={setTab} />
      <Toolbar><SearchInput value={q} onChange={setQ} placeholder="Search order, lead, or customer..." /></Toolbar>
      {tab === "Pending Contact" ? <DataTable loading={loading} rows={pending} emptyTitle="No completed orders awaiting Store receipt follow-up." emptyDescription="Orders appear here after Store receives and shelves them." columns={orderColumns(canSeeMoney)} /> : null}
      {tab === "Contacted" ? <DataTable rows={contacted} emptyTitle="No contacted ready orders." columns={orderColumns(canSeeMoney)} /> : null}
      {tab === "Follow-ups Due" ? <DataTable rows={dueLeads} emptyTitle="No follow-ups due." columns={leadColumns()} /> : null}
      {tab === "Overdue Follow-ups" ? <DataTable rows={overdue} emptyTitle="No overdue follow-ups." columns={leadColumns()} /> : null}
      {tab === "Communication History" ? <DataTable rows={history} emptyTitle="No communication history recorded." columns={[
        { key: "contactedAt", header: "Date", render: (row) => date(row.contactedAt) },
        { key: "subject", header: "Order or lead", render: (row) => row.order?.reference || row.lead?.reference || "—" },
        { key: "method", header: "Method" },
        { key: "outcome", header: "Outcome" },
        { key: "notes", header: "Notes" },
      ]} /> : null}
    </div>
  );
}

function orderColumns(canSeeMoney: boolean) {
  return [
    { key: "reference", header: "Order", render: (row: any) => <Link className="underline" href={`/orders/${row.id}`}>{row.reference}</Link> },
    { key: "customer", header: "Customer", render: (row: any) => row.customer.name },
    { key: "phone", header: "Phone", render: (row: any) => row.customer.phone || "—" },
    { key: "shelf", header: "Shelf", render: (row: any) => row.shelfAssignments?.[0]?.shelf?.name || "—" },
    { key: "ready", header: "Physical readiness", render: () => "Ready" },
    ...(canSeeMoney ? [{ key: "outstanding", header: "Outstanding", render: (row: any) => money(Number(row.total) - Number(row.totalPaid)) }] : []),
    { key: "last", header: "Last contact", render: (row: any) => date(row.communications?.[0]?.contactedAt) },
    { key: "next", header: "Next follow-up", render: (row: any) => date(row.communications?.[0]?.nextFollowUp) },
    { key: "actions", header: "Actions", render: (row: any) => <Link href={`/follow-ups/create?orderId=${row.id}`}>Record contact</Link> },
  ];
}
function leadColumns() {
  return [
    { key: "reference", header: "Lead", render: (row: any) => <Link className="underline" href={`/leads/${row.id}`}>{row.reference}</Link> },
    { key: "contactName", header: "Contact" },
    { key: "phone", header: "Phone" },
    { key: "followUpDate", header: "Follow-up", render: (row: any) => date(row.followUpDate) },
  ];
}
