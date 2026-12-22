"use client";

import { useState } from "react";
import { uploadFile } from "@/lib/client/api";
import { buttonSecondary, Card } from "@/components/ui";

export function Attachments({
  entityType,
  entityId,
  files,
  onUploaded,
}: {
  entityType: string;
  entityId: string;
  files: Array<{ id: string; fileName: string; mimeType: string }>;
  onUploaded?: () => void;
}) {
  const [error, setError] = useState("");
  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      await uploadFile(entityType, entityId, file);
      setError("");
      onUploaded?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    }
  }
  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium">Attachments</h2>
        <label className={buttonSecondary}>
          Upload file
          <input type="file" className="hidden" onChange={onChange} />
        </label>
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      {files.length === 0 ? <p className="text-sm text-muted">No files attached yet.</p> : files.map((file) => (
        <a key={file.id} className="block text-sm underline" href={`/api/sky/files/${file.id}`} target="_blank" rel="noreferrer">{file.fileName}</a>
      ))}
    </Card>
  );
}
