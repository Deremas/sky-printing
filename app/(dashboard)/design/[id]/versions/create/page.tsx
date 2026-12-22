"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { mutate, uploadFile } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

export default function CreateDesignVersionPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try {
        const version = await mutate<{ id: string }>("design.submit", { jobId: id, notes });
        if (file) await uploadFile("DesignVersion", version.id, file);
        router.push(`/design/${id}`);
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to submit version."); }
    }}>
      <PageHeader title="Upload design version" backHref={`/design/${id}`} />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Version">
        <Field label="Notes"><textarea className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <Field label="Artwork file"><input type="file" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push(`/design/${id}`)}>Cancel</button><button className={buttonPrimary}>Submit for Approval</button></FormActions>
    </form>
  );
}
