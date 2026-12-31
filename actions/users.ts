"use server";

import { revalidatePath } from "next/cache";
import { sql, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { inviteCodes, roles, users } from "@/lib/db/schema";
import { can, requirePerm, requireUser, type SessionUser } from "@/lib/auth";
import { generateInviteCode, generatePassword, hashPassword } from "@/lib/password";
import { toText } from "@/lib/validation";
import { logAudit, clientIp } from "@/lib/audit";

const USERNAME_RE = /^[A-Za-z0-9_]{2,32}$/;

// ---------- 用户 ----------

export type CreateUserState = { error?: string; created?: { username: string; password: string } };

export async function createUserAction(_prev: CreateUserState | undefined, formData: FormData): Promise<CreateUserState> {
  const admin = await requirePerm("user:create");

  const username = toText(formData.get("username")).trim();
  const customPassword = toText(formData.get("password")).trim();
  const password = customPassword || generatePassword(10);
  const roleId = Number.parseInt(toText(formData.get("roleId")), 10);
  const passwordMin = 6;

  if (!USERNAME_RE.test(username)) return { error: "username" };
  if (password.length < passwordMin) return { error: "passwordShort" };
  if (password.length > 72) return { error: "passwordLong" };

  const role = db.select({ id: roles.id, key: roles.key }).from(roles).where(eq(roles.id, roleId)).get();
  if (!role) return { error: "role" };
  // 只有 owner 能创建 owner
  if (role.key === "owner" && !admin.isOwner) return { error: "role" };

  const exists = db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
    .get();
  if (exists) return { error: "exists" };

  db.insert(users)
    .values({
      username,
      passwordHash: hashPassword(password),
      roleId,
      status: "active",
      createdAt: new Date().toISOString(),
    })
    .run();

  logAudit({ actorId: admin.id, action: "user.create", target: username, meta: { role: role.key }, ip: await clientIp() });
  revalidatePath("/admin/users");
  return { created: { username, password } };
}

export async function generatePasswordAction(): Promise<string> {
  const user = await requireUser();
  if (!can(user, "user:create")) throw new Error("forbidden");
  return generatePassword(10);
}

export type EditUserState = { error?: string; ok?: boolean };

export async function updateUserAction(
  userId: number,
  _prev: EditUserState | undefined,
  formData: FormData,
): Promise<EditUserState> {
  const admin = await requirePerm("user:edit");
  const target = db
    .select({ id: users.id, username: users.username, roleId: users.roleId, status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!target) return { error: "notfound" };

  // 不能编辑 owner，除非自己是 owner
  const targetRole = db.select({ key: roles.key }).from(roles).where(eq(roles.id, target.roleId)).get();
  if (targetRole?.key === "owner" && !admin.isOwner) return { error: "forbidden" };
  if (target.id === admin.id && formData.get("roleId") && formData.get("roleId") !== String(admin.roleId)) {
    return { error: "selfRole" };
  }

  const displayName = toText(formData.get("displayName")).trim().slice(0, 32) || null;
  const email = toText(formData.get("email")).trim().slice(0, 120) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "email" };
  const roleId = Number.parseInt(toText(formData.get("roleId")), 10);
  const newRole = db.select({ id: roles.id, key: roles.key }).from(roles).where(eq(roles.id, roleId)).get();
  if (!newRole) return { error: "role" };
  if (newRole.key === "owner" && !admin.isOwner) return { error: "role" };
  const newPassword = toText(formData.get("password"));
  if (newPassword && (newPassword.length < 6 || newPassword.length > 72)) return { error: "passwordShort" };

  const patch: Partial<typeof users.$inferInsert> = { displayName, email, roleId };
  if (newPassword) patch.passwordHash = hashPassword(newPassword);

  db.update(users).set(patch).where(eq(users.id, userId)).run();
  logAudit({ actorId: admin.id, action: "user.edit", target: target.username, meta: { role: newRole.key, passwordReset: !!newPassword } });
  revalidatePath("/admin/users");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function toggleUserStatusAction(userId: number): Promise<EditUserState> {
  const admin = await requirePerm("user:suspend");
  if (userId === admin.id) return { error: "self" };

  const target = db
    .select({ id: users.id, username: users.username, status: users.status, roleId: users.roleId })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!target) return { error: "notfound" };
  const targetRole = db.select({ key: roles.key }).from(roles).where(eq(roles.id, target.roleId)).get();
  if (targetRole?.key === "owner") return { error: "owner" };

  const next = target.status === "active" ? "suspended" : "active";
  db.update(users).set({ status: next }).where(eq(users.id, userId)).run();
  logAudit({ actorId: admin.id, action: next === "suspended" ? "user.suspend" : "user.activate", target: target.username });
  revalidatePath("/admin/users");
  return { ok: true };
}

// ---------- 密令 ----------

export type InviteCodeState = { error?: string; created?: string };

export async function createInviteCodeAction(_prev: InviteCodeState | undefined, formData: FormData): Promise<InviteCodeState> {
  await requirePerm("invite:create");

  const note = toText(formData.get("note")).trim().slice(0, 50);
  const maxUsesRaw = toText(formData.get("maxUses")).trim();
  let maxUses: number | null = null;
  if (maxUsesRaw) {
    const n = Number.parseInt(maxUsesRaw, 10);
    if (!Number.isInteger(n) || n < 1 || n > 999) return { error: "uses" };
    maxUses = n;
  }
  const roleId = Number.parseInt(toText(formData.get("roleId")), 10);
  const role = db.select({ id: roles.id, key: roles.key }).from(roles).where(eq(roles.id, roleId)).get();
  if (!role) return { error: "role" };
  if (role.key === "owner") return { error: "role" };

  const admin = await requireUser();
  const code = generateInviteCode();
  db.insert(inviteCodes)
    .values({
      code,
      maxUses,
      usedCount: 0,
      roleId,
      note: note || null,
      createdBy: admin.id,
      createdAt: new Date().toISOString(),
    })
    .run();

  logAudit({ actorId: admin.id, action: "invite.create", target: code, meta: { maxUses, role: role.key } });
  revalidatePath("/admin/users");
  return { created: code };
}

export async function deleteInviteCodeAction(id: number): Promise<EditUserState> {
  const admin = await requirePerm("invite:delete");
  db.delete(inviteCodes).where(eq(inviteCodes.id, id)).run();
  logAudit({ actorId: admin.id, action: "invite.delete", target: `#${id}` });
  revalidatePath("/admin/users");
  return { ok: true };
}

// ---------- 角色 ----------

export async function updateRoleAction(
  roleId: number,
  _prev: EditUserState | undefined,
  formData: FormData,
): Promise<EditUserState> {
  const admin = await requirePerm("role:edit");
  const role = db.select().from(roles).where(eq(roles.id, roleId)).get();
  if (!role) return { error: "notfound" };
  if (role.key === "owner" && !admin.isOwner) return { error: "forbidden" };

  const name = toText(formData.get("name")).trim().slice(0, 32);
  const description = toText(formData.get("description")).trim().slice(0, 120) || null;
  if (!name) return { error: "name" };
  const perms = formData.getAll("permissions").map((v) => toText(v)).filter(Boolean);

  db.update(roles).set({ name, description, permissions: JSON.stringify(perms) }).where(eq(roles.id, roleId)).run();
  logAudit({ actorId: admin.id, action: "role.edit", target: role.key, meta: { permissions: perms.length } });
  revalidatePath("/admin/roles");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function createRoleAction(_prev: EditUserState | undefined, formData: FormData): Promise<EditUserState> {
  const admin = await requirePerm("role:edit");
  const name = toText(formData.get("name")).trim().slice(0, 32);
  const key = toText(formData.get("key")).trim().toLowerCase().slice(0, 32);
  const description = toText(formData.get("description")).trim().slice(0, 120) || null;
  if (!name || !/^[a-z][a-z0-9_]{1,31}$/.test(key)) return { error: "name" };

  const exists = db.select({ id: roles.id }).from(roles).where(eq(roles.key, key)).get();
  if (exists) return { error: "exists" };

  db.insert(roles)
    .values({ key, name, description, permissions: "[]", isSystem: false, createdAt: new Date().toISOString() })
    .run();
  logAudit({ actorId: admin.id, action: "role.edit", target: key, meta: { created: true } });
  revalidatePath("/admin/roles");
  return { ok: true };
}

export async function deleteRoleAction(roleId: number): Promise<EditUserState> {
  const admin = await requirePerm("role:edit");
  const role = db.select().from(roles).where(eq(roles.id, roleId)).get();
  if (!role) return { error: "notfound" };
  if (role.isSystem) return { error: "system" };
  const members = db.select({ id: users.id }).from(users).where(eq(users.roleId, roleId)).all();
  if (members.length) return { error: "inUse" };

  db.delete(roles).where(eq(roles.id, roleId)).run();
  logAudit({ actorId: admin.id, action: "role.edit", target: role.key, meta: { deleted: true } });
  revalidatePath("/admin/roles");
  return { ok: true };
}
