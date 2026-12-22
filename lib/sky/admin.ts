import bcrypt from "bcryptjs";
import type { Actor } from "@/lib/sky/actor";
import { writeAudit } from "@/lib/sky/audit";
import { runSerializable } from "@/lib/sky/tx";
import { DEFAULT_SETTINGS } from "@/lib/sky/settings";

export async function saveUser(actor: Actor, input: {
  id?: string;
  firstName: string;
  lastName?: string;
  phone?: string;
  username: string;
  password?: string;
  roleId: string;
  department?: string;
  isActive?: boolean;
}) {
  if (!input.firstName.trim() || !input.username.trim()) throw new Error("Name and username are required.");
  return runSerializable(async (tx) => {
    const role = await tx.role.findUnique({ where: { id: input.roleId } });
    if (!role) throw new Error("Select a valid role.");
    if (input.id) {
      const data: Record<string, unknown> = {
        firstName: input.firstName.trim(),
        lastName: input.lastName || null,
        phone: input.phone || null,
        username: input.username.trim().toLowerCase(),
        role: role.name === "Super Admin" ? "ADMIN" : role.name,
        roleId: role.id,
        department: input.department || null,
        isActive: input.isActive ?? true,
      };
      if (input.password) {
        if (input.password.length < 4) throw new Error("A password of at least 4 characters is required.");
        data.passwordHash = await bcrypt.hash(input.password, 10);
      }
      const user = await tx.user.update({ where: { id: input.id }, data });
      await writeAudit(tx, actor, { action: "UPDATE", module: "Administration", entityType: "User", entityId: user.id });
      return user;
    }
    if (!input.password || input.password.length < 4) throw new Error("A password of at least 4 characters is required.");
    const user = await tx.user.create({
      data: {
        firstName: input.firstName.trim(),
        lastName: input.lastName || null,
        phone: input.phone || null,
        username: input.username.trim().toLowerCase(),
        passwordHash: await bcrypt.hash(input.password, 10),
        role: role.name === "Super Admin" ? "ADMIN" : role.name,
        roleId: role.id,
        department: input.department || null,
      },
    });
    await writeAudit(tx, actor, { action: "CREATE", module: "Administration", entityType: "User", entityId: user.id });
    return user;
  });
}

export async function saveRole(actor: Actor, input: { id?: string; name: string; description?: string; permissionKeys: string[] }) {
  if (!input.name.trim()) throw new Error("Role name is required.");
  return runSerializable(async (tx) => {
    const role = input.id
      ? await tx.role.update({ where: { id: input.id }, data: { name: input.name.trim(), description: input.description || null } })
      : await tx.role.create({ data: { name: input.name.trim(), description: input.description || null } });
    await tx.rolePermission.deleteMany({ where: { roleId: role.id } });
    const permissions = await tx.permission.findMany({ where: { key: { in: input.permissionKeys } } });
    if (permissions.length) {
      await tx.rolePermission.createMany({
        data: permissions.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
      });
    }
    await writeAudit(tx, actor, { action: input.id ? "UPDATE" : "CREATE", module: "Administration", entityType: "Role", entityId: role.id });
    return role;
  });
}

export async function saveSettings(actor: Actor, values: Record<string, string>) {
  const allowed = new Set(Object.keys(DEFAULT_SETTINGS).concat(["businessLogo"]));
  return runSerializable(async (tx) => {
    for (const [key, value] of Object.entries(values)) {
      if (!allowed.has(key)) continue;
      await tx.setting.upsert({
        where: { key },
        update: { value },
        create: { key, value },
      });
    }
    await writeAudit(tx, actor, { action: "UPDATE", module: "Settings", entityType: "Setting" });
  });
}
