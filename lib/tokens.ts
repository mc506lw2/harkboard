import { createHash, randomBytes } from "node:crypto";
import { and, eq, isNull, lt } from "drizzle-orm";
import { db } from "@/lib/db";
import { apiTokens, users } from "@/lib/db/schema";
import { TOKEN_SCOPES, type TokenScope } from "@/lib/token-scopes";

export { TOKEN_SCOPES, TOKEN_SCOPE_KEYS, DEFAULT_TOKEN_SCOPES, type TokenScope } from "@/lib/token-scopes";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// 生成明文 token：nxs_ + 40 位 base62
export function generateToken(): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(40);
  let body = "";
  for (let i = 0; i < 40; i++) body += alphabet[bytes[i] % alphabet.length];
  return `nxs_${body}`;
}

export function parseScopes(json: string): Set<TokenScope> {
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.filter((k): k is TokenScope => typeof k === "string" && k in TOKEN_SCOPES));
  } catch {
    return new Set();
  }
}

export type TokenPayload = {
  tokenId: number;
  userId: number;
  scopes: Set<TokenScope>;
};

// 校验 Bearer token。返回 null 表示无效/过期/已撤销。
export function verifyBearerToken(token: string): TokenPayload | null {
  const t = token.trim();
  if (!t.startsWith("nxs_") || t.length < 20) return null;
  const row = db
    .select({
      id: apiTokens.id,
      userId: apiTokens.userId,
      scopes: apiTokens.scopes,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      userStatus: users.status,
    })
    .from(apiTokens)
    .innerJoin(users, eq(apiTokens.userId, users.id))
    .where(and(eq(apiTokens.tokenHash, hashToken(t)), isNull(apiTokens.revokedAt)))
    .get();
  if (!row) return null;
  if (row.userStatus !== "active") return null;
  if (row.expiresAt && new Date(row.expiresAt).getTime() < Date.now()) return null;

  // 更新最后使用时间（异步，不阻塞）
  db.update(apiTokens).set({ lastUsedAt: new Date().toISOString() }).where(eq(apiTokens.id, row.id)).run();

  return { tokenId: row.id, userId: row.userId, scopes: parseScopes(row.scopes) };
}

export type TokenRow = {
  id: number;
  name: string;
  prefix: string;
  scopes: TokenScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  isExpired: boolean;
};

export function listTokensForUser(userId: number): TokenRow[] {
  const rows = db
    .select()
    .from(apiTokens)
    .where(eq(apiTokens.userId, userId))
    .orderBy(apiTokens.id)
    .all();
  const now = Date.now();
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    prefix: r.prefix,
    scopes: Array.from(parseScopes(r.scopes)),
    createdAt: r.createdAt,
    lastUsedAt: r.lastUsedAt,
    expiresAt: r.expiresAt,
    revokedAt: r.revokedAt,
    isExpired: !!r.expiresAt && new Date(r.expiresAt).getTime() < now,
  }));
}

export function listAllTokens(): (TokenRow & { userId: number; username: string; displayName: string | null; kind: "human" | "bot" })[] {
  const rows = db
    .select({
      id: apiTokens.id,
      name: apiTokens.name,
      prefix: apiTokens.prefix,
      scopes: apiTokens.scopes,
      createdAt: apiTokens.createdAt,
      lastUsedAt: apiTokens.lastUsedAt,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      userId: apiTokens.userId,
      username: users.username,
      displayName: users.displayName,
      kind: users.kind,
    })
    .from(apiTokens)
    .innerJoin(users, eq(apiTokens.userId, users.id))
    .orderBy(apiTokens.id)
    .all();
  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    scopes: Array.from(parseScopes(r.scopes)),
    isExpired: !!r.expiresAt && new Date(r.expiresAt).getTime() < now,
  }));
}

export function revokeToken(tokenId: number): boolean {
  const r = db
    .update(apiTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(and(eq(apiTokens.id, tokenId), isNull(apiTokens.revokedAt)))
    .run();
  return r.changes > 0;
}

// 清理过期的（可选，调用方决定）
export function purgeExpiredTokens(): number {
  const r = db.delete(apiTokens).where(lt(apiTokens.expiresAt, new Date().toISOString())).run();
  return r.changes;
}
