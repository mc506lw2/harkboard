import { Pin } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";

type Issue = {
  id: number;
  title: string;
  status: "open" | "in_progress" | "waiting" | "done" | "closed";
  pinned: boolean;
  createdAt: string;
  authorName: string;
  authorDisplayName: string | null;
  authorAvatarIcon: string | null;
};

export function IssueHeader({ issue, locale }: { issue: Issue; locale: Locale }) {
  return (
    <div className="mb-5">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted-foreground">#{issue.id}</span>
        <StatusBadge status={issue.status} locale={locale} />
        {issue.pinned && (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium leading-none text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            <Pin className="h-3 w-3" />
            {locale === "zh" ? "置顶" : "Pinned"}
          </span>
        )}
      </div>
      <h1 className="break-words text-[22px] font-semibold leading-snug tracking-[-0.015em] text-foreground">{issue.title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
        <UserAvatar name={issue.authorDisplayName || issue.authorName} avatarIcon={issue.authorAvatarIcon} className="h-6 w-6 text-[11px]" />
        <span className="font-medium text-foreground">{issue.authorDisplayName || issue.authorName}</span>
        <span className="text-muted-foreground/60">·</span>
        <span className="text-xs">{locale === "zh" ? "提交于" : "submitted"} {formatDateTime(issue.createdAt, locale)}</span>
      </div>
    </div>
  );
}
