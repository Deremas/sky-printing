"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { ItemForm } from "../../item-form";
import { LoadingState } from "@/components/ui";
export default function EditItemPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useResource<any>("item", { id });
  if (loading) return <LoadingState />;
  return <ItemForm initial={data?.item} />;
}
