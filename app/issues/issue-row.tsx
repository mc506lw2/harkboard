import Link from "next/link";
import { Link2, MessageSquare, Paperclip, Pin } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { UserAvatar } from "@/components/user-avatar";
import { CATEGORY_META, PRIORITY_META } from "@/lib/status";
import type { IssueListRow } from "@/lib/issues";
import { timeAgo, cn } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";

export function IssueRow({ row, locale }: { row: IssueListRow; locale: Locale }) {
  const name = row.authorDisplayName || row.authorName;
  return (
    <li>
      <Link
        href={`/issues/${row.id}`}
        className="row-hover flex items-start gap-3.5 px-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
      >
        <UserAvatar name={name} avatarIcon={row.authorAvatarIcon} className="mt-0.5 h-8 w-8 text-xs" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {row.pinned && (
              <span className="inline-flex items-center text-amber-600" title={locale === "zh" ? "置顶" : "Pinned"}>
                <Pin className="h-3.5 w-3.5" />
              </span>
            )}
            <span className="break-words text-[14px] font-medium leading-snug text-foreground">{row.title}</span>
            <StatusBadge status={row.status} locale={locale} />
            {row.priority === "urgent" || row.priority === "high" ? (
              <span className={cn("rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none", PRIORITY_META[row.priority].badge)}>
                {PRIORITY_META[row.priority].label[locale]}
              </span>
            ) : null}
            <span className={cn("rounded-md border px-1.5 py-0.5 text-[11px] leading-none", CATEGORY_META[row.category].badge)}>
              {CATEGORY_META[row.category].label[locale]}
            </span>
          </div>
          <p className="mt-1 line-clamp-1 break-words text-[13px] text-muted-foreground">{row.body}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-muted-foreground">
            <span className="tabular">#{row.id}</span>
            <span className="truncate">{name}</span>
            <span className="whitespace-nowrap">{timeAgo(row.createdAt, locale)}</span>
            {row.link && <Link2 className="h-3.5 w-3.5" aria-label="link" />}
            <span className="inline-flex items-center gap-1 tabular">
              <Paperclip className="h-3.5 w-3.5" />
              {row.imageCount}
            </span>
            <span className="inline-flex items-center gap-1 tabular">
              <MessageSquare className="h-3.5 w-3.5" />
              {row.commentCount}
            </span>
            {row.assigneeName && <span className="truncate">→ {row.assigneeName}</span>}
          </div>
        </div>
      </Link>
    </li>
  );
}
