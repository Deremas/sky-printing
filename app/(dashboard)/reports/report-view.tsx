"use client";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FileSpreadsheet, FileText, Printer, RotateCcw } from "lucide-react";
import { query } from "@/lib/client/api";
import { Card, DataTable, PageHeader, Status, buttonSecondary } from "@/components/ui";
import { FilterActions, FilterField, FilterGrid, filterControlClass } from "@/components/filters";
import { filtersForReport, type ReportFilterKey } from "@/lib/sky/report-filters";
import { label } from "@/lib/sky/labels";

const FILTER_LABELS: Record<ReportFilterKey, string> = {
  from: "From date",
  to: "To date",
  q: "Search",
  supplierId: "Supplier",
  itemId: "Item",
  customerId: "Customer",
  categoryId: "Category",
  serviceId: "Service",
  shelfId: "Shelf",
  employeeId: "Assigned employee",
  designerId: "Designer",
  status: "Status",
  source: "Lead source",
  paymentStatus: "Payment status",
  receiptStatus: "Receipt status",
  stockStatus: "Stock status",
  movementType: "Movement type",
  paymentMethod: "Payment method",
  fulfillmentMethod: "Fulfillment method",
  customerType: "Customer type",
};

const STATUS_OPTIONS: Record<string, Array<[string, string]>> = {
  leads: [["NEW", "New"], ["CONTACTED", "Contacted"], ["QUALIFIED", "In discussion"], ["CONVERTED", "Converted"], ["LOST", "Unsuccessful"]],
  "lead-conversion": [["NEW", "New"], ["CONTACTED", "Contacted"], ["QUALIFIED", "In discussion"], ["CONVERTED", "Converted"], ["LOST", "Unsuccessful"]],
  customers: [["ACTIVE", "Active"], ["INACTIVE", "Inactive"]],
  orders: [["AWAITING_ADVANCE", "Awaiting advance"], ["DESIGN", "Design"], ["PRODUCTION", "Production"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"]],
  "orders-by-status": [["AWAITING_ADVANCE", "Awaiting advance"], ["DESIGN", "Design"], ["PRODUCTION", "Production"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"]],
  "overdue-orders": [["AWAITING_ADVANCE", "Awaiting advance"], ["DESIGN", "Design"], ["PRODUCTION", "Production"]],
  "design-jobs": [["PENDING_ASSIGNMENT", "Awaiting assignment"], ["ASSIGNED", "Assigned"], ["IN_PROGRESS", "In progress"], ["AWAITING_APPROVAL", "Awaiting approval"], ["APPROVED", "Approved"]],
  "approval-history": [["APPROVED", "Approved"], ["REVISION", "Revision requested"], ["REJECTED", "Rejected"]],
  "production-orders": [["PENDING_REVIEW", "Pending review"], ["SCHEDULED", "Scheduled"], ["IN_PRODUCTION", "In production"], ["ON_HOLD", "On hold"], ["QUALITY_CHECK", "Quality check"], ["COMPLETED", "Completed"]],
  "production-progress": [["SCHEDULED", "Scheduled"], ["IN_PRODUCTION", "In production"], ["ON_HOLD", "On hold"], ["QUALITY_CHECK", "Quality check"]],
  "overdue-production": [["SCHEDULED", "Scheduled"], ["IN_PRODUCTION", "In production"], ["ON_HOLD", "On hold"], ["QUALITY_CHECK", "Quality check"]],
  collections: [["VERIFIED", "Verified"], ["PENDING", "Pending"]],
  "payment-reversals": [["REVERSED", "Reversed"]],
  pickups: [["COLLECTED", "Collected"], ["AWAITING", "Awaiting"]],
  deliveries: [["DISPATCHED", "Dispatched"], ["DELIVERED", "Delivered"], ["FAILED", "Failed"]],
};

function emptyFilters() {
  return {
    from: "", to: "", q: "", supplierId: "", itemId: "", customerId: "", categoryId: "", serviceId: "", shelfId: "",
    employeeId: "", designerId: "", status: "", source: "", paymentStatus: "", receiptStatus: "", stockStatus: "",
    movementType: "", paymentMethod: "", fulfillmentMethod: "", customerType: "",
  };
}

export function ReportView({ title, defaultReport, moduleHref }: { title: string; defaultReport: string; moduleHref: string }) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [catalog, setCatalog] = useState<any[]>([]);
  const [lookups, setLookups] = useState<any>({});
  const [reportId, setReportId] = useState(search.get("report") || defaultReport);
  const [filters, setFilters] = useState(() => ({ ...emptyFilters(), ...Object.fromEntries([...search.entries()].filter(([key]) => key !== "report")) }));
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const available = filtersForReport(reportId);
  const dateError = filters.from && filters.to && filters.from > filters.to ? "From date cannot be later than To date." : "";

  useEffect(() => { query<any[]>("reportCatalog").then(setCatalog).catch(() => undefined); }, []);
  useEffect(() => { query<any>("lookups").then(setLookups).catch(() => undefined); }, []);
  useEffect(() => {
    const params = new URLSearchParams();
    params.set("report", reportId);
    for (const key of available) if (filters[key as keyof typeof filters]) params.set(key, filters[key as keyof typeof filters]);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [reportId, filters, available, pathname, router]);
  useEffect(() => {
    if (dateError) {
      setError(dateError);
      setLoading(false);
      return;
    }
    setLoading(true);
    const params: Record<string, string> = { id: reportId };
    for (const key of available) if (filters[key as keyof typeof filters]) params[key] = filters[key as keyof typeof filters];
    query<any>("report", params).then((result) => { setData(result); setError(""); }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [reportId, filters, available, dateError]);

  const reports = catalog.flatMap((group) => group.href === moduleHref ? group.reports : []);
  const exportQuery = useMemo(() => {
    const params = new URLSearchParams({ id: reportId });
    for (const key of available) if (filters[key as keyof typeof filters]) params.set(key, filters[key as keyof typeof filters]);
    return params.toString();
  }, [reportId, filters, available]);

  function setFilter(key: string, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function optionsFor(key: ReportFilterKey): Array<[string, string]> {
    if (key === "supplierId") return (lookups.suppliers || []).map((row: any) => [row.id, row.name]);
    if (key === "itemId") return (lookups.items || []).map((row: any) => [row.id, `${row.code} · ${row.name}`]);
    if (key === "customerId") return (lookups.customers || []).map((row: any) => [row.id, row.name]);
    if (key === "categoryId") return (lookups.categories || []).map((row: any) => [row.id, row.name]);
    if (key === "serviceId") return (lookups.services || []).map((row: any) => [row.id, row.name]);
    if (key === "shelfId") return (lookups.shelves || []).map((row: any) => [row.id, row.name]);
    if (key === "employeeId" || key === "designerId") return (lookups.users || []).map((row: any) => [row.id, `${row.firstName} ${row.lastName || ""}`.trim()]);
    if (key === "source") return [["WEBSITE", "Website"], ["WALK_IN", "Walk-in"], ["PHONE", "Phone"], ["SOCIAL_MEDIA", "Social media"], ["REFERRAL", "Referral"], ["OTHER", "Other"]];
    if (key === "paymentStatus") return reportId.startsWith("purchase") || reportId === "supplier-history" || reportId === "purchases" || reportId === "purchases-by-supplier"
      ? [["UNPAID", "Unpaid"], ["PARTIAL", "Partially paid"], ["PAID", "Paid"]]
      : [["UNPAID", "Unpaid"], ["PARTIALLY_PAID", "Partially paid"], ["FULLY_PAID", "Fully paid"]];
    if (key === "receiptStatus") return [["PENDING", "Pending"], ["PARTIAL", "Partial"], ["RECEIVED", "Received"]];
    if (key === "stockStatus") return [["IN_STOCK", "In stock"], ["LOW_STOCK", "Low stock"], ["OUT_OF_STOCK", "Out of stock"]];
    if (key === "movementType") return [["PURCHASE_RECEIPT", "Purchase receipt"], ["OPENING", "Opening stock"], ["PRODUCTION_ISSUE", "Production issue"], ["STOCK_ISSUE", "Stock issue"], ["PRODUCTION_RETURN", "Production return"], ["ADJUSTMENT_IN", "Adjustment increase"], ["ADJUSTMENT_OUT", "Adjustment decrease"], ["WASTAGE", "Wastage"]];
    if (key === "paymentMethod") return [["CASH", "Cash"], ["BANK", "Bank"]];
    if (key === "fulfillmentMethod") return [["PICKUP", "Pickup"], ["DELIVERY", "Delivery"]];
    if (key === "customerType") return [["INDIVIDUAL", "Individual"], ["BUSINESS", "Business"]];
    if (key === "status") return STATUS_OPTIONS[reportId] || [];
    return [];
  }

  return (
    <div className="space-y-4 min-w-0">
      <PageHeader title={data?.title || title} backHref="/reports" actions={
        <>
          <a className={buttonSecondary} href={`/api/sky/export?${exportQuery}&format=xlsx`}><FileSpreadsheet className="w-4 h-4" /><span className="hidden sm:inline">Excel</span><span className="sr-only sm:hidden">Excel</span></a>
          <a className={buttonSecondary} href={`/api/sky/export?${exportQuery}&format=pdf`}><FileText className="w-4 h-4" /><span className="hidden sm:inline">PDF</span><span className="sr-only sm:hidden">PDF</span></a>
          <button type="button" className={buttonSecondary} onClick={() => window.print()}><Printer className="w-4 h-4" /><span className="hidden sm:inline">Print</span><span className="sr-only sm:hidden">Print</span></button>
        </>
      } />
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <FilterGrid>
        <FilterField label="Report type" span={2}>
          <select className={filterControlClass} value={reportId} onChange={(e) => { setReportId(e.target.value); setFilters(emptyFilters()); }}>
            {(reports.length ? reports : [{ id: reportId, title: reportId }]).map((report: any) => <option key={report.id} value={report.id}>{report.title}</option>)}
          </select>
        </FilterField>
        {available.includes("from") ? (
          <div className="col-span-2 grid min-w-0 grid-cols-2 gap-3">
            <FilterField label="From date">
              <input type="date" className={filterControlClass} value={filters.from} onChange={(e) => setFilter("from", e.target.value)} />
            </FilterField>
            <FilterField label="To date">
              <input type="date" className={filterControlClass} value={filters.to} onChange={(e) => setFilter("to", e.target.value)} />
            </FilterField>
          </div>
        ) : null}
        {available.filter((key) => key !== "q" && key !== "from" && key !== "to").map((key) => (
          <FilterField key={key} label={FILTER_LABELS[key]}>
            <select className={filterControlClass} value={filters[key]} onChange={(e) => setFilter(key, e.target.value)}>
              <option value="">{key === "supplierId" ? "All suppliers" : key === "itemId" ? "All items" : key === "customerId" ? "All customers" : "All"}</option>
              {optionsFor(key).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </FilterField>
        ))}
        <FilterActions>
          <button type="button" className={`${buttonSecondary} h-10`} onClick={() => setFilters(emptyFilters())}><RotateCcw className="w-4 h-4" /> Reset</button>
        </FilterActions>
      </FilterGrid>
      <p className="text-sm text-muted">{(data?.rows || []).length} records</p>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        {(data?.metrics || []).map((metric: any) => (
          <Card key={metric.label} className="p-3">
            <p className="text-xs text-muted">{metric.label}</p>
            <p className="font-medium mt-1">{metric.value}</p>
          </Card>
        ))}
      </div>
      <DataTable
        loading={loading}
        rows={(data?.rows || []).map((row: any, index: number) => ({ id: String(index), ...row }))}
        emptyTitle="No records match the selected filters."
        columns={(data?.columns || []).map((column: any) => ({
          key: column.key,
          header: column.header,
          align: column.align,
          render: column.kind === "status" ? (row: any) => <Status value={String(row[column.key] ?? "")} /> : undefined,
        }))}
      />
    </div>
  );
}
