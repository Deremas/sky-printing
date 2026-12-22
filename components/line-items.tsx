"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Card, buttonSecondary } from "@/components/ui";

export const materialLineGrid = "grid-cols-[320px_120px_120px_96px_40px]";
export const purchaseLineGrid = "grid-cols-[320px_104px_120px_140px_140px_40px]";
export const orderLineGrid = "grid-cols-[280px_220px_120px_140px_140px_40px]";
export const receiveLineGrid = "grid-cols-[280px_120px_96px_120px]";

export const materialLineMinWidth = 728;
export const purchaseLineMinWidth = 904;
export const orderLineMinWidth = 980;
export const receiveLineMinWidth = 640;

export function newLineId() {
  return crypto.randomUUID();
}

export function revealInvalidField(target: EventTarget | null) {
  if (target instanceof HTMLElement) {
    target.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

export function LineItemSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="min-w-0 max-w-full space-y-3">
      <div>
        <h2 className="font-medium">{title}</h2>
        {description ? <p className="text-sm text-muted mt-1">{description}</p> : null}
      </div>
      {children}
    </Card>
  );
}

export function LineItemScrollArea({
  label,
  minWidth,
  children,
}: {
  label: string;
  minWidth: number;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setOverflow(node.scrollWidth > node.clientWidth + 1);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [minWidth]);

  return (
    <div className="min-w-0 max-w-full">
      {overflow ? <p className="mb-2 text-xs text-muted">Scroll horizontally to view all fields.</p> : null}
      <div
        ref={ref}
        className="line-scroll w-full min-w-0 overflow-x-auto pb-2"
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        <div className="space-y-2" style={{ width: "max-content", minWidth }}>
          {children}
        </div>
      </div>
    </div>
  );
}

export function LineItemGrid({
  columns,
  children,
  header = false,
}: {
  columns: string;
  children: React.ReactNode;
  header?: boolean;
}) {
  return (
    <div className={`grid items-center gap-2 ${columns} ${header ? "text-xs text-muted" : ""}`}>
      {children}
    </div>
  );
}

export function AddLineButton({
  onClick,
  label = "Add line",
}: {
  onClick: () => void;
  label?: string;
}) {
  return (
    <div className="mt-3 flex justify-end">
      <button type="button" className={buttonSecondary} onClick={onClick}>
        <Plus className="h-4 w-4" />
        {label}
      </button>
    </div>
  );
}
