import { requireActor } from "@/lib/sky/actor";
import { jsonError, jsonOk, serialize } from "@/lib/sky/http";
import { mutate } from "@/lib/sky/mutate";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const actor = await requireActor();
    const body = await request.json();
    const action = String(body?.action || "");
    const payload = (body?.payload || {}) as Record<string, unknown>;
    const result = await mutate(actor, action, payload);
    return jsonOk(serialize(result));
  } catch (error) {
    return jsonError(error);
  }
}
