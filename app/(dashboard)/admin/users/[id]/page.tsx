"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useResource } from "@/lib/client/hooks";
import { DetailGrid, LoadingState, PageHeader, Status, buttonPrimary } from "@/components/ui";
export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useResource<any>("user", { id });
  if (loading) return <LoadingState />;
  if (error || !data) return <p className="text-sm text-red-700">{error}</p>;
  return (
    <div className="space-y-4">
      <PageHeader title={data.user.username} backHref="/admin/users" actions={<Link href={`/admin/users/${id}/edit`} className={buttonPrimary}>Edit</Link>} />
      <DetailGrid items={[{ label: "Name", value: `${data.user.firstName} ${data.user.lastName || ""}` }, { label: "Role", value: data.user.roleRecord?.name || data.user.role }, { label: "Department", value: data.user.department || "—" }, { label: "Status", value: <Status value={data.user.isActive ? "Active" : "Inactive"} /> }]} />
    </div>
  );
}
