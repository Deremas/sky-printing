"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DataTable, DetailGrid, LoadingState, PageHeader, buttonPrimary } from "@/components/ui";
export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("supplier", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return (
    <div className="space-y-4">
      <PageHeader title={data.supplier.name} backHref="/suppliers" actions={<Link href={`/suppliers/${id}/edit`} className={buttonPrimary}>Edit</Link>} />
      <DetailGrid items={[{ label: "Phone", value: data.supplier.phone || "—" }, { label: "Email", value: data.supplier.email || "—" }, { label: "Purchase total", value: money(data.purchaseTotal) }, { label: "Outstanding", value: money(data.outstanding) }]} />
      <DataTable rows={data.supplier.purchases} emptyTitle="No purchases for this supplier." columns={[
        { key: "reference", header: "Purchase", render: (row) => <Link className="underline" href={`/purchases/${row.id}`}>{row.reference}</Link> },
        { key: "totalAmount", header: "Total", render: (row) => money(row.totalAmount) },
        { key: "debtAmount", header: "Outstanding", render: (row) => money(row.debtAmount) },
      ]} />
    </div>
  );
}
