import Link from "next/link";
import { CheckCircle2, ChevronRight, Clock, ListTodo, Users } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { homeStats, listIssues, listUsers } from "@/lib/issues";
import { resolveLocale } from "@/lib/i18n";
import { getDictionary, translate } from "@/lib/i18n";
import { StatusBadge } from "@/components/status-badge";

export const metadata = { title: "后台" };

export default async function AdminOverviewPage() {
  const user = await requirePerm("issue:view");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const t = (k: string, v?: Record<string, string | number>) => translate(getDictionary(locale), k, v);

  const stats = homeStats();
  const users = listUsers();
  const recent = listIssues({ limit: 8 });
  const openCount = recent.filter((i) => i.status === "open").length;

  return (
    <AppShell user={user} settings={cfg} locale={locale} admin path="/admin" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="ui-console">
        <h1 className="ui-h1">{t("admin.overviewTitle")}</h1>
        <p className="ui-lead">{cfg.siteName}</p>

        <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border shadow-sm sm:grid-cols-4">
          <Stat icon={ListTodo} label={t("admin.stat.total")} value={stats.total} />
          <Stat icon={Clock} label={t("admin.stat.open")} value={openCount} />
          <Stat icon={Users} label={t("admin.stat.people")} value={stats.people} />
          <Stat icon={CheckCircle2} label={t("admin.stat.done")} value={stats.done} />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_272px]">
          <section className="min-w-0">
            <div className="mb-2.5 flex items-center justify-between gap-3">
              <h2 className="ui-section-title">{t("admin.recentIssues")}</h2>
              <Link href="/issues" className="inline-flex items-center gap-0.5 text-xs text-muted-foreground transition-colors hover:text-foreground">
                {t("admin.viewAll")}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
              {recent.length === 0 ? (
                <p className="py-12 text-center text-[13px] text-muted-foreground">{t("admin.noIssues")}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {recent.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={`/issues/${r.id}`}
                        className="row-hover flex items-center gap-3 px-4 py-2.5 text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                      >
                        <StatusBadge status={r.status} locale={locale} />
                        <span className="min-w-0 flex-1 truncate text-foreground">{r.title}</span>
                        <span className="shrink-0 text-xs tabular text-muted-foreground">#{r.id}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <aside className="space-y-3">
            <div className="rounded-lg border bg-card p-4 shadow-sm">
              <h3 className="text-[13px] font-medium text-foreground">{t("admin.accounts")}</h3>
              <p className="mt-2 text-[22px] font-semibold leading-none tracking-[-0.02em] tabular text-foreground">{users.length}</p>
              <Link
                href="/admin/users"
                className="mt-3 inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {t("admin.manageUsers")}
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="rounded-lg border bg-card p-2 shadow-sm">
              <h3 className="px-2 pb-1 pt-1.5 text-[11px] font-medium text-muted-foreground">{t("admin.quickLinks")}</h3>
              <div className="flex flex-col">
                {[
                  { href: "/admin/settings", label: t("admin.settings") },
                  { href: "/admin/roles", label: t("admin.roles") },
                  { href: "/admin/i18n", label: t("admin.i18n") },
                  { href: "/admin/audit", label: t("admin.audit") },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    {item.label}
                    <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}

function Stat({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: number }) {
  return (
    <div className="bg-card px-4 py-3.5 sm:px-5">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      <p className="mt-2 text-[22px] font-semibold leading-none tracking-[-0.02em] tabular text-foreground">{value}</p>
    </div>
  );
}
