import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listIssues } from "@/lib/issues";
import { resolveLocale, listTranslations, getDictionary, translate, LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n";
import { TranslationEditor } from "./translation-editor";

export const metadata: Metadata = { title: "翻译" };

export default async function I18nPage({ searchParams }: { searchParams: Promise<{ locale?: string }> }) {
  const admin = await requirePerm("i18n:edit");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const t = (k: string) => translate(getDictionary(locale), k);
  const recent = listIssues({ limit: 8 });

  const p = await searchParams;
  const editLocale: Locale = p.locale === "en" ? "en" : "zh";
  const rows = listTranslations(editLocale);

  return (
    <AppShell user={admin} settings={cfg} locale={locale} admin path="/admin/i18n" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="ui-console">
        <h1 className="ui-h1">{t("admin.i18nTitle")}</h1>
        <p className="ui-lead">{t("admin.i18nDesc")}</p>

        <div className="mt-4 inline-flex rounded-lg bg-muted p-0.5">
          {LOCALES.map((l) => (
            <a
              key={l}
              href={`/admin/i18n?locale=${l}`}
              className={`inline-flex h-8 items-center rounded-md px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                l === editLocale
                  ? "bg-card text-foreground shadow-sm dark:bg-[#2a2a2e]"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {LOCALE_LABELS[l]}
            </a>
          ))}
        </div>

        <TranslationEditor locale={editLocale} rows={rows} />
      </div>
    </AppShell>
  );
}
