"use client";
import { Suspense } from "react";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { CustomerForm } from "../../customer-form";
import { LoadingState } from "@/components/ui";

export default function EditCustomerPage() {
  return <Suspense fallback={<LoadingState />}><EditCustomer /></Suspense>;
}

function EditCustomer() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("customer", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return <CustomerForm initial={data.customer} />;
}
