import { requirePermission } from "@/lib/sky/actor";
import { saveAttachment } from "@/lib/sky/files";
import { jsonError, jsonOk, serialize } from "@/lib/sky/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const actor = await requirePermission("files.manage");
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new Error("Select a file to upload.");
    const bytes = Buffer.from(await file.arrayBuffer());
    const attachment = await saveAttachment(actor, {
      entityType: String(form.get("entityType") || ""),
      entityId: String(form.get("entityId") || ""),
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      bytes,
    });
    return jsonOk(serialize(attachment));
  } catch (error) {
    return jsonError(error);
  }
}
