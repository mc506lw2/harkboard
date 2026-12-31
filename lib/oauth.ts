import { createHash, randomBytes } from "node:crypto";
import type { SiteSettings } from "@/lib/settings";

// OAuth2 登录用到的纯函数：拼授权地址、PKCE、换 token、读 userinfo。
// 不依赖 Next 的请求对象，方便单独测。

export const OAUTH_STATE_COOKIE = "nexus_oauth_state";

export type OAuthState = { state: string; verifier: string; redirectUri: string };

export function oauthConfigured(cfg: SiteSettings): boolean {
  return Boolean(
    cfg.oauthAuthorizeUrl &&
      cfg.oauthTokenUrl &&
      cfg.oauthUserinfoUrl &&
      cfg.oauthClientId &&
      cfg.oauthClientSecret,
  );
}

// 允许用 OAuth2 登录：不是「仅密码」模式，而且配置齐全
export function oauthUsable(cfg: SiteSettings): boolean {
  return cfg.loginMode !== "password" && oauthConfigured(cfg);
}

export function isHttps(req: Request): boolean {
  const proto = (req.headers.get("x-forwarded-proto") ?? "").split(",")[0].trim();
  if (proto) return proto === "https";
  return new URL(req.url).protocol === "https:";
}

// 浏览器看到的外部地址：反代场景要看 x-forwarded-*，不能直接用 req.url
export function externalOrigin(req: Request): string {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].trim();
  if (!host) return new URL(req.url).origin;
  const proto = (req.headers.get("x-forwarded-proto") ?? "").split(",")[0].trim() || (isHttps(req) ? "https" : "http");
  return `${proto}://${host}`;
}

export function makePkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url"); // 43 字符
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function newState(): string {
  return randomBytes(16).toString("hex");
}

export function buildAuthorizeUrl(
  cfg: SiteSettings,
  opts: { state: string; challenge: string; redirectUri: string },
): string {
  const url = new URL(cfg.oauthAuthorizeUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", cfg.oauthClientId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  if (cfg.oauthScope.trim()) url.searchParams.set("scope", cfg.oauthScope.trim());
  url.searchParams.set("state", opts.state);
  url.searchParams.set("code_challenge", opts.challenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

// 换 access_token。先按 client_secret_post 发，不行再试 HTTP Basic（兼容两种服务端）
export async function exchangeCode(
  cfg: SiteSettings,
  code: string,
  verifier: string,
  redirectUri: string,
): Promise<string | null> {
  const form = () =>
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    });

  const post = async (headers: Record<string, string>, body: URLSearchParams) => {
    const res = await fetch(cfg.oauthTokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json", ...headers },
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const json = (await res.json().catch(() => null)) as { access_token?: unknown } | null;
    return res.ok && typeof json?.access_token === "string" ? json.access_token : null;
  };

  try {
    const body = form();
    body.set("client_id", cfg.oauthClientId);
    body.set("client_secret", cfg.oauthClientSecret);
    const token = await post({}, body);
    if (token) return token;

    const basic = Buffer.from(`${cfg.oauthClientId}:${cfg.oauthClientSecret}`).toString("base64");
    return await post({ Authorization: `Basic ${basic}` }, form());
  } catch {
    return null;
  }
}

export async function fetchUserinfo(
  cfg: SiteSettings,
  accessToken: string,
): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(cfg.oauthUserinfoUrl, {
      headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    return json && typeof json === "object" ? (json as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// 读 "sub" / "data.user.id" 这样的字段
export function readPath(obj: unknown, path: string): string | undefined {
  let cur: unknown = obj;
  for (const part of path.split(".")) {
    if (cur == null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  if (typeof cur === "string") return cur;
  if (typeof cur === "number") return String(cur);
  return undefined;
}
