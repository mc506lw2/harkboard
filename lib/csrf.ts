import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

const CSRF_COOKIE = "nexus_csrf";
const CSRF_HEADER = "x-csrf-token";

// double-submit cookie：cookie 里放一个随机值，请求头带同一个值，服务端比对。
// 攻击者跨站拿不到 cookie 里的值，所以伪造不了。

export async function ensureCsrfCookie(): Promise<string> {
  const store = await cookies();
  const existing = store.get(CSRF_COOKIE)?.value;
  if (existing && existing.length === 64) return existing;
  const token = randomBytes(32).toString("hex");
  const h = await headers();
  const proto = (h.get("x-forwarded-proto") ?? "http").split(",")[0].trim();
  store.set(CSRF_COOKIE, token, {
    httpOnly: false, // 客户端要读它放到请求头里
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return token;
}

export async function getCsrfToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(CSRF_COOKIE)?.value ?? null;
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

// 校验：header 和 cookie 必须一致。
// 同源的 GET 不需要。POST 的 Server Action 由 Next 自带 origin 检查，这里主要给 Route Handler 用。
export async function verifyCsrf(headerToken: string | null): Promise<boolean> {
  const cookieToken = await getCsrfToken();
  if (!cookieToken || !headerToken) return false;
  return safeEqual(cookieToken, headerToken);
}
