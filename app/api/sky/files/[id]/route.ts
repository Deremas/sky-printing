import { requireActor, can } from "@/lib/sky/actor";
import { readAttachment } from "@/lib/sky/files";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireActor();
    if (!can(actor, "files.manage") && !can(actor, "orders.view") && !can(actor, "design.view") && !can(actor, "payments.view")) {
      return new Response("Forbidden", { status: 403 });
    }
    const { id } = await context.params;
    const { attachment, bytes } = await readAttachment(id);
    return new Response(bytes, {
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Disposition": `attachment; filename="${attachment.fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
