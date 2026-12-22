import { mkdir, writeFile, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Actor } from "@/lib/sky/actor";
import { writeAudit } from "@/lib/sky/audit";
import { getSetting } from "@/lib/sky/settings";
import { runSerializable } from "@/lib/sky/tx";
import { prisma } from "@/lib/prisma";

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/zip",
  "application/postscript",
  "image/vnd.adobe.photoshop",
  "application/illustrator",
]);

function storageRoot() {
  return path.resolve(process.env.STORAGE_DIR || "./storage/private");
}

export async function saveAttachment(actor: Actor, input: {
  entityType: string;
  entityId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
}) {
  const maxMb = Number((await getSetting("maxUploadMb")) || process.env.MAX_UPLOAD_MB || 25);
  if (input.bytes.length > maxMb * 1024 * 1024) throw new Error(`File exceeds the ${maxMb} MB limit.`);
  if (!ALLOWED_TYPES.has(input.mimeType) && !input.fileName.toLowerCase().endsWith(".ai") && !input.fileName.toLowerCase().endsWith(".psd")) {
    throw new Error("This file type is not allowed.");
  }
  const storageKey = `${randomUUID()}${path.extname(input.fileName).slice(0, 12)}`;
  const root = storageRoot();
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, storageKey), input.bytes);

  return runSerializable(async (tx) => {
    const attachment = await tx.attachment.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        fileName: input.fileName.replace(/[^\w.\- ()]/g, "_"),
        mimeType: input.mimeType,
        sizeBytes: input.bytes.length,
        storageKey,
        uploadedById: actor.id,
      },
    });
    await writeAudit(tx, actor, {
      action: "UPLOAD",
      module: "Files",
      entityType: "Attachment",
      entityId: attachment.id,
      newData: { entityType: input.entityType, entityId: input.entityId, fileName: attachment.fileName },
    });
    return attachment;
  });
}

export async function readAttachment(id: string) {
  const attachment = await prisma.attachment.findUnique({ where: { id } });
  if (!attachment) throw new Error("File was not found.");
  const bytes = await readFile(path.join(storageRoot(), attachment.storageKey));
  return { attachment, bytes };
}

export async function deleteAttachment(actor: Actor, id: string) {
  const attachment = await prisma.attachment.findUnique({ where: { id } });
  if (!attachment) throw new Error("File was not found.");
  await prisma.attachment.delete({ where: { id } });
  await unlink(path.join(storageRoot(), attachment.storageKey)).catch(() => undefined);
  await runSerializable(async (tx) => {
    await writeAudit(tx, actor, { action: "DELETE", module: "Files", entityType: "Attachment", entityId: id });
  });
}
