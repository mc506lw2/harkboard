import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";
import {
  OAUTH_STATE_COOKIE,
  buildAuthorizeUrl,
  externalOrigin,
  isHttps,
  makePkce,
  newState,
  oauthConfigured,
} from "@/lib/oauth";

export const dynamic = "force-dynamic";

function loginError(req: Request, code: string): NextResponse {
  const u = new URL("/login", req.url);
  u.searchParams.set("oauth_error", code);
  return NextResponse.redirect(u, { status: 302 });
}

// GET /api/auth/oauth/start —— 跳去 OAuth2 授权页
export async function GET(req: Request) {
  const cfg = getSettings();
  if (cfg.loginMode === "password" || !oauthConfigured(cfg)) return loginError(req, "disabled");

  const state = newState();
  const { verifier, challenge } = makePkce();
  const redirectUri = cfg.oauthRedirectUri.trim() || `${externalOrigin(req)}/api/auth/oauth/callback`;

  let authorizeUrl: string;
  try {
    authorizeUrl = buildAuthorizeUrl(cfg, { state, challenge, redirectUri });
  } catch {
    return loginError(req, "config");
  }

  const res = NextResponse.redirect(authorizeUrl, { status: 302 });
  res.cookies.set(OAUTH_STATE_COOKIE, JSON.stringify({ state, verifier, redirectUri }), {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(req),
    path: "/",
    maxAge: 600,
  });
  return res;
}
