"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { money, qty } from "@/lib/client/api";
import { DataTable, DetailGrid, LoadingState, PageHeader, Status, buttonPrimary } from "@/components/ui";
export default function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("purchase", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { purchase } = data;
  return (
    <div className="space-y-4">
      <PageHeader title={purchase.reference} backHref="/purchases" actions={purchase.receiptStatus !== "RECEIVED" ? <Link href={`/purchases/${purchase.id}/receive`} className={buttonPrimary}>Receive stock</Link> : null} />
      <DetailGrid items={[
        { label: "Supplier", value: <Link className="underline" href={`/suppliers/${purchase.supplierId}`}>{purchase.supplier.name}</Link> },
        { label: "Total", value: money(purchase.totalAmount) },
        { label: "Paid", value: money(purchase.paidAmount) },
        { label: "Outstanding", value: money(purchase.debtAmount) },
        { label: "Receipt", value: <Status value={purchase.receiptStatus} /> },
        { label: "Payment", value: <Status value={purchase.paymentStatus === "PARTIAL" ? "PARTIALLY_PAID" : purchase.paymentStatus} /> },
      ]} />
      <DataTable rows={purchase.lines} emptyTitle="No purchase lines." columns={[
        { key: "itemId", header: "Item", render: (row) => data.items.find((item: any) => item.id === row.itemId)?.name || row.itemId },
        { key: "quantity", header: "Qty", align: "right", render: (row) => qty(row.quantity) },
        { key: "unitName", header: "Unit", render: (row) => row.unitName || "—" },
        { key: "unitCost", header: "Cost", align: "right", render: (row) => money(row.unitCost) },
        { key: "lineTotal", header: "Total", align: "right", render: (row) => money(row.lineTotal) },
      ]} />
    </div>
  );
}
