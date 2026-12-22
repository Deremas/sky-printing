"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { date, qty } from "@/lib/client/api";
import { DataTable, DetailGrid, LoadingState, PageHeader, buttonPrimary } from "@/components/ui";
import { label } from "@/lib/sky/labels";
export default function ItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("item", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const unit = data.item.baseUnit?.shortName || "—";
  return (
    <div className="space-y-4">
      <PageHeader title={data.item.name} description={data.item.code} backHref="/stock/items" actions={<><Link href={`/stock/items/${id}/edit`} className={buttonPrimary}>Edit</Link><Link href={`/stock/bin-cards?itemId=${id}`}>Bin card</Link></>} />
      <DetailGrid items={[{ label: "Category", value: data.item.category.name }, { label: "Available", value: qty(data.balance) }, { label: "Base unit", value: data.item.baseUnit.name }, { label: "Minimum", value: qty(data.item.minStock) }]} />
      <DataTable rows={data.item.movements} emptyTitle="No stock movements recorded." columns={[
        { key: "createdAt", header: "Date", render: (row) => date(row.createdAt) },
        { key: "type", header: "Type", render: (row) => label(row.type) },
        { key: "baseQuantity", header: "Qty", align: "right", render: (row) => qty(row.baseQuantity) },
        { key: "afterBase", header: "Balance", align: "right", render: (row) => qty(row.afterBase) },
        { key: "unit", header: "Unit", render: () => unit },
      ]} />
    </div>
  );
}
