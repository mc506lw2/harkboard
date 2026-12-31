// 服务端专用：读写数据库里的翻译覆盖。纯词典在 ./i18n-dict
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { translations } from "@/lib/db/schema";
import { DICT, I18N_KEYS, type Dictionary, type Locale } from "@/lib/i18n-dict";

export {
  DICT,
  I18N_KEYS,
  LOCALES,
  LOCALE_LABELS,
  translate,
  type Dictionary,
  type Locale,
} from "@/lib/i18n-dict";

let overrideCache: { at: number; data: Record<Locale, Dictionary> } | null = null;
const CACHE_MS = 10_000;

function loadOverrides(): Record<Locale, Dictionary> {
  if (overrideCache && Date.now() - overrideCache.at < CACHE_MS) return overrideCache.data;
  const rows = db.select().from(translations).all();
  const data: Record<Locale, Dictionary> = { zh: {}, en: {} };
  for (const r of rows) {
    if (r.locale === "zh" || r.locale === "en") data[r.locale][r.key] = r.value;
  }
  overrideCache = { at: Date.now(), data };
  return data;
}

export function invalidateI18nCache(): void {
  overrideCache = null;
}

export function getDictionary(locale: Locale): Dictionary {
  return { ...DICT[locale], ...loadOverrides()[locale] };
}

// 从 cookie 里读用户选的语言，没有就用站点默认
export async function resolveLocale(siteDefault: Locale): Promise<Locale> {
  try {
    const { cookies } = await import("next/headers");
    const store = await cookies();
    const saved = store.get("nexus_locale")?.value;
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    // 非请求上下文
  }
  return siteDefault;
}

export function upsertTranslations(locale: Locale, entries: Record<string, string>): void {
  const now = new Date().toISOString();
  for (const [key, value] of Object.entries(entries)) {
    const trimmed = value.trim();
    if (!trimmed) {
      db.delete(translations).where(and(eq(translations.locale, locale), eq(translations.key, key))).run();
      continue;
    }
    db.insert(translations)
      .values({ locale, ns: "common", key, value: trimmed, updatedAt: now })
      .onConflictDoUpdate({
        target: [translations.locale, translations.ns, translations.key],
        set: { value: trimmed, updatedAt: now },
      })
      .run();
  }
  invalidateI18nCache();
}

export function listTranslations(locale: Locale): { key: string; default: string; custom: string | null }[] {
  const rows = db
    .select({ key: translations.key, value: translations.value })
    .from(translations)
    .where(eq(translations.locale, locale))
    .all();
  const custom = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return I18N_KEYS.map((key) => ({
    key,
    default: DICT[locale][key] ?? DICT.zh[key] ?? key,
    custom: custom[key] ?? null,
  }));
}
