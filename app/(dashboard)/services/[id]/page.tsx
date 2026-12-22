"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { money } from "@/lib/client/api";
import { DetailGrid, LoadingState, PageHeader, Status, buttonPrimary } from "@/components/ui";
import { label } from "@/lib/sky/labels";
export default function ServiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("service", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  const { service } = data;
  return (
    <div className="space-y-4">
      <PageHeader title={service.name} description={service.code} backHref="/services" actions={<Link href={`/services/${service.id}/edit`} className={buttonPrimary}>Edit</Link>} />
      <DetailGrid items={[
        { label: "Category", value: service.category.name },
        { label: "Unit", value: service.unit.name },
        { label: "Standard price", value: money(service.standardPrice) },
        { label: "Design", value: service.designNormallyRequired ? "Normally required" : "Optional" },
        { label: "Approval policy", value: label(service.defaultApprovalPolicy) },
        { label: "Status", value: <Status value={service.isActive ? "Active" : "Inactive"} /> },
      ]} />
    </div>
  );
}
