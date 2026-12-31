import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requirePerm } from "@/lib/auth";
import { getRawSettings, getSettings, SETTING_DEFS, SETTING_GROUPS } from "@/lib/settings";
import { listIssues } from "@/lib/issues";
import { resolveLocale, getDictionary, translate } from "@/lib/i18n";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "站点设置" };

export default async function SettingsPage() {
  const admin = await requirePerm("settings:view");
  const cfg = getSettings();
  // 按原始 key 取当前值，避免「auth.register.mode」这种多段 key 取不到值
  const raw = getRawSettings();
  const locale = await resolveLocale(cfg.locale);
  const t = (k: string) => translate(getDictionary(locale), k);
  const recent = listIssues({ limit: 8 });

  const groups = Object.entries(SETTING_GROUPS).map(([key, label]) => ({
    key,
    label,
    defs: SETTING_DEFS.filter((d) => d.group === key).map((d) => ({
      ...d,
      current: raw[d.key] ?? d.default,
    })),
  }));

  return (
    <AppShell user={admin} settings={cfg} locale={locale} admin path="/admin/settings" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="mx-auto w-full max-w-[1320px] px-4 py-7 sm:px-6 lg:px-8">
        <h1 className="ui-h1">{t("admin.settings")}</h1>
        <p className="ui-lead">{t("admin.settingsDesc")}</p>
        <SettingsForm groups={groups} canEdit={admin.isOwner || admin.permissions.has("settings:edit")} />
      </div>
    </AppShell>
  );
}
