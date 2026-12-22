"use client";

export default function DashboardError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div className="bg-white border border-line rounded-lg p-6 max-w-lg">
      <h1 className="text-lg font-semibold">This page could not load</h1>
      <p className="text-sm text-muted mt-2">{error.message || "Reload to try again."}</p>
      <button type="button" className="mt-4 bg-zinc-800 text-white rounded-md px-3.5 py-2 text-sm" onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
