import type { Prisma } from "@/lib/generated/prisma/client";

export async function nextReference(tx: Prisma.TransactionClient, key: string, fallbackPrefix: string) {
  const counter = await tx.documentCounter.upsert({
    where: { key },
    update: { nextValue: { increment: 1 } },
    create: { key, prefix: fallbackPrefix, nextValue: 2 },
  });
  const value = counter.nextValue === 2 && counter.prefix === fallbackPrefix ? 1 : counter.nextValue - 1;
  return `${counter.prefix}-${String(value).padStart(4, "0")}`;
}
