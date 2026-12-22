"use client";

export const filterControlClass = "min-w-0 w-full h-10 border border-line rounded-md px-3 bg-white text-sm";

export function FilterGrid({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="@container min-w-0">
      <div className={`filter-grid grid grid-cols-2 items-end gap-3 @min-[40rem]:grid-cols-3 @min-[56rem]:grid-cols-4 @min-[72rem]:grid-cols-5 @min-[88rem]:grid-cols-6 ${className}`}>
        {children}
      </div>
    </div>
  );
}

export function FilterField({
  label,
  span = 1,
  children,
}: {
  label: string;
  span?: 1 | 2;
  children: React.ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${span === 2 ? "col-span-2" : ""}`}>
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  );
}

export function FilterActions({ children }: { children: React.ReactNode }) {
  return <div className="col-span-2 flex min-w-0 items-end gap-2">{children}</div>;
}

export function matchesQuery(query: string, ...values: Array<unknown>) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return values.some((value) => String(value ?? "").toLowerCase().includes(needle));
}
