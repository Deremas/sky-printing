"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { LEAD_SOURCES, LEAD_STATUSES, label } from "@/lib/sky/labels";

export function LeadForm({ initial }: { initial?: any }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [users, setUsers] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [customService, setCustomService] = useState(Boolean(initial?.requestedService));
  const [form, setForm] = useState({
    id: initial?.id,
    contactName: initial?.contactName || "",
    businessName: initial?.businessName || "",
    phone: initial?.phone || "",
    email: initial?.email || "",
    source: initial?.source || "WEBSITE",
    requestedService: initial?.requestedService || "",
    details: initial?.details || "",
    assignedToId: initial?.assignedToId || "",
    followUpDate: initial?.followUpDate ? String(initial.followUpDate).slice(0, 10) : "",
    status: initial?.status || "NEW",
    notes: initial?.notes || "",
  });

  useEffect(() => {
    query<any>("lookups").then((data) => {
      setUsers(data.users || []);
      setServices(data.services || []);
      if (!initial && session?.user?.id) setForm((current) => ({ ...current, assignedToId: current.assignedToId || session.user.id }));
    }).catch(() => undefined);
  }, [initial, session?.user?.id]);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!form.phone.trim() && !form.email.trim()) {
      setError("Enter a phone number or email address.");
      return;
    }
    setSaving(true);
    try {
      const lead = await mutate<{ id: string }>("lead.save", { ...form, status: initial ? form.status : "NEW" });
      router.push(`/leads/${lead.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save lead.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <PageHeader title={initial ? "Edit lead" : "New Lead"} backHref="/leads" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Contact information">
        <Field label="Contact name" required><input className={inputClass} placeholder="Enter customer name" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} required /></Field>
        <Field label="Phone number"><input className={inputClass} placeholder="09..." value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
        <Field label="Business name"><input className={inputClass} placeholder="Optional" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} /></Field>
        <Field label="Email"><input className={inputClass} placeholder="Optional" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
      </FormSection>
      <FormSection title="Inquiry information">
        <Field label="Lead source" required><select className={inputClass} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>{LEAD_SOURCES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></Field>
        <Field label="Requested service">
          <select className={inputClass} value={customService ? "CUSTOM" : form.requestedService} onChange={(e) => {
            if (e.target.value === "CUSTOM") { setCustomService(true); setForm({ ...form, requestedService: "" }); }
            else { setCustomService(false); setForm({ ...form, requestedService: e.target.value }); }
          }}>
            <option value="">Select or describe service</option>
            {services.map((service) => <option key={service.id} value={service.name}>{service.name}</option>)}
            <option value="CUSTOM">Describe a custom request</option>
          </select>
        </Field>
        {customService ? <Field label="Custom request"><input className={inputClass} placeholder="Select or describe service" value={form.requestedService} onChange={(e) => setForm({ ...form, requestedService: e.target.value })} /></Field> : null}
        <Field label="Assigned to"><select className={inputClass} value={form.assignedToId} onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}><option value="">Current employee</option>{users.map((user) => <option key={user.id} value={user.id}>{user.firstName} {user.lastName || ""}</option>)}</select></Field>
        <Field label="Follow-up date"><input type="date" className={inputClass} value={form.followUpDate} onChange={(e) => setForm({ ...form, followUpDate: e.target.value })} /></Field>
        {initial ? <Field label="Status"><select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{LEAD_STATUSES.filter((item) => item !== "CONVERTED").map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></Field> : null}
        {initial && form.status === "LOST" ? <Field label="Close reason" required><input className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} required /></Field> : null}
        <Field label="Inquiry details"><textarea className={inputClass} placeholder="What does the customer need?" value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} /></Field>
      </FormSection>
      <FormActions>
        <button type="button" className={buttonSecondary} onClick={() => router.push("/leads")}>Cancel</button>
        <button className={buttonPrimary} disabled={saving}>{saving ? "Saving..." : "Save Lead"}</button>
      </FormActions>
    </form>
  );
}
