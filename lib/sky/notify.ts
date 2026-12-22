import type { Prisma } from "@/lib/generated/prisma/client";

export async function notifyPermission(
  tx: Prisma.TransactionClient,
  permissionKey: string,
  event: {
    eventKey: string;
    eventType: string;
    title: string;
    body: string;
    href?: string;
    entityType?: string;
    entityId?: string;
  },
) {
  const users = await tx.user.findMany({
    where: {
      isActive: true,
      OR: [
        { role: "ADMIN" },
        { roleRecord: { permissions: { some: { permission: { key: permissionKey } } } } },
        { permissions: { some: { permission: { key: permissionKey } } } },
      ],
    },
    select: { id: true },
  });

  for (const user of users) {
    await tx.notification.upsert({
      where: { eventKey_userId: { eventKey: event.eventKey, userId: user.id } },
      update: {},
      create: {
        userId: user.id,
        eventKey: event.eventKey,
        eventType: event.eventType,
        title: event.title,
        body: event.body,
        href: event.href,
        entityType: event.entityType,
        entityId: event.entityId,
      },
    });
  }
}

export async function notifyUser(
  tx: Prisma.TransactionClient,
  userId: string,
  event: {
    eventKey: string;
    eventType: string;
    title: string;
    body: string;
    href?: string;
    entityType?: string;
    entityId?: string;
  },
) {
  await tx.notification.upsert({
    where: { eventKey_userId: { eventKey: event.eventKey, userId } },
    update: {},
    create: { userId, ...event },
  });
}
