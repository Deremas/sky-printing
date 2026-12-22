"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Card, Field, FormActions, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export function RoleForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const [permissions, setPermissions] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ id: initial?.id, name: initial?.name || "", description: initial?.description || "", permissionKeys: initial?.permissions?.map((entry: any) => entry.permission.key) || [] as string[] });
  useEffect(() => { query<any>("roles").then((data) => setPermissions(data.permissions || [])); }, []);
  const modules = [...new Set(permissions.map((item) => item.module))];
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { const role = await mutate<any>("role.save", form); router.push(`/admin/roles/${role.id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title={initial ? "Edit role" : "New Role"} backHref="/admin/roles" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <Card className="space-y-3">
        <Field label="Role name" required><input className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
        <Field label="Description"><input className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
      </Card>
      {modules.map((module) => (
        <Card key={module}>
          <h2 className="font-medium mb-2">{module}</h2>
          <div className="space-y-1">
            {permissions.filter((item) => item.module === module).map((item) => (
              <label key={item.key} className="flex gap-2 text-sm"><input type="checkbox" checked={form.permissionKeys.includes(item.key)} onChange={(e) => setForm({ ...form, permissionKeys: e.target.checked ? [...form.permissionKeys, item.key] : form.permissionKeys.filter((key) => key !== item.key) })} />{item.label}</label>
            ))}
          </div>
        </Card>
      ))}
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/admin/roles")}>Cancel</button><button className={buttonPrimary}>Save Role</button></FormActions>
    </form>
  );
}
