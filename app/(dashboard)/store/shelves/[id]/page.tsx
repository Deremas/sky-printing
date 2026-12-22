"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { DataTable, DetailGrid, LoadingState, PageHeader, buttonPrimary } from "@/components/ui";
export default function ShelfDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("shelf", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return (
    <div className="space-y-4">
      <PageHeader title={data.shelf.name} description={data.shelf.code} backHref="/store/shelves" actions={<Link href={`/store/shelves/${id}/edit`} className={buttonPrimary}>Edit</Link>} />
      <DetailGrid items={[{ label: "Active orders", value: data.active.length }, { label: "Position", value: data.shelf.description || "—" }]} />
      <DataTable rows={data.shelf.assignments} emptyTitle="No shelf assignments yet." columns={[
        { key: "order", header: "Order", render: (row) => <Link className="underline" href={`/orders/${row.orderId}`}>{row.order.reference}</Link> },
        { key: "customer", header: "Customer", render: (row) => row.order.customer.name },
        { key: "isActive", header: "Active", render: (row) => row.isActive ? "Yes" : "Released" },
      ]} />
    </div>
  );
}
