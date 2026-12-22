import type { Prisma } from "@/lib/generated/prisma/client";
import type { Actor } from "@/lib/sky/actor";

export async function writeAudit(
  tx: Prisma.TransactionClient,
  actor: Actor,
  input: {
    action: string;
    module: string;
    entityType?: string;
    entityId?: string;
    reason?: string;
    oldData?: Prisma.InputJsonValue;
    newData?: Prisma.InputJsonValue;
  },
) {
  await tx.auditLog.create({
    data: {
      userId: actor.id,
      actorName: actor.name,
      action: input.action,
      module: input.module,
      entityType: input.entityType,
      entityId: input.entityId,
      reason: input.reason,
      oldData: input.oldData,
      newData: input.newData,
    },
  });
}
