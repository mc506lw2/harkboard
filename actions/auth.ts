"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { createSessionCookie, clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { toText } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { logAudit, clientIp } from "@/lib/audit";

export type LoginState = { error?: "invalid" | "locked" | "empty" | "suspended" | "oauthOnly" };

const failures = new Map<string, { count: number; last: number }>();

export async function loginAction(_prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  const username = toText(formData.get("username")).trim();
  const password = toText(formData.get("password"));
  if (!username || !password) return { error: "empty" };

  const cfg = getSettings();
  // 只允许 OAuth2 登录时，密码这条路在服务端也关掉
  if (cfg.loginMode === "oauth2") return { error: "oauthOnly" };
  const key = username.toLowerCase();
  const now = Date.now();
  const windowMs = cfg.loginLockMinutes * 60_000;
  const record = failures.get(key);
  if (record && now - record.last < windowMs && record.count >= cfg.loginMaxFail) {
    return { error: "locked" };
  }

  const row = db
    .select({ id: users.id, passwordHash: users.passwordHash, status: users.status })
    .from(users)
    .where(sql`lower(${users.username}) = ${key}`)
    .get();

  if (!row || !verifyPassword(password, row.passwordHash)) {
    const count = record && now - record.last < windowMs ? record.count + 1 : 1;
    failures.set(key, { count, last: now });
    logAudit({ action: "auth.fail", target: username, ip: await clientIp() });
    return { error: "invalid" };
  }
  if (row.status === "suspended") return { error: "suspended" };

  failures.delete(key);
  db.update(users).set({ lastLoginAt: new Date().toISOString() }).where(eq(users.id, row.id)).run();
  await createSessionCookie(row.id);
  logAudit({ actorId: row.id, action: "auth.login", ip: await clientIp() });
  revalidatePath("/", "layout");
  redirect("/issues");
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  await clearSessionCookie();
  if (user) logAudit({ actorId: user.id, action: "auth.logout" });
  redirect("/login");
}
