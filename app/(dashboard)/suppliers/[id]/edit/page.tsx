"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { SupplierForm } from "../../supplier-form";
import { LoadingState } from "@/components/ui";
export default function EditSupplierPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useResource<any>("supplier", { id });
  if (loading) return <LoadingState />;
  return <SupplierForm initial={data?.supplier} />;
}
