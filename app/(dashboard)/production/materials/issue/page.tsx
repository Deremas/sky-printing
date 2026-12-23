"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { preferredIssueUnit, quantityInUnit } from "@/lib/client/format";
import { Field, FormActions, FormSection, ItemSelect, LineAction, PageHeader, QtyInput, QtyValue, UnitValue, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { AddLineButton, LineItemGrid, LineItemScrollArea, LineItemSection, materialLineGrid, materialLineMinWidth, newLineId, revealInvalidField } from "@/components/line-items";

const emptyLine = () => ({ id: newLineId(), itemId: "", quantity: "1", unitId: "" });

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
  const [lines, setLines] = useState([emptyLine()]);
  useEffect(() => {
    query<any>("production").then((data) => setJobs(data.rows || [])).catch((err) => setError(err instanceof Error ? err.message : "Unable to load production jobs."));
    query<any>("lookups").then((data) => setItems(data.items || [])).catch((err) => setError(err instanceof Error ? err.message : "Unable to load stock items."));
  }, []);
  return (
    <form className="min-w-0 space-y-4" onInvalid={(event) => revealInvalidField(event.target)} onSubmit={async (event) => {
      event.preventDefault();
      try {
        await mutate("production.issue", { productionJobId: jobId, lines: lines.map(({ itemId, quantity, unitId }) => ({ itemId, quantity, unitId })) });
        router.push("/production/materials");
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to issue materials."); }
    }}>
      <PageHeader title="Issue materials to production" backHref="/production/materials" />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Production job">
        <Field label="Production job" required><select className={inputClass} value={jobId} onChange={(e) => setJobId(e.target.value)} required><option value="">Select job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.reference}</option>)}</select></Field>
      </FormSection>
      <LineItemSection title="Material lines">
        <LineItemScrollArea label="Material lines" minWidth={materialLineMinWidth}>
          <LineItemGrid columns={materialLineGrid} header>
            <span>Item</span>
            <span className="text-right">Quantity</span>
            <span className="text-right">Available</span>
            <span className="pl-2">Unit</span>
            <span className="sr-only">Actions</span>
          </LineItemGrid>
          {lines.map((line, index) => {
            const item = items.find((entry) => entry.id === line.itemId);
            const unit = preferredIssueUnit(item);
            const available = item ? quantityInUnit(item.balance, item, line.unitId || unit.unitId) : null;
            return (
              <LineItemGrid key={line.id} columns={materialLineGrid}>
                <ItemSelect
                  value={line.itemId}
                  items={items}
                  onChange={(itemId) => {
                    const next = [...lines];
                    const selected = items.find((entry) => entry.id === itemId);
                    const selectedUnit = preferredIssueUnit(selected);
                    next[index] = { ...line, itemId, unitId: selectedUnit.unitId };
                    setLines(next);
                  }}
                />
                <QtyInput value={line.quantity} onChange={(quantity) => { const next = [...lines]; next[index] = { ...line, quantity }; setLines(next); }} />
                <QtyValue value={item ? available : null} />
                <UnitValue value={item ? (unit.shortName || item.baseUnit?.shortName) : ""} />
                <LineAction
                  first={index === 0}
                  onClear={() => { const next = [...lines]; next[0] = { ...emptyLine(), id: lines[0].id }; setLines(next); }}
                  onRemove={() => setLines(lines.filter((_, lineIndex) => lineIndex !== index))}
                />
              </LineItemGrid>
            );
          })}
        </LineItemScrollArea>
        <AddLineButton onClick={() => setLines([...lines, emptyLine()])} />
      </LineItemSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/production/materials")}>Cancel</button><button className={buttonPrimary}>Issue materials</button></FormActions>
    </form>
  );
}
