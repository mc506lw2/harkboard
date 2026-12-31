import { NextResponse } from "next/server";
import { getCurrentUser, can } from "@/lib/auth";
import type { PermissionKey } from "@/lib/permissions";

// 统一的 API 响应格式：
// 成功 { ok: true, data: ... }
// 失败 { ok: false, error: { code, message } }

export type ApiError = "unauthorized" | "forbidden" | "not_found" | "validation" | "rate_limited" | "internal";

const STATUS: Record<ApiError, number> = {
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  validation: 422,
  rate_limited: 429,
  internal: 500,
};

const MESSAGE: Record<ApiError, string> = {
  unauthorized: "Missing or invalid token. Send `Authorization: Bearer nxs_...`.",
  forbidden: "Your token does not have the required scope, or your role lacks permission.",
  not_found: "Resource not found.",
  validation: "Validation failed.",
  rate_limited: "Too many requests.",
  internal: "Internal error.",
};

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ ok: true, data }, init);
}

export function fail(code: ApiError, detail?: string, init?: ResponseInit) {
  return NextResponse.json(
    { ok: false, error: { code, message: detail ?? MESSAGE[code] } },
    { ...init, status: STATUS[code] },
  );
}

export function validation(detail: string) {
  return fail("validation", detail);
}

// 鉴权：必须带 Bearer Token（API 不接受 cookie，避免 CSRF 面）
export async function requireApiUser(perm?: PermissionKey) {
  const user = await getCurrentUser();
  if (!user) return { error: fail("unauthorized") };
  if (!user.viaToken) return { error: fail("unauthorized", "API endpoints require a Bearer token. Log in at /account/tokens to create one.") };
  if (perm && !can(user, perm)) return { error: fail("forbidden", `Missing permission: ${perm}`) };
  return { user };
}

// 把 Date 字段统一成 ISO 字符串（SQLite 里本来就是字符串，这里只是透传）
export function iso(s: string | null): string | null {
  return s;
}
