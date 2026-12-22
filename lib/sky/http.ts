import { NextResponse } from "next/server";

export function jsonOk(data: unknown, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(error: unknown, status = 400) {
  const message = error instanceof Error ? error.message : "Request failed.";
  const unauthorized = /signed in|inactive|permission/i.test(message);
  return NextResponse.json({ ok: false, error: message }, { status: unauthorized ? 403 : status });
}

export function serialize<T>(value: T): T {
  return JSON.parse(JSON.stringify(value, (_key, current) => {
    if (current && typeof current === "object" && typeof current.toFixed === "function" && current.constructor?.name === "Decimal") {
      return current.toString();
    }
    return current;
  }));
}
