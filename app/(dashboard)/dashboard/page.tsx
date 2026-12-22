"use client";
import Link from "next/link";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { Card, PageHeader } from "@/components/ui";

const CARDS = [
  ["newLeads", "New leads", "/leads"],
  ["newOrders", "Today's orders", "/orders"],
  ["awaitingAdvance", "Orders awaiting advance", "/finance/balances"],
  ["pendingDesign", "Design jobs in progress", "/design"],
  ["awaitingApproval", "Designs awaiting approval", "/design/approvals"],
  ["productionInProgress", "Production jobs in progress", "/production"],
  ["overdue", "Overdue orders", "/orders?overdue=1"],
  ["awaitingStore", "Orders awaiting Store receipt", "/store/incoming"],
  ["stored", "Stored orders", "/store/stored"],
  ["readyPickup", "Orders ready for pickup", "/store/fulfillment"],
  ["awaitingDelivery", "Orders awaiting delivery", "/store/fulfillment"],
  ["todayPayments", "Today's collected payments", "/finance/payments"],
  ["outstanding", "Outstanding balances", "/finance/balances"],
  ["lowStock", "Low-stock items", "/stock/balances"],
] as const;

export default function DashboardPage() {
  const { data, loading, error } = useResource<Record<string, unknown>>("dashboard");
  return (
    <div>
      <PageHeader title="Dashboard" description="Operational queues based on live records." />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {loading ? <p className="text-sm text-muted">Loading dashboard...</p> : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {CARDS.map(([key, title, href]) => data?.[key] == null ? null : (
            <Link key={key} href={href}>
              <Card>
                <p className="text-sm text-muted">{title}</p>
                <p className="text-2xl font-semibold mt-2">{key === "todayPayments" || key === "outstanding" ? money(data[key]) : String(data[key])}</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
