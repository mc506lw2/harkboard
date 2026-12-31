import type { Metadata } from "next";
import Link from "next/link";
import { Plus, Pin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppShell, PublicShell, Footer } from "@/components/app-shell";
import { getCurrentUser, can } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listIssues, statusCounts } from "@/lib/issues";
import { CATEGORIES, PRIORITIES, STATUSES, CATEGORY_META, PRIORITY_META, STATUS_META, type IssueStatus, type IssueCategory, type IssuePriority } from "@/lib/status";
import { getDictionary, resolveLocale, translate, type Locale } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { IssueRow } from "./issue-row";
import { FilterBar } from "./filter-bar";

export const metadata: Metadata = { title: "反馈" };

type Search = { status?: string; category?: string; priority?: string; q?: string; mine?: string; assigned?: string };

function pick<T extends string>(v: string | undefined, all: readonly T[]): T | undefined {
  return all.includes(v as T) ? (v as T) : undefined;
}

export default async function IssuesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const dict = getDictionary(locale);
  const t = (k: string, v?: Record<string, string | number>) => translate(dict, k, v);

  const user = await getCurrentUser();
  const canView = user ? can(user, "issue:view") : cfg.isPublic;
  if (user && !canView) {
    return (
      <AppShell user={user} settings={cfg} locale={locale}>
        <div className="ui-page py-20 text-center text-[13px] text-muted-foreground">{t("common.forbidden")}</div>
      </AppShell>
    );
  }

  const p = await searchParams;
  const status = pick(p.status, STATUSES);
  const category = pick(p.category, CATEGORIES);
  const priority = pick(p.priority, PRIORITIES);
  const q = p.q?.trim().slice(0, 100) || undefined;
  const mine = p.mine === "1" && !!user;
  const assigned = p.assigned === "1" && !!user;

  const rows = canView
    ? listIssues({
        status,
        category,
        priority,
        q,
        authorId: mine ? user!.id : undefined,
        assigneeId: assigned ? user!.id : undefined,
        limit: cfg.listRows,
      })
    : [];
  const counts = canView ? statusCounts() : null;
  const canCreate = user ? can(user, "issue:create") : false;

  const body = (
    <>
      <div className="ui-page">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="ui-h1">{t("issues.title")}</h1>
            <p className="ui-lead">{t("issues.subtitle")}</p>
          </div>
          {canCreate && (
            <Button asChild>
              <Link href="/issues/new">
                <Plus className="h-4 w-4" />
                {t("issues.new")}
              </Link>
            </Button>
          )}
        </div>

        {canView ? (
          <>
            <FilterBar
              counts={counts!}
              status={status}
              category={category}
              priority={priority}
              q={q}
              mine={mine}
              assigned={assigned}
              showMine={!!user}
              locale={locale}
            />

            <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
              {rows.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-20 text-center">
                  <p className="text-[13px] text-muted-foreground">{q || status || category || priority ? t("issues.emptySearch") : t("issues.empty")}</p>
                  {canCreate && (
                    <Button asChild variant="outline" size="sm">
                      <Link href="/issues/new">
                        <Plus className="h-4 w-4" />
                        {t("issues.createFirst")}
                      </Link>
                    </Button>
                  )}
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {rows.map((row) => (
                    <IssueRow key={row.id} row={row} locale={locale} />
                  ))}
                </ul>
              )}
            </div>
            {rows.length >= cfg.listRows && (
              <p className="mt-3 text-xs text-muted-foreground">
                {locale === "zh" ? `只显示最近 ${cfg.listRows} 条` : `Showing latest ${cfg.listRows}`}
              </p>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-20 text-center">
            <p className="text-[13px] text-muted-foreground">{t("login.subtitle")}</p>
            <Button asChild size="sm">
              <Link href="/login">{t("login.title")}</Link>
            </Button>
          </div>
        )}
      </div>
      <Footer settings={cfg} locale={locale} />
    </>
  );

  if (user) {
    return (
      <AppShell user={user} settings={cfg} locale={locale} recentIssues={rows.slice(0, 8).map((r) => ({ id: r.id, title: r.title }))}>
        {body}
      </AppShell>
    );
  }
  return <PublicShell settings={cfg} locale={locale}>{body}</PublicShell>;
}
