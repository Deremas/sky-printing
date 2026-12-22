"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export function UserForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const [roles, setRoles] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ id: initial?.id, firstName: initial?.firstName || "", lastName: initial?.lastName || "", phone: initial?.phone || "", username: initial?.username || "", password: "", roleId: initial?.roleId || "", department: initial?.department || "", isActive: initial?.isActive ?? true });
  useEffect(() => { query<any>("users").then((data) => { setRoles(data.roles || []); if (!form.roleId && data.roles?.[0]) setForm((current) => ({ ...current, roleId: data.roles[0].id })); }); }, []);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { const user = await mutate<any>("user.save", form); router.push(`/admin/users/${user.id}`); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title={initial ? "Edit user" : "New User"} backHref="/admin/users" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Account">
        <Field label="First name" required><input className={inputClass} value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required /></Field>
        <Field label="Last name"><input className={inputClass} value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
        <Field label="Username" required><input className={inputClass} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} required /></Field>
        <Field label="Password" hint={initial ? "Leave blank to keep the current password." : "Minimum 4 characters."}><input className={inputClass} type="password" minLength={4} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <Field label="Role" required><select className={inputClass} value={form.roleId} onChange={(e) => setForm({ ...form, roleId: e.target.value })}>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Field>
        <Field label="Department"><input className={inputClass} value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></Field>
        <Field label="Status"><select className={inputClass} value={String(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.value === "true" })}><option value="true">Active</option><option value="false">Inactive</option></select></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/admin/users")}>Cancel</button><button className={buttonPrimary}>Save User</button></FormActions>
    </form>
  );
}
