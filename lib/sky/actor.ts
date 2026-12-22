import { prisma } from "@/lib/prisma";
import type { PermissionKey } from "@/lib/sky/permission-catalog";

export type Actor = {
  id: string;
  name: string;
  username: string;
  role: string;
  permissions: string[];
  department: string | null;
};

export function actorName(user: { firstName: string; lastName?: string | null; username: string }) {
  return [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username;
}

export async function loadActor(userId: string): Promise<Actor | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      roleRecord: { include: { permissions: { include: { permission: true } } } },
      permissions: { include: { permission: true } },
    },
  });
  if (!user || !user.isActive) return null;

  const isAdmin = user.role === "ADMIN";
  const rolePermissions = user.roleRecord?.permissions.map((entry) => entry.permission.key) || [];
  const userPermissions = user.permissions.map((entry) => entry.permission.key);
  const all = isAdmin ? (await prisma.permission.findMany({ select: { key: true } })).map((entry) => entry.key) : [];

  return {
    id: user.id,
    name: actorName(user),
    username: user.username,
    role: isAdmin ? "Super Admin" : user.roleRecord?.name || user.role,
    permissions: isAdmin ? all : Array.from(new Set([...rolePermissions, ...userPermissions])),
    department: user.department,
  };
}

export function can(actor: Actor, key: PermissionKey | string) {
  return actor.role === "Super Admin" || actor.permissions.includes(key);
}

export function assertCan(actor: Actor, key: PermissionKey | string) {
  if (!can(actor, key)) throw new Error("You do not have permission to perform this action.");
}

export async function requireActor(): Promise<Actor> {
  const { getServerSession } = await import("next-auth");
  const { authOptions } = await import("@/lib/auth");
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) throw new Error("You must be signed in.");
  const actor = await loadActor(userId);
  if (!actor) throw new Error("This account is inactive or no longer available.");
  return actor;
}

export async function requirePermission(key: PermissionKey | string): Promise<Actor> {
  const actor = await requireActor();
  assertCan(actor, key);
  return actor;
}
