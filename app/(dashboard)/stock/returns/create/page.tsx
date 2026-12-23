"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { mutate, query } from "@/lib/client/api";
import { Field, FormActions, FormSection, PageHeader, QtyInput, QtyValue, UnitValue, buttonPrimary, buttonSecondary, inputClass } from "@/components/ui";
import { LineItemGrid, LineItemScrollArea, LineItemSection, returnLineGrid, returnLineMinWidth, revealInvalidField } from "@/components/line-items";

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
    <form className="min-w-0 space-y-4" onInvalid={(event) => revealInvalidField(event.target)} onSubmit={async (event) => {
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
      </FormSection>
      <LineItemSection title="Return quantities">
        <LineItemScrollArea label="Return quantities" minWidth={returnLineMinWidth}>
          <LineItemGrid columns={returnLineGrid} header>
            <span className="text-right">Issued</span>
            <span className="text-right">Already returned</span>
            <span className="text-right">Remaining</span>
            <span className="text-right">Return quantity</span>
            <span className="pl-2">Unit</span>
          </LineItemGrid>
          <LineItemGrid columns={returnLineGrid}>
            <QtyValue value={issue ? issue.issuedBase : null} />
            <QtyValue value={issue ? issue.returnedBase : null} />
            <QtyValue value={issue ? remaining : null} />
            <QtyInput value={returned} onChange={setReturned} required />
            <UnitValue value={issue ? unit : ""} />
          </LineItemGrid>
        </LineItemScrollArea>
      </LineItemSection>
      <FormActions><button type="button" className={buttonSecondary} onClick={() => router.push("/stock/returns")}>Cancel</button><button className={buttonPrimary}>Post return</button></FormActions>
    </form>
  );
}
