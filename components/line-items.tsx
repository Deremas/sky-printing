"use client";

import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Card, buttonSecondary } from "@/components/ui";

export const materialLineGrid = "grid-cols-[minmax(0,320px)_minmax(0,120px)_minmax(0,120px)_minmax(0,96px)_minmax(0,40px)]";
export const purchaseLineGrid = "grid-cols-[minmax(0,320px)_minmax(0,104px)_minmax(0,120px)_minmax(0,140px)_minmax(0,140px)_minmax(0,40px)]";
export const orderLineGrid = "grid-cols-[minmax(0,280px)_minmax(0,220px)_minmax(0,120px)_minmax(0,140px)_minmax(0,140px)_minmax(0,40px)]";
export const receiveLineGrid = "grid-cols-[minmax(0,280px)_minmax(0,120px)_minmax(0,96px)_minmax(0,120px)]";
export const reconcileLineGrid = "grid-cols-[minmax(0,120px)_minmax(0,120px)_minmax(0,120px)_minmax(0,96px)]";
export const returnLineGrid = "grid-cols-[minmax(0,120px)_minmax(0,140px)_minmax(0,140px)_minmax(0,120px)_minmax(0,96px)]";
export const adjustmentLineGrid = "grid-cols-[minmax(0,320px)_minmax(0,120px)_minmax(0,120px)_minmax(0,96px)_minmax(0,140px)]";
export const openingLineGrid = "grid-cols-[minmax(0,320px)_minmax(0,120px)_minmax(0,96px)_minmax(0,140px)]";

export const materialLineMinWidth = 728;
export const purchaseLineMinWidth = 904;
export const orderLineMinWidth = 980;
export const receiveLineMinWidth = 640;
export const reconcileLineMinWidth = 480;
export const returnLineMinWidth = 648;
export const adjustmentLineMinWidth = 828;
export const openingLineMinWidth = 700;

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
        <div className="space-y-2" style={{ width: minWidth }}>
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
    <div className={`grid w-full items-center gap-2 [&>*]:min-w-0 [&>*]:max-w-full ${columns} ${header ? "text-xs font-medium text-muted [&>*]:whitespace-nowrap" : ""}`}>
      {children}
    </div>
  );
}

export function AddLineButton({
  onClick,
  label = "Add Line",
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
