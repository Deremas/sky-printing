"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { ServiceForm } from "../../service-form";
import { LoadingState } from "@/components/ui";
export default function EditServicePage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("service", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return <ServiceForm initial={data.service} />;
}
