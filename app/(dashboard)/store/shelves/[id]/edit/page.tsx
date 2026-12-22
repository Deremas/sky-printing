"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { ShelfForm } from "../../shelf-form";
import { LoadingState } from "@/components/ui";
export default function EditShelfPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useResource<any>("shelf", { id });
  if (loading) return <LoadingState />;
  return <ShelfForm initial={data?.shelf} />;
}
