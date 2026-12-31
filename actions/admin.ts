"use server";

import { revalidatePath } from "next/cache";
import { requirePerm } from "@/lib/auth";
import { SETTING_DEFS, updateSettings, resetSettings, type SettingDef } from "@/lib/settings";
import { invalidateI18nCache } from "@/lib/i18n";
import { logAudit } from "@/lib/audit";
import { toText } from "@/lib/validation";

export type SettingsState = { error?: string; ok?: boolean };

function validate(def: SettingDef, raw: string): string | null {
  switch (def.type) {
    case "boolean":
      return raw === "true" ? "true" : "false";
    case "number": {
      const n = Number.parseInt(raw, 10);
      return Number.isFinite(n) && n >= 0 ? String(n) : null;
    }
    case "select":
      return def.options?.some((o) => o.value === raw) ? raw : null;
    case "color":
      return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw : null;
    case "json": {
      try {
        JSON.parse(raw);
        return raw;
      } catch {
        return null;
      }
    }
    default:
      return raw;
  }
}

export async function saveSettingsAction(_prev: SettingsState | undefined, formData: FormData): Promise<SettingsState> {
  const admin = await requirePerm("settings:edit");
  const patch: Record<string, string> = {};
  const errors: string[] = [];

  for (const def of SETTING_DEFS) {
    const raw = toText(formData.get(def.key));
    const value = validate(def, raw);
    if (value === null) errors.push(def.key);
    else patch[def.key] = value;
  }

  if (errors.length) return { error: "invalid" };
  updateSettings(patch);
  invalidateI18nCache();
  logAudit({ actorId: admin.id, action: "settings.update", meta: { keys: Object.keys(patch).length } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function resetSettingsAction(): Promise<SettingsState> {
  const admin = await requirePerm("settings:edit");
  resetSettings();
  invalidateI18nCache();
  logAudit({ actorId: admin.id, action: "settings.update", meta: { reset: true } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export type I18nState = { error?: string; ok?: boolean };

export async function saveTranslationsAction(_prev: I18nState | undefined, formData: FormData): Promise<I18nState> {
  const admin = await requirePerm("i18n:edit");
  const locale = toText(formData.get("locale"));
  if (locale !== "zh" && locale !== "en") return { error: "locale" };

  const entries: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("t:")) entries[key.slice(2)] = toText(value);
  }
  const { upsertTranslations } = await import("@/lib/i18n");
  upsertTranslations(locale, entries);

  logAudit({ actorId: admin.id, action: "i18n.update", target: locale, meta: { count: Object.keys(entries).length } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function resetTranslationsAction(locale: string): Promise<I18nState> {
  const admin = await requirePerm("i18n:edit");
  const { db } = await import("@/lib/db");
  const { translations } = await import("@/lib/db/schema");
  const { eq } = await import("drizzle-orm");
  if (locale !== "zh" && locale !== "en") return { error: "locale" };
  db.delete(translations).where(eq(translations.locale, locale)).run();
  invalidateI18nCache();
  logAudit({ actorId: admin.id, action: "i18n.update", target: locale, meta: { reset: true } });
  revalidatePath("/", "layout");
  return { ok: true };
}
