"use client";
import Link from "next/link";
import { useResource } from "@/lib/client/hooks";
import { Card, PageHeader } from "@/components/ui";
export default function ReportsPage() {
  const { data, loading } = useResource<any[]>("reportCatalog");
  return (
    <div className="space-y-4">
      <PageHeader title="Reports" description="Module reports query live operational records. Confirmed order value is not cash collected." />
      {loading ? <p className="text-sm text-muted">Loading report directory...</p> : (data || []).map((group) => (
        <Card key={group.module}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-medium">{group.module}</h2>
            <Link className="text-sm underline" href={group.href}>Open module reports</Link>
          </div>
          <div className="grid md:grid-cols-2 gap-2">
            {group.reports.map((report: any) => <Link key={report.id} className="text-sm underline" href={`${group.href}?report=${report.id}`}>{report.title}</Link>)}
          </div>
        </Card>
      ))}
    </div>
  );
}
