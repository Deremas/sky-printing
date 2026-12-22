"use client";

import { useCallback, useEffect, useState } from "react";
import { query } from "@/lib/client/api";

export function useResource<T>(resource: string, params: Record<string, string> = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(params);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await query<T>(resource, params));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load data.");
    } finally {
      setLoading(false);
    }
  }, [resource, key]);

  useEffect(() => { reload(); }, [reload]);
  return { data, error, loading, reload, setError };
}
