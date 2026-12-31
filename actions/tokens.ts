"use server";

import { revalidatePath } from "next/cache";
import { sql, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiTokens, roles, users } from "@/lib/db/schema";
import { requirePerm, getCurrentUser } from "@/lib/auth";
import { hashPassword, generatePassword } from "@/lib/password";
import { toText } from "@/lib/validation";
import { logAudit, clientIp } from "@/lib/audit";
import { generateToken, hashToken, TOKEN_SCOPES, type TokenScope } from "@/lib/tokens";

// ---------- AI 账号 ----------

export type CreateBotState = { error?: string; created?: { username: string; password: string } };

export async function createBotAction(_prev: CreateBotState | undefined, formData: FormData): Promise<CreateBotState> {
  const admin = await requirePerm("user:create");

  const username = toText(formData.get("username")).trim();
  const displayName = toText(formData.get("displayName")).trim().slice(0, 32);
  const avatarIcon = toText(formData.get("avatarIcon")).trim().slice(0, 40) || null;
  const description = toText(formData.get("description")).trim().slice(0, 120) || null;
  const roleId = Number.parseInt(toText(formData.get("roleId")), 10);
  const password = toText(formData.get("password")).trim() || generatePassword(16);

  if (!/^[A-Za-z0-9_-]{2,32}$/.test(username)) return { error: "username" };
  if (password.length < 6 || password.length > 72) return { error: "password" };
  const role = db.select({ id: roles.id, key: roles.key }).from(roles).where(eq(roles.id, roleId)).get();
  if (!role) return { error: "role" };
  if (role.key === "owner") return { error: "role" };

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
      displayName: displayName || null,
      avatarIcon,
      description,
      kind: "bot",
      roleId,
      status: "active",
      createdAt: new Date().toISOString(),
    })
    .run();

  logAudit({ actorId: admin.id, action: "bot.create", target: username, meta: { role: role.key, avatarIcon }, ip: await clientIp() });
  revalidatePath("/admin/users");
  revalidatePath("/admin/tokens");
  return { created: { username, password } };
}

// ---------- Token ----------

export type CreateTokenState = { error?: string; created?: { token: string; name: string } };

export async function createTokenAction(_prev: CreateTokenState | undefined, formData: FormData): Promise<CreateTokenState> {
  const admin = await requirePerm("user:create");
  const userId = Number.parseInt(toText(formData.get("userId")), 10);
  const name = toText(formData.get("name")).trim().slice(0, 40) || "default";
  const expiresDays = Number.parseInt(toText(formData.get("expiresDays")), 10);
  const scopes = formData
    .getAll("scopes")
    .map((v) => toText(v))
    .filter((s): s is TokenScope => s in TOKEN_SCOPES);

  const target = db
    .select({ id: users.id, username: users.username, kind: users.kind, status: users.status })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!target) return { error: "notfound" };
  if (target.status !== "active") return { error: "suspended" };

  // AI 账号任何人都能给它建 token（只要有 user:create）；给真人建 token 只能是 owner 或者本人
  if (target.kind !== "bot" && !admin.isOwner && admin.id !== target.id) return { error: "forbidden" };

  let expiresAt: string | null = null;
  if (Number.isFinite(expiresDays) && expiresDays > 0) {
    if (expiresDays > 3650) return { error: "expires" };
    expiresAt = new Date(Date.now() + expiresDays * 86_400_000).toISOString();
  }

  const token = generateToken();
  db.insert(apiTokens)
    .values({
      tokenHash: hashToken(token),
      prefix: token.slice(0, 12),
      name,
      userId,
      scopes: JSON.stringify(scopes.length ? scopes : ["issue:read", "issue:write", "comment:write"]),
      expiresAt,
      createdAt: new Date().toISOString(),
    })
    .run();

  logAudit({ actorId: admin.id, action: "token.create", target: `${target.username}/${name}`, meta: { scopes, expiresAt }, ip: await clientIp() });
  revalidatePath("/admin/tokens");
  revalidatePath("/account/tokens");
  // 明文只在这里返回一次
  return { created: { token, name } };
}

export async function revokeTokenAction(tokenId: number): Promise<{ ok?: boolean; error?: string }> {
  const me = await getCurrentUser();
  if (!me) return { error: "unauthorized" };

  const row = db.select().from(apiTokens).where(eq(apiTokens.id, tokenId)).get();
  if (!row) return { error: "notfound" };

  const isOwner = me.isOwner;
  const canManageUsers = me.permissions.has("user:create");
  if (!isOwner && !canManageUsers && row.userId !== me.id) return { error: "forbidden" };

  db.update(apiTokens).set({ revokedAt: new Date().toISOString() }).where(eq(apiTokens.id, tokenId)).run();
  logAudit({ actorId: me.id, action: "token.revoke", target: row.name });
  revalidatePath("/admin/tokens");
  revalidatePath("/account/tokens");
  return { ok: true };
}

// 给真人自己建 token（在自己的设置页）
export async function createMyTokenAction(_prev: CreateTokenState | undefined, formData: FormData): Promise<CreateTokenState> {
  const me = await getCurrentUser();
  if (!me || me.viaToken) return { error: "unauthorized" };
  const fd = new FormData();
  fd.set("userId", String(me.id));
  fd.set("name", toText(formData.get("name")));
  fd.set("expiresDays", toText(formData.get("expiresDays")));
  for (const s of formData.getAll("scopes")) fd.append("scopes", s);
  // 复用 createTokenAction 的逻辑，但权限检查改成"本人"
  const name = toText(fd.get("name")).trim().slice(0, 40) || "default";
  const expiresDays = Number.parseInt(toText(fd.get("expiresDays")), 10);
  const scopes = fd
    .getAll("scopes")
    .map((v) => toText(v))
    .filter((s): s is TokenScope => s in TOKEN_SCOPES);
  let expiresAt: string | null = null;
  if (Number.isFinite(expiresDays) && expiresDays > 0) {
    expiresAt = new Date(Date.now() + Math.min(expiresDays, 3650) * 86_400_000).toISOString();
  }
  const token = generateToken();
  db.insert(apiTokens)
    .values({
      tokenHash: hashToken(token),
      prefix: token.slice(0, 12),
      name,
      userId: me.id,
      scopes: JSON.stringify(scopes.length ? scopes : ["issue:read", "issue:write", "comment:write"]),
      expiresAt,
      createdAt: new Date().toISOString(),
    })
    .run();
  logAudit({ actorId: me.id, action: "token.create", target: `${me.username}/${name}`, meta: { self: true, scopes, expiresAt } });
  revalidatePath("/account/tokens");
  revalidatePath("/admin/tokens");
  return { created: { token, name } };
}
