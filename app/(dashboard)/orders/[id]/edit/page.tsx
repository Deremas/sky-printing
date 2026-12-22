"use client";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { OrderForm } from "../../order-form";
import { LoadingState } from "@/components/ui";
export default function EditOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("order", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return <Suspense fallback={<p>Loading...</p>}><OrderForm initial={{ ...data.order, arrangement: data.order.arrangement }} /></Suspense>;
}
