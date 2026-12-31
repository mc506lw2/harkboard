import fs from "node:fs";
import path from "node:path";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { db, dataDir } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { parsePermissions, type PermissionKey } from "@/lib/permissions";
import { verifyBearerToken, type TokenScope } from "@/lib/tokens";

const COOKIE_NAME = "nexus_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionUser = {
  id: number;
  username: string;
  displayName: string | null;
  avatarUploadId: string | null;
  avatarIcon: string | null;
  kind: "human" | "bot";
  status: "active" | "suspended";
  roleId: number;
  roleKey: string;
  roleName: string;
  isOwner: boolean;
  permissions: Set<PermissionKey>;
  // 通过 Bearer Token 访问时才有：Token 的 scope 收一道
  viaToken: boolean;
  tokenScopes: Set<TokenScope> | null;
};

function sessionSecret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const file = path.join(dataDir(), ".secret");
  try {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (existing) return existing;
  } catch {
    // 还没生成过
  }
  fs.mkdirSync(dataDir(), { recursive: true });
  const secret = randomBytes(32).toString("hex");
  try {
    fs.writeFileSync(file, secret, { flag: "wx", mode: 0o600 });
    return secret;
  } catch {
    return fs.readFileSync(file, "utf8").trim();
  }
}

function sign(userId: number, expSeconds: number): string {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: expSeconds })).toString("base64url");
  const sig = createHmac("sha256", sessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

function verify(token: string): number | null {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", sessionSecret()).update(payload).digest();
  let given: Buffer;
  try {
    given = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid?: unknown; exp?: unknown };
    if (typeof data.uid !== "number" || typeof data.exp !== "number") return null;
    if (data.exp * 1000 < Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export async function createSessionCookie(userId: number): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS;
  const h = await headers();
  const proto = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim();
  const store = await cookies();
  store.set(COOKIE_NAME, sign(userId, exp), {
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
}

const USER_SELECT = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatarUploadId: users.avatarUploadId,
  avatarIcon: users.avatarIcon,
  kind: users.kind,
  status: users.status,
  roleId: users.roleId,
};

export async function getCurrentUser(): Promise<SessionUser | null> {
  // 1. 先看 Authorization: Bearer
  try {
    const h = await headers();
    const auth = h.get("authorization");
    if (auth?.startsWith("Bearer ")) {
      const payload = verifyBearerToken(auth.slice(7));
      if (!payload) return null;
      const row = db
        .select({
          ...USER_SELECT,
          roleKey: sql<string>`(select key from roles where roles.id = ${users.roleId})`,
          roleName: sql<string>`(select name from roles where roles.id = ${users.roleId})`,
          rolePerms: sql<string>`(select permissions from roles where roles.id = ${users.roleId})`,
        })
        .from(users)
        .where(eq(users.id, payload.userId))
        .get();
      if (!row || row.status !== "active") return null;
      return {
        id: row.id,
        username: row.username,
        displayName: row.displayName,
        avatarUploadId: row.avatarUploadId,
        avatarIcon: row.avatarIcon,
        kind: row.kind,
        status: row.status,
        roleId: row.roleId,
        roleKey: row.roleKey,
        roleName: row.roleName,
        isOwner: row.roleKey === "owner",
        permissions: parsePermissions(row.rolePerms),
        viaToken: true,
        tokenScopes: payload.scopes,
      };
    }
  } catch {
    // 非请求上下文
  }

  // 2. 再看 cookie
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const uid = verify(token);
  if (!uid) return null;

  const row = db
    .select({
      ...USER_SELECT,
      roleKey: sql<string>`(select key from roles where roles.id = ${users.roleId})`,
      roleName: sql<string>`(select name from roles where roles.id = ${users.roleId})`,
      rolePerms: sql<string>`(select permissions from roles where roles.id = ${users.roleId})`,
    })
    .from(users)
    .where(eq(users.id, uid))
    .get();
  if (!row) return null;
  if (row.status === "suspended") return null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    avatarUploadId: row.avatarUploadId,
    avatarIcon: row.avatarIcon,
    kind: row.kind,
    status: row.status,
    roleId: row.roleId,
    roleKey: row.roleKey,
    roleName: row.roleName,
    isOwner: row.roleKey === "owner",
    permissions: parsePermissions(row.rolePerms),
    viaToken: false,
    tokenScopes: null,
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export function can(user: SessionUser | null, perm: PermissionKey): boolean {
  if (!user) return false;
  // Token 访问时，还要过 scope 这一道
  if (user.viaToken && user.tokenScopes) {
    const scopeMap: Partial<Record<PermissionKey, TokenScope>> = {
      "issue:view": "issue:read",
      "issue:create": "issue:write",
      "issue:comment": "comment:write",
      "issue:comment.internal": "comment:write",
      "issue:edit.own": "issue:write",
      "issue:edit.any": "issue:write",
      "user:view": "user:read",
    };
    const required = scopeMap[perm];
    if (required && !user.tokenScopes.has(required)) return false;
  }
  return user.isOwner || user.permissions.has(perm);
}

export async function requirePerm(perm: PermissionKey): Promise<SessionUser> {
  const user = await requireUser();
  if (!can(user, perm)) redirect("/issues");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  return requirePerm("user:view");
}

// Server Action 用的：不跳转，返回 null
export async function getActor(): Promise<SessionUser | null> {
  return getCurrentUser();
}
