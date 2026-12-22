"use client";
import { useEffect, useState } from "react";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, inputClass } from "@/components/ui";
import { ADVANCE_PRESETS, APPROVAL_POLICIES, label } from "@/lib/sky/labels";

const SECTIONS = [
  { title: "Business Information", keys: ["businessName", "businessAddress", "businessPhone", "businessEmail", "currency"] },
  { title: "Payment Defaults", keys: ["defaultAdvancePreset", "requirePaymentVerification"] },
  { title: "Workflow Configuration", keys: ["defaultApprovalPolicy"] },
  { title: "Notification Preferences", keys: ["notifyLowStock"] },
  { title: "File Configuration", keys: ["maxUploadMb"] },
  { title: "Document Numbering", keys: ["orderPrefix"] },
];

export default function SettingsPage() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  useEffect(() => { query<any>("lookups").then((data) => { const map: Record<string, string> = {}; for (const row of data.settings || []) map[row.key] = row.value; setValues(map); }); }, []);
  return (
    <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await mutate("settings.save", values); setMessage("Settings saved."); } catch (err) { setMessage(err instanceof Error ? err.message : "Unable to save."); } }}>
      <PageHeader title="Settings" description="Only settings with backend support are shown." />
      {message ? <p className="text-sm">{message}</p> : null}
      {SECTIONS.map((section) => (
        <FormSection key={section.title} title={section.title}>
          {section.keys.map((key) => (
            <Field key={key} label={key.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase())}>
              {key === "defaultAdvancePreset" ? (
                <select className={inputClass} value={values[key] || ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })}>{ADVANCE_PRESETS.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select>
              ) : key === "defaultApprovalPolicy" ? (
                <select className={inputClass} value={values[key] || ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })}>{APPROVAL_POLICIES.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select>
              ) : key === "requirePaymentVerification" || key === "notifyLowStock" ? (
                <select className={inputClass} value={values[key] || ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })}><option value="true">Yes</option><option value="false">No</option></select>
              ) : (
                <input className={inputClass} value={values[key] || ""} onChange={(e) => setValues({ ...values, [key]: e.target.value })} />
              )}
            </Field>
          ))}
        </FormSection>
      ))}
      <FormActions><button className={buttonPrimary}>Save settings</button></FormActions>
    </form>
  );
}
