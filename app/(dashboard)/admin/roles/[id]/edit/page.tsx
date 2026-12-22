"use client";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { RoleForm } from "../../role-form";
import { LoadingState } from "@/components/ui";
export default function EditRolePage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading } = useResource<any>("role", { id });
  if (loading) return <LoadingState />;
  return <RoleForm initial={data?.role} />;
}
