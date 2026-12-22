"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { Card, DataTable, LoadingState, PageHeader, buttonPrimary } from "@/components/ui";
export default function RoleDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("role", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return (
    <div className="space-y-4">
      <PageHeader title={data.role.name} backHref="/admin/roles" actions={<Link href={`/admin/roles/${id}/edit`} className={buttonPrimary}>Edit</Link>} />
      <Card><p className="text-sm">{data.role.description}</p></Card>
      <DataTable rows={data.role.permissions.map((entry: any) => ({ id: entry.id, module: entry.permission.module, label: entry.permission.label }))} emptyTitle="No permissions assigned." columns={[{ key: "module", header: "Module" }, { key: "label", header: "Permission" }]} />
      <DataTable rows={data.role.users} emptyTitle="No users assigned to this role." columns={[{ key: "username", header: "User" }, { key: "firstName", header: "Name" }]} />
    </div>
  );
}
