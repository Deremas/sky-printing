"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { qty } from "@/lib/client/api";
import { DetailGrid, LoadingState, PageHeader, buttonPrimary } from "@/components/ui";
export default function MaterialIssueDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("materialIssue", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { issue } = data;
  const unit = data.item?.baseUnit?.shortName || issue.unitName || "—";
  return (
    <div className="space-y-4">
      <PageHeader title={issue.reference} backHref="/production/materials" actions={<Link href={`/production/materials/${issue.id}/reconcile`} className={buttonPrimary}>Reconcile</Link>} />
      <DetailGrid items={[
        { label: "Job", value: issue.job.reference },
        { label: "Order", value: issue.job.order.reference },
        { label: "Item", value: data.item?.name },
        { label: "Unit", value: unit },
        { label: "Issued", value: qty(issue.issuedBase) },
        { label: "Consumed", value: qty(issue.consumedBase) },
        { label: "Wasted", value: qty(issue.wastedBase) },
        { label: "Returned", value: qty(issue.returnedBase) },
      ]} />
    </div>
  );
}
