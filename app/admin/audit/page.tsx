import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listIssues } from "@/lib/issues";
import { listAudit } from "@/lib/audit";
import { resolveLocale } from "@/lib/i18n";
import { getDictionary, translate } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "审计日志" };

export default async function AuditPage() {
  const admin = await requirePerm("audit:view");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const t = (k: string, v?: Record<string, string | number>) => translate(getDictionary(locale), k, v);
  const recent = listIssues({ limit: 8 });
  const rows = listAudit(300);

  return (
    <AppShell user={admin} settings={cfg} locale={locale} admin path="/admin/audit" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="ui-console">
        <h1 className="ui-h1">{t("admin.auditTitle")}</h1>
        <p className="ui-lead">{t("admin.auditDesc", { n: 300 })}</p>

        <div className="relative mt-5 overflow-x-auto rounded-lg border bg-card shadow-sm">
          {rows.length === 0 ? (
            <p className="py-12 text-center text-[13px] text-muted-foreground">{t("admin.auditEmpty")}</p>
          ) : (
            <table className="ui-table min-w-[880px]">
              <thead>
                <tr>
                  <th>{t("admin.auditTime")}</th>
                  <th>{t("admin.auditActor")}</th>
                  <th>{t("admin.auditAction")}</th>
                  <th>{t("admin.auditTarget")}</th>
                  <th>{t("admin.auditMeta")}</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(r.createdAt, locale)}</td>
                    <td className="whitespace-nowrap">{r.actorName ?? <span className="text-muted-foreground">{t("admin.auditSystem")}</span>}</td>
                    <td>
                      <span className="inline-flex whitespace-nowrap rounded-md border bg-card px-1.5 py-0.5 text-[11px] text-foreground">{r.actionLabel}</span>
                    </td>
                    <td className="max-w-[160px] truncate font-mono text-xs text-muted-foreground">{r.target ?? "—"}</td>
                    <td className="max-w-[260px] truncate font-mono text-xs text-muted-foreground">
                      {r.meta ? JSON.stringify(r.meta) : "—"}
                    </td>
                    <td className="whitespace-nowrap font-mono text-xs text-muted-foreground">{r.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </AppShell>
  );
}
