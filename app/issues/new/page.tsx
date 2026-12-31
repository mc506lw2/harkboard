import type { Metadata } from "next";
import { requireUser, can } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDictionary, resolveLocale, translate } from "@/lib/i18n";
import { AppShell } from "@/components/app-shell";
import { listIssues } from "@/lib/issues";
import { BackLink } from "@/components/back-link";
import { NewIssueForm } from "./new-issue-form";

export const metadata: Metadata = { title: "新建反馈" };

export default async function NewIssuePage() {
  const user = await requireUser();
  if (!can(user, "issue:create")) {
    // 没权限直接回列表
  }
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const recent = listIssues({ limit: 8 }).map((r) => ({ id: r.id, title: r.title }));

  return (
    <AppShell user={user} settings={cfg} locale={locale} recentIssues={recent}>
      <div className="ui-page-narrow">
        <BackLink href="/issues">
          {translate(getDictionary(locale), "issue.back")}
        </BackLink>
        <h1 className="mb-5 ui-h1">{translate(getDictionary(locale), "issues.new")}</h1>
        <NewIssueForm
          locale={locale}
          titleMax={cfg.titleMax}
          bodyMax={cfg.bodyMax}
          maxImages={cfg.maxImages}
          imageMaxMB={cfg.imageMaxMB}
          fileMaxMB={cfg.fileMaxMB}
        />
      </div>
    </AppShell>
  );
}
