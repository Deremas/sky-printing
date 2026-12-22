"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate, qty, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, QtyInput, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";

export default function CreateStockReturnPage() {
  const router = useRouter();
  const [issues, setIssues] = useState<any[]>([]);
  const [issueId, setIssueId] = useState("");
  const [returned, setReturned] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { query<any>("issues").then((data) => setIssues(data.rows || [])); }, []);
  const issue = issues.find((row) => row.id === issueId);
  const remaining = issue ? Number(issue.issuedBase) - Number(issue.consumedBase) - Number(issue.wastedBase) - Number(issue.returnedBase) : null;
  const unit = issue?.item?.baseUnit?.shortName || "";
  return (
    <form className="space-y-4" onSubmit={async (event) => {
      event.preventDefault();
      if (!issue) return;
      try {
        await mutate("production.reconcile", {
          issueId: issue.id,
          consumed: issue.consumedBase,
          wasted: issue.wastedBase,
          returned: Number(issue.returnedBase) + Number(returned),
        });
        router.push("/stock/returns");
      } catch (err) { setError(err instanceof Error ? err.message : "Unable to post return."); }
    }}>
      <PageHeader title="Record stock return" backHref="/stock/returns" description="Returns increase stock only for the unused quantity still outstanding on the original issue." />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FormSection title="Original issue">
        <Field label="Stock issue" required>
          <select className={inputClass} value={issueId} onChange={(e) => setIssueId(e.target.value)} required>
            <option value="">Select issue</option>
            {issues.map((row) => <option key={row.id} value={row.id}>{row.reference} · {row.item?.name || "Item"}</option>)}
          </select>
        </Field>
        <Field label="Issued"><span className="flex min-h-10 items-center text-sm tabular-nums">{issue ? qty(issue.issuedBase) : "—"}</span></Field>
        <Field label="Already returned"><span className="flex min-h-10 items-center text-sm tabular-nums">{issue ? qty(issue.returnedBase) : "—"}</span></Field>
        <Field label="Remaining eligible"><span className="flex min-h-10 items-center text-sm tabular-nums">{issue ? qty(remaining) : "—"}</span></Field>
        <Field label="Unit"><span className="flex min-h-10 items-center text-sm">{issue ? (unit || "—") : "—"}</span></Field>
        <Field label="Return quantity" required><QtyInput value={returned} onChange={setReturned} required /></Field>
      </FormSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/returns")}>Cancel</button><button className={buttonPrimary}>Post return</button></FormActions>
    </form>
  );
}
