"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DetailGrid, LoadingState, PageHeader, buttonPrimary } from "@/components/ui";
export default function StoredOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("order", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { order, summary } = data;
  return (
    <div className="space-y-4">
      <PageHeader title={order.reference} backHref="/store/stored" actions={<Link href={`/store/shelves`} className={buttonPrimary}>Shelves</Link>} />
      <DetailGrid items={[
        { label: "Customer", value: order.customer.name },
        { label: "Shelf", value: order.shelfAssignments.find((entry: any) => entry.isActive)?.shelf?.name || "—" },
        { label: "Outstanding", value: money(summary.outstanding) },
        { label: "Physically ready", value: order.storeStatus === "STORED" ? "Yes" : "No" },
        { label: "Financially eligible", value: Number(summary.outstanding) === 0 ? "Yes" : "No" },
      ]} />
    </div>
  );
}
