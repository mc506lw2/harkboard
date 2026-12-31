"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sql, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { inviteCodes, roles, users } from "@/lib/db/schema";
import { createSessionCookie, getCurrentUser } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { toText } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { logAudit, clientIp } from "@/lib/audit";

export type RegisterState = { error?: "code" | "exists" | "username" | "password" | "closed" };

const USERNAME_RE = /^[A-Za-z0-9_]{2,32}$/;

export async function registerAction(_prev: RegisterState | undefined, formData: FormData): Promise<RegisterState> {
  const cfg = getSettings();
  if (cfg.loginMode === "oauth2") return { error: "closed" };
  if (!cfg.registerOpen) return { error: "closed" };

  const username = toText(formData.get("username")).trim();
  const password = toText(formData.get("password"));
  const code = toText(formData.get("code")).trim().toUpperCase();

  if (!USERNAME_RE.test(username)) return { error: "username" };
  if (password.length < cfg.passwordMin) return { error: "password" };
  if (password.length > 72) return { error: "password" };

  let roleId: number | null = null;

  if (cfg.registerMode === "invite") {
    if (!code) return { error: "code" };
    let ok = false;
    try {
      db.transaction((tx) => {
        const row = tx
          .select()
          .from(inviteCodes)
          .where(sql`upper(${inviteCodes.code}) = ${code}`)
          .get();
        if (!row) return;
        if (row.maxUses !== null && row.usedCount >= row.maxUses) return;

        const exists = tx
          .select({ id: users.id })
          .from(users)
          .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
          .get();
        if (exists) return;

        tx.insert(users)
          .values({
            username,
            passwordHash: hashPassword(password),
            roleId: row.roleId,
            status: "active",
            createdAt: new Date().toISOString(),
          })
          .run();
        tx.update(inviteCodes)
          .set({ usedCount: row.usedCount + 1 })
          .where(sql`${inviteCodes.id} = ${row.id}`)
          .run();
        roleId = row.roleId;
        ok = true;
      });
    } catch {
      ok = false;
    }
    if (!ok) {
      const exists = db
        .select({ id: users.id })
        .from(users)
        .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
        .get();
      return exists ? { error: "exists" } : { error: "code" };
    }
  } else {
    const exists = db
      .select({ id: users.id })
      .from(users)
      .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
      .get();
    if (exists) return { error: "exists" };
    const member = db.select({ id: roles.id }).from(roles).where(eq(roles.key, "member")).get();
    roleId = member?.id ?? null;
    if (!roleId) return { error: "closed" };
    db.insert(users)
      .values({
        username,
        passwordHash: hashPassword(password),
        roleId,
        status: "active",
        createdAt: new Date().toISOString(),
      })
      .run();
  }

  const created = db
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = ${username.toLowerCase()}`)
    .get();
  if (!created) return { error: "username" };

  await createSessionCookie(created.id);
  logAudit({ actorId: created.id, action: "auth.login", meta: { via: "register" }, ip: await clientIp() });
  revalidatePath("/", "layout");
  redirect("/issues");
}

export async function setLocaleAction(locale: string): Promise<void> {
  const { cookies } = await import("next/headers");
  const store = await cookies();
  if (locale === "en" || locale === "zh") {
    store.set("nexus_locale", locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
}

export async function getCurrentUserSafe() {
  return getCurrentUser();
}
