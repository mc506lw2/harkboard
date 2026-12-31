import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AppShell, PublicShell } from "@/components/app-shell";
import { BackLink } from "@/components/back-link";
import { getCurrentUser, can } from "@/lib/auth";
import { toClientUser } from "@/lib/client-perms";
import { getSettings } from "@/lib/settings";
import { getIssue, listIssues, listAssignableUsers } from "@/lib/issues";
import { getDictionary, resolveLocale, translate } from "@/lib/i18n";
import { IssueHeader } from "./issue-header";
import { IssueBody } from "./issue-body";
import { IssueSidebar } from "./issue-sidebar";
import { IssueDiscussion } from "./issue-discussion";
import { IssueTimeline } from "./issue-timeline";

export const metadata: Metadata = { title: "反馈详情" };

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const dict = getDictionary(locale);
  const t = (k: string, v?: Record<string, string | number>) => translate(dict, k, v);

  const user = await getCurrentUser();
  const allowed = user ? can(user, "issue:view") : cfg.isPublic;
  if (!allowed) {
    if (!user) redirect("/login");
    redirect("/issues");
  }

  const { id } = await params;
  const issueId = Number.parseInt(id, 10);
  if (!Number.isInteger(issueId) || issueId <= 0) notFound();

  const data = getIssue(issueId);
  if (!data) notFound();
  const { issue, images, comments, events } = data;

  // 内部备注只给有权限的人看
  const visibleComments = user && can(user, "issue:comment.internal") ? comments : comments.filter((c) => !c.internal);

  const recent = listIssues({ limit: 8 }).map((r) => ({ id: r.id, title: r.title }));
  const assignees = user && can(user, "issue:assign") ? listAssignableUsers() : [];

  const content = (
    <div className="ui-page">
      <BackLink href="/issues">
        {t("issue.back")}
      </BackLink>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_288px] lg:gap-8">
        <div className="min-w-0">
          <IssueHeader issue={issue} locale={locale} />
          <IssueBody issue={issue} images={images} locale={locale} />
          <IssueDiscussion
            issueId={issue.id}
            comments={visibleComments}
            total={comments.length}
            locale={locale}
            canInternal={user ? can(user, "issue:comment.internal") : false}
            canComment={user ? can(user, "issue:comment") : false}
            maxAttachments={cfg.maxImages}
            imageMaxMB={cfg.imageMaxMB}
            fileMaxMB={cfg.fileMaxMB}
          />
          <IssueTimeline events={events} locale={locale} />
        </div>
        <IssueSidebar issue={issue} user={user ? toClientUser(user) : null} locale={locale} assignees={assignees} />
      </div>
    </div>
  );

  if (user) {
    return (
      <AppShell user={user} settings={cfg} locale={locale} recentIssues={recent}>
        {content}
      </AppShell>
    );
  }
  return <PublicShell settings={cfg} locale={locale}>{content}</PublicShell>;
}
