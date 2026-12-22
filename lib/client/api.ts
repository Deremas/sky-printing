export async function query<T>(resource: string, params: Record<string, string> = {}) {
  const search = new URLSearchParams({ resource, ...params });
  const response = await fetch(`/api/sky/query?${search.toString()}`, { cache: "no-store" });
  const body = await response.json();
  if (!response.ok || !body.ok) throw new Error(body.error || "Unable to load data.");
  return body.data as T;
}

export async function mutate<T>(action: string, payload: Record<string, unknown> = {}) {
  const response = await fetch("/api/sky/mutate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, payload }),
  });
  const body = await response.json();
  if (!response.ok || !body.ok) throw new Error(body.error || "Unable to save.");
  return body.data as T;
}

export { money, qty, qtyWithUnit, plainQty, date, dateTime, label } from "@/lib/client/format";

export async function uploadFile(entityType: string, entityId: string, file: File) {
  const body = new FormData();
  body.set("entityType", entityType);
  body.set("entityId", entityId);
  body.set("file", file);
  const response = await fetch("/api/sky/files", { method: "POST", body });
  const payload = await response.json();
  if (!response.ok || !payload.ok) throw new Error(payload.error || "Unable to upload file.");
  return payload.data;
}
