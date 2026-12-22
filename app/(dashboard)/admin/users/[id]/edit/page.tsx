"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { UserForm } from "../../user-form";
import { LoadingState } from "@/components/ui";
export default function EditUserPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useResource<any>("user", { id });
  if (loading) return <LoadingState />;
  return <UserForm initial={data?.user} />;
}
