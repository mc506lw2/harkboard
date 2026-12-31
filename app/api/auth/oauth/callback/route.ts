import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { roles, users } from "@/lib/db/schema";
import { createSessionCookie } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { logAudit, clientIp } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import {
  OAUTH_STATE_COOKIE,
  exchangeCode,
  fetchUserinfo,
  oauthConfigured,
  readPath,
  type OAuthState,
} from "@/lib/oauth";

export const dynamic = "force-dynamic";

function fail(req: Request, code: string): NextResponse {
  const u = new URL("/login", req.url);
  u.searchParams.set("oauth_error", code);
  const res = NextResponse.redirect(u, { status: 302 });
  res.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

// 把 OAuth2 给的用户名收拾成本站能用的账号名（只允许字母数字下划线）
function cleanUsername(raw: string): string {
  const s = raw.trim().replace(/[^A-Za-z0-9_]/g, "_").slice(0, 32);
  return s.length >= 2 ? s : "";
}

function uniqueUsername(base: string): string {
  let candidate = base;
  for (let i = 1; i < 50; i += 1) {
    const exists = db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.username}) = ${candidate.toLowerCase()}`)
      .get();
    if (!exists) return candidate;
    candidate = `${base.slice(0, 28)}_${i}`;
  }
  return `${base.slice(0, 20)}_${randomBytes(3).toString("hex")}`;
}

type Row = { id: number; status: string; oauthSubject: string | null };

// GET /api/auth/oauth/callback —— 授权服务带 code 跳回来
export async function GET(req: Request) {
  const cfg = getSettings();
  if (cfg.loginMode === "password" || !oauthConfigured(cfg)) return fail(req, "disabled");

  const url = new URL(req.url);
  if (url.searchParams.get("error")) return fail(req, "denied");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const store = await cookies();
  let saved: OAuthState | null = null;
  try {
    saved = JSON.parse(store.get(OAUTH_STATE_COOKIE)?.value ?? "") as OAuthState;
  } catch {
    saved = null;
  }
  if (!code || !state || !saved || saved.state !== state) return fail(req, "state");

  const accessToken = await exchangeCode(cfg, code, saved.verifier, saved.redirectUri);
  if (!accessToken) return fail(req, "token");

  const info = await fetchUserinfo(cfg, accessToken);
  if (!info) return fail(req, "userinfo");

  const subject = readPath(info, cfg.oauthIdField)?.trim();
  if (!subject) return fail(req, "identity");

  let user = db
    .select({ id: users.id, status: users.status, oauthSubject: users.oauthSubject })
    .from(users)
    .where(eq(users.oauthSubject, subject))
    .get() as Row | undefined;

  if (!user) {
    // 老账号按用户名对上：只绑没绑过的，防止抢别人的号
    const unameRaw = (readPath(info, cfg.oauthUsernameField) ?? "").trim();
    if (cfg.oauthLinkByUsername && unameRaw) {
      const existing = db
        .select({ id: users.id, status: users.status, oauthSubject: users.oauthSubject })
        .from(users)
        .where(sql`lower(${users.username}) = ${unameRaw.toLowerCase()}`)
        .get() as Row | undefined;
      if (existing) {
        if (existing.oauthSubject && existing.oauthSubject !== subject) return fail(req, "conflict");
        if (!existing.oauthSubject) {
          db.update(users).set({ oauthSubject: subject }).where(eq(users.id, existing.id)).run();
        }
        user = existing;
      }
    }
  }

  if (!user && cfg.oauthAutoCreate) {
    const member = db.select({ id: roles.id }).from(roles).where(eq(roles.key, "member")).get();
    if (!member) return fail(req, "config");
    const uname = cleanUsername(readPath(info, cfg.oauthUsernameField) ?? "");
    const base = uname || `oauth_${subject.replace(/[^A-Za-z0-9_]/g, "_").slice(0, 20) || "user"}`;
    const username = uniqueUsername(base || "oauth_user");
    const displayName = (readPath(info, cfg.oauthNameField) ?? "").trim() || username;
    const email = (readPath(info, cfg.oauthEmailField) ?? "").trim() || null;
    const now = new Date().toISOString();
    const inserted = db
      .insert(users)
      .values({
        username,
        passwordHash: hashPassword(randomBytes(32).toString("hex")),
        displayName,
        email,
        oauthSubject: subject,
        roleId: member.id,
        kind: "human",
        status: "active",
        createdAt: now,
        lastLoginAt: now,
      })
      .returning({ id: users.id, status: users.status, oauthSubject: users.oauthSubject })
      .get() as Row;
    user = inserted;
    logAudit({ actorId: inserted.id, action: "auth.oauth.create", meta: { username } });
  }

  if (!user) return fail(req, "unlinked");
  if (user.status === "suspended") return fail(req, "suspended");

  db.update(users).set({ lastLoginAt: new Date().toISOString() }).where(eq(users.id, user.id)).run();
  await createSessionCookie(user.id);
  logAudit({ actorId: user.id, action: "auth.login", meta: { via: "oauth2" }, ip: await clientIp() });

  const res = NextResponse.redirect(new URL("/issues", req.url), { status: 302 });
  res.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
