"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    const message = `${error?.message || ""} ${error?.digest || ""}`;
    if (!/Loading chunk|ChunkLoadError|Failed to fetch/i.test(message)) return;
    const key = "sky-printing-chunk-reload";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    window.location.reload();
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "Lexend, sans-serif", background: "#f7f6f3", color: "#1c1917" }}>
        <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 420, background: "#fff", border: "1px solid #e7e5e4", borderRadius: 16, padding: 24 }}>
            <h1 style={{ fontSize: 20, margin: 0 }}>This page could not load</h1>
            <p style={{ color: "#78716c", marginTop: 8 }}>Reload to try again. If this continues, restart the app after a complete build.</p>
            <button
              type="button"
              onClick={() => retry()}
              style={{ marginTop: 16, background: "#27272a", color: "#fff", border: 0, borderRadius: 8, padding: "8px 14px" }}
            >
              Reload
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
