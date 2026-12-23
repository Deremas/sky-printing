"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { label } from "@/lib/sky/labels";
import { FilterGrid, filterControlClass } from "@/components/filters";
import { qty } from "@/lib/client/format";
import { formatNumericDraft } from "@/lib/utils";

export const inputClass = "w-full min-w-0 border border-line rounded-md px-3 py-2 bg-white text-sm";
export const qtyInputClass = `${inputClass} text-right tabular-nums`;
export const buttonPrimary = "inline-flex items-center justify-center gap-1.5 bg-zinc-800 text-white rounded-md px-3.5 py-2 text-sm font-medium disabled:opacity-60";
export const buttonSecondary = "inline-flex items-center justify-center gap-1.5 border border-line rounded-md px-3.5 py-2 text-sm bg-white hover:bg-zinc-50";
export { filterControlClass };

export function PageHeader({
  title,
  description,
  actions,
  backHref,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  backHref?: string;
}) {
  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight min-w-0">{title}</h1>
        {actions || backHref ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {actions}
            {backHref ? (
              <Link href={backHref} className={buttonSecondary}>
                Back
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
      {description ? <p className="text-sm text-muted mt-1 max-w-3xl">{description}</p> : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`min-w-0 bg-panel border border-line rounded-lg p-4 ${className}`}>{children}</div>;
}

const STATUS_TONES: Record<string, string> = {
  NEW: "bg-sky-50 text-sky-800",
  DRAFT: "bg-zinc-100 text-zinc-700",
  AWAITING_ADVANCE: "bg-amber-50 text-amber-800",
  IN_PROGRESS: "bg-blue-50 text-blue-800",
  READY: "bg-emerald-50 text-emerald-800",
  COMPLETED: "bg-emerald-50 text-emerald-800",
  CANCELLED: "bg-red-50 text-red-800",
  APPROVED: "bg-emerald-50 text-emerald-800",
  AWAITING_APPROVAL: "bg-amber-50 text-amber-800",
  REVISION_REQUIRED: "bg-orange-50 text-orange-800",
  FULLY_PAID: "bg-emerald-50 text-emerald-800",
  PARTIALLY_PAID: "bg-amber-50 text-amber-800",
  PARTIAL: "bg-amber-50 text-amber-800",
  PAID: "bg-emerald-50 text-emerald-800",
  RECEIVED: "bg-emerald-50 text-emerald-800",
  UNPAID: "bg-red-50 text-red-800",
  OK: "bg-emerald-50 text-emerald-800",
  IN_STOCK: "bg-emerald-50 text-emerald-800",
  LOW: "bg-amber-50 text-amber-800",
  LOW_STOCK: "bg-amber-50 text-amber-800",
  OUT: "bg-red-50 text-red-800",
  OUT_OF_STOCK: "bg-red-50 text-red-800",
  STORED: "bg-emerald-50 text-emerald-800",
  INCOMING: "bg-amber-50 text-amber-800",
  Active: "bg-emerald-50 text-emerald-800",
  Inactive: "bg-zinc-100 text-zinc-600",
};

export function Status({ value }: { value: string }) {
  const tone = STATUS_TONES[value] || "bg-zinc-100 text-zinc-700";
  return <span className={`inline-flex px-2 py-0.5 rounded-md text-xs font-medium ${tone}`}>{label(value)}</span>;
}

export function Field({
  label: fieldLabel,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="text-ink font-medium">
        {fieldLabel}
        {required ? <span className="text-red-700"> *</span> : null}
      </span>
      <div className="mt-1">{children}</div>
      {hint ? <p className="text-xs text-muted mt-1">{hint}</p> : null}
      {error ? <p className="text-xs text-red-700 mt-1">{error}</p> : null}
    </label>
  );
}

export function QtyInput({
  value,
  onChange,
  placeholder,
  required,
  name,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  name?: string;
}) {
  const raw = String(value ?? "").replace(/,/g, "");
  return (
    <input
      name={name}
      required={required}
      inputMode="decimal"
      className={qtyInputClass}
      placeholder={placeholder}
      value={raw === "" ? "" : formatNumericDraft(raw)}
      onChange={(event) => {
        const next = event.target.value.replace(/,/g, "");
        if (next === "" || /^\d*\.?\d*$/.test(next)) onChange(next);
      }}
    />
  );
}

export function QtyValue({ value }: { value: unknown }) {
  return <span className="flex min-h-10 items-center justify-end text-sm tabular-nums">{qty(value)}</span>;
}

export function UnitValue({ value }: { value?: string | null }) {
  return <span className="flex min-h-10 items-center pl-2 text-sm">{value || "—"}</span>;
}

export function ItemSelect({
  value,
  onChange,
  items,
  placeholder = "Select item",
}: {
  value: string;
  onChange: (value: string) => void;
  items: Array<{ id: string; name: string; code?: string }>;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownStyle, setDropdownStyle] = useState<React.CSSProperties>({});
  const selected = items.find((item) => item.id === value);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items;
    return items.filter((item) => `${item.code || ""} ${item.name}`.toLowerCase().includes(needle));
  }, [items, query]);

  const updatePosition = () => {
    if (!wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const width = Math.max(rect.width, 280);
    const left = Math.min(Math.max(8, rect.left), Math.max(8, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const openUp = spaceBelow < 180 && rect.top > spaceBelow;
    const maxHeight = Math.min(280, Math.max(140, openUp ? rect.top - 12 : spaceBelow));
    setDropdownStyle({
      position: "fixed",
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
      left,
      width,
      maxHeight,
      zIndex: 80,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!wrapperRef.current?.contains(target) && !dropdownRef.current?.contains(target)) setOpen(false);
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  return (
    <div ref={wrapperRef} className="relative min-w-0">
      <button
        type="button"
        className={`${inputClass} flex items-center justify-between gap-2 text-left`}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={selected ? selected.name : placeholder}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={`min-w-0 truncate ${selected ? "" : "text-muted"}`}>{selected ? selected.name : placeholder}</span>
        <span className="text-muted">▾</span>
      </button>
      {open && typeof document !== "undefined" ? createPortal(
        <div
          ref={dropdownRef}
          style={dropdownStyle}
          className="flex flex-col overflow-hidden rounded-md border border-line bg-white shadow-lg"
        >
          <div className="border-b border-line p-2">
            <input
              autoFocus
              className={inputClass}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search..."
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto py-1" role="listbox">
            {filtered.length === 0 ? <p className="px-3 py-2 text-sm text-muted">No matching items.</p> : filtered.map((item) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={item.id === value}
                title={item.name}
                className={`block w-full px-3 py-2 text-left text-sm hover:bg-zinc-50 ${item.id === value ? "bg-zinc-100" : ""}`}
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                  setQuery("");
                }}
              >
                <span className="block truncate">{item.name}</span>
                {item.code ? <span className="block text-xs text-muted">{item.code}</span> : null}
              </button>
            ))}
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

export function LineAction({ first, onClear, onRemove }: { first: boolean; onClear: () => void; onRemove: () => void }) {
  return (
    <button
      type="button"
      className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50 hover:text-red-700"
      onClick={first ? onClear : onRemove}
      aria-label={first ? "Clear line" : "Remove line"}
      title={first ? "Clear line" : "Remove line"}
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="px-4 py-10 text-center">
      <p className="font-medium">{title}</p>
      {description ? <p className="text-sm text-muted mt-1">{description}</p> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label: text = "Loading records..." }: { label?: string }) {
  return <p className="text-sm text-muted py-8 text-center">{text}</p>;
}

export function ErrorState({ message }: { message: string }) {
  return <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-md px-3 py-2">{message}</p>;
}

export function FormSection({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="font-medium">{title}</h2>
        {description ? <p className="text-sm text-muted mt-1">{description}</p> : null}
      </div>
      <div className="grid md:grid-cols-2 gap-4">{children}</div>
    </Card>
  );
}

export function FormActions({ children }: { children: React.ReactNode }) {
  return <div className="flex justify-end gap-2 pt-2">{children}</div>;
}

export function Tabs({ tabs, value, onChange }: { tabs: string[]; value: string; onChange: (tab: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          className={`px-3 py-1.5 rounded-md text-sm ${value === tab ? "bg-zinc-800 text-white" : "bg-white border border-line"}`}
          onClick={() => onChange(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-muted border-t border-line">
      <span>Showing {from}–{to} of {total} records</span>
      <div className="flex gap-2">
        <button className={buttonSecondary} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button className={buttonSecondary} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

export function DataTable({
  columns,
  rows,
  emptyTitle,
  emptyDescription,
  emptyAction,
  loading,
}: {
  columns: Array<{ key: string; header: string; align?: "left" | "right"; render?: (row: any) => React.ReactNode }>;
  rows: any[];
  emptyTitle: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  loading?: boolean;
}) {
  return (
    <div className="bg-panel border border-line rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 text-left text-muted">
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={`px-3 py-2 font-medium whitespace-nowrap ${column.align === "right" ? "text-right" : ""}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={columns.length}><LoadingState /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={columns.length}><EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} /></td></tr>
            ) : rows.map((row) => (
              <tr key={row.id || row.reference || JSON.stringify(row)} className="border-t border-line align-top">
                {columns.map((column) => (
                  <td key={column.key} className={`px-3 py-2 ${column.align === "right" ? "text-right tabular-nums" : ""}`}>
                    {column.render ? column.render(row) : String(row[column.key] ?? "—")}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="mb-3"><FilterGrid>{children}</FilterGrid></div>;
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="col-span-2 block min-w-0">
      <span className="mb-1 block text-xs font-medium text-muted">Search</span>
      <input className={filterControlClass} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function DetailGrid({ items }: { items: Array<{ label: string; value: React.ReactNode }> }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {items.map((item) => (
        <Card key={item.label}>
          <p className="text-xs text-muted">{item.label}</p>
          <div className="mt-1 text-sm font-medium">{item.value ?? "—"}</div>
        </Card>
      ))}
    </div>
  );
}

export function Timeline({ items }: { items: Array<{ label: string; done: boolean; detail?: string }> }) {
  return (
    <ol className="space-y-2">
      {items.map((item) => (
        <li key={item.label} className="flex gap-3 text-sm">
          <span className={`mt-1 w-2.5 h-2.5 rounded-full ${item.done ? "bg-emerald-600" : "bg-zinc-300"}`} />
          <div>
            <p className={item.done ? "font-medium" : "text-muted"}>{item.label}</p>
            {item.detail ? <p className="text-xs text-muted">{item.detail}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
