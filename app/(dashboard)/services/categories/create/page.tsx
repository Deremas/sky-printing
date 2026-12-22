"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { mutate } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
export default function CreateServiceCategoryPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try { await mutate("serviceCategory.save", { name, description }); router.push("/services"); } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); }
    }}>
      <PageHeader title="New service category" backHref="/services" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Category">
        <Field label="Name" required><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Description"><input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/services")}>Cancel</button><button className={buttonPrimary}>Save Category</button></FormActions>
    </form>
  );
}
