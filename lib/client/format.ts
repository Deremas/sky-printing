import { label } from "@/lib/sky/labels";

export function money(value: unknown) {
  return `${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ETB`;
}

export function qty(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("en-US", { maximumFractionDigits: 4 });
}

export function qtyWithUnit(value: unknown, unit?: string | null) {
  const formatted = qty(value);
  if (formatted === "—") return "—";
  const unitName = String(unit || "").trim();
  return unitName ? `${formatted} ${unitName}` : formatted;
}

export function plainQty(value: unknown) {
  return String(value ?? "").replace(/,/g, "").trim();
}

type UnitRef = { id?: string; shortName?: string; name?: string } | null | undefined;

export type QuantityItem = {
  id?: string;
  baseUnitId?: string;
  purchaseUnitId?: string;
  usageUnitId?: string;
  balance?: unknown;
  baseUnit?: UnitRef;
  purchaseUnit?: UnitRef;
  usageUnit?: UnitRef;
  conversions?: Array<{ fromUnitId: string; toUnitId: string; factor: unknown }>;
};

export function conversionFactor(item: QuantityItem | null | undefined, unitId: string) {
  if (!item || !unitId) return null;
  if (unitId === item.baseUnitId) return 1;
  const conversion = (item.conversions || []).find((row) => row.fromUnitId === unitId && row.toUnitId === item.baseUnitId);
  const factor = Number(conversion?.factor);
  return Number.isFinite(factor) && factor > 0 ? factor : null;
}

export function quantityInUnit(baseQuantity: unknown, item: QuantityItem | null | undefined, unitId: string) {
  const factor = conversionFactor(item, unitId);
  if (factor == null) return null;
  if (baseQuantity === null || baseQuantity === undefined || baseQuantity === "") return null;
  const base = Number(baseQuantity);
  if (!Number.isFinite(base)) return null;
  return base / factor;
}

export function unitShortName(item: QuantityItem | null | undefined, unitId?: string) {
  if (!item) return "";
  if (unitId && (unitId === item.usageUnitId || unitId === item.usageUnit?.id)) return item.usageUnit?.shortName || "";
  if (unitId && (unitId === item.purchaseUnitId || unitId === item.purchaseUnit?.id)) return item.purchaseUnit?.shortName || "";
  if (!unitId || unitId === item.baseUnitId) return item.baseUnit?.shortName || "";
  return item.baseUnit?.shortName || item.usageUnit?.shortName || "";
}

export function preferredIssueUnit(item: QuantityItem | null | undefined) {
  if (!item) return { unitId: "", shortName: "" };
  const usageId = item.usageUnitId || item.usageUnit?.id || "";
  if (usageId && conversionFactor(item, usageId) != null) {
    return { unitId: usageId, shortName: unitShortName(item, usageId) };
  }
  return { unitId: item.baseUnitId || "", shortName: item.baseUnit?.shortName || "" };
}

export function preferredPurchaseUnit(item: QuantityItem | null | undefined) {
  if (!item) return { unitId: "", shortName: "" };
  const purchaseId = item.purchaseUnitId || item.purchaseUnit?.id || "";
  if (purchaseId && conversionFactor(item, purchaseId) != null) {
    return { unitId: purchaseId, shortName: unitShortName(item, purchaseId) };
  }
  return { unitId: item.baseUnitId || "", shortName: item.baseUnit?.shortName || "" };
}

export function date(value: unknown) {
  if (!value) return "—";
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function dateTime(value: unknown) {
  if (!value) return "—";
  const parsed = new Date(String(value));
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export { label };
