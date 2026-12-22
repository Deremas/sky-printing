"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { preferredIssueUnit, quantityInUnit } from "@/lib/client/format";
import { Field, FormActions, FormSection, ItemSelect, LineAction, PageHeader, QtyInput, QtyValue, UnitValue, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

const emptyLine = { itemId: "", quantity: "1", unitId: "" };

export default function IssueMaterialsPage() {
  return <Suspense fallback={<p>Loading...</p>}><Form /></Suspense>;
}

function Form() {
  const router = useRouter();
  const search = useSearchParams();
  const [jobs, setJobs] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [jobId, setJobId] = useState(search.get("jobId") || "");
  const [lines, setLines] = useState([{ ...emptyLine }]);
  useEffect(() => {
    query<any>("production").then((data) => setJobs(data.rows || [])).catch((err) => setError(err instanceof Error ? err.message : "Unable to load production jobs."));
    query<any>("lookups").then((data) => setItems(data.items || [])).catch((err) => setError(err instanceof Error ? err.message : "Unable to load stock items."));
  }, []);
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      try {
        await mutate("production.issue", { productionJobId: jobId, lines });
        router.push("/production/materials");
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to issue materials."); }
    }}>
      <PageHeader title="Issue materials to production" backHref="/production/materials" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Production job">
        <Field label="Production job" required><select className={inputClass} value={jobId} onChange={(e) => setJobId(e.target.value)} required><option value="">Select job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.reference}</option>)}</select></Field>
      </FormSection>
      <FormSection title="Material lines">
        <div className="md:col-span-2 space-y-2">
          <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_5.5rem_2.5rem] gap-3 text-xs text-muted">
            <span>Item</span>
            <span className="text-right">Quantity</span>
            <span className="text-right">Available</span>
            <span>Unit</span>
            <span className="sr-only">Action</span>
          </div>
          {lines.map((line, index) => {
            const item = items.find((entry) => entry.id === line.itemId);
            const unit = preferredIssueUnit(item);
            const available = item ? quantityInUnit(item.balance, item, line.unitId || unit.unitId) : null;
            return (
              <div key={index} className="grid gap-3 md:grid-cols-[minmax(0,1fr)_7.5rem_7.5rem_5.5rem_2.5rem] md:items-center">
                <ItemSelect
                  value={line.itemId}
                  items={items}
                  onChange={(itemId) => {
                    const next = [...lines];
                    const selected = items.find((entry) => entry.id === itemId);
                    const selectedUnit = preferredIssueUnit(selected);
                    next[index] = { itemId, quantity: line.quantity, unitId: selectedUnit.unitId };
                    setLines(next);
                  }}
                />
                <div>
                  <span className="mb-1 block text-xs text-muted md:hidden">Quantity</span>
                  <QtyInput value={line.quantity} onChange={(quantity) => { const next = [...lines]; next[index] = { ...line, quantity }; setLines(next); }} />
                </div>
                <div>
                  <span className="mb-1 block text-xs text-muted md:hidden">Available</span>
                  <QtyValue value={item ? available : null} />
                </div>
                <div>
                  <span className="mb-1 block text-xs text-muted md:hidden">Unit</span>
                  <UnitValue value={item ? (unit.shortName || item.baseUnit?.shortName) : ""} />
                </div>
                <div className="flex justify-end md:block">
                  <LineAction
                    first={index === 0}
                    onClear={() => { const next = [...lines]; next[0] = { ...emptyLine }; setLines(next); }}
                    onRemove={() => setLines(lines.filter((_, lineIndex) => lineIndex !== index))}
                  />
                </div>
              </div>
            );
          })}
          <div className="flex justify-end">
            <button type="button" className={buttonSecondary} onClick={() => setLines([...lines, { ...emptyLine }])}>Add line</button>
          </div>
        </div>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/production/materials")}>Cancel</button><button className={buttonPrimary}>Issue materials</button></FormActions>
    </form>
  );
}
