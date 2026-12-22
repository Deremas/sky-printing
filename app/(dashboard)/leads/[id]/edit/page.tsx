"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { LeadForm } from "../../lead-form";
import { LoadingState } from "@/components/ui";
export default function EditLeadPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("lead", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return <LeadForm initial={data.lead} />;
}
