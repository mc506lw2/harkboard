import { STATUS_META, PRIORITY_META, CATEGORY_META, type IssueStatus, type IssuePriority, type IssueCategory } from "@/lib/status";
import { StatusBadge } from "@/components/status-badge";
import { formatDateTime } from "@/lib/utils";
import type { Locale } from "@/lib/i18n";

type Event = {
  id: number;
  type: "created" | "status" | "assign" | "priority" | "category" | "pin";
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
  actorName: string;
};

export function IssueTimeline({ events, locale }: { events: Event[]; locale: Locale }) {
  const meaningful = events.filter((e) => e.type !== "created");
  if (meaningful.length === 0) return null;

  return (
    <section className="mt-8">
      <h2 className="mb-3 text-sm font-semibold text-foreground">{locale === "zh" ? "记录" : "History"}</h2>
      <ol className="space-y-2.5 border-l border-border pl-4 text-[13px] text-muted-foreground">
        {meaningful.map((e) => (
          <li key={e.id} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
            <span className="text-foreground">{e.actorName}</span>{" "}
            {describe(e, locale)}{" "}
            <span className="ml-1 text-xs">{formatDateTime(e.createdAt, locale)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function describe(e: Event, locale: Locale): React.ReactNode {
  switch (e.type) {
    case "status":
      return (
        <>
          {locale === "zh" ? "把状态改为" : "changed status to"}{" "}
          {e.toValue && <StatusBadge status={e.toValue as IssueStatus} locale={locale} />}
        </>
      );
    case "priority":
      return (
        <>
          {locale === "zh" ? "把优先级改为" : "changed priority to"}{" "}
          <span className="rounded-md border px-1.5 py-0.5 text-[11px]">{PRIORITY_META[e.toValue as IssuePriority]?.label[locale] ?? e.toValue}</span>
        </>
      );
    case "category":
      return (
        <>
          {locale === "zh" ? "把分类改为" : "changed category to"}{" "}
          <span className="rounded-md border px-1.5 py-0.5 text-[11px]">{CATEGORY_META[e.toValue as IssueCategory]?.label[locale] ?? e.toValue}</span>
        </>
      );
    case "assign":
      return e.toValue ? (
        <>
          {locale === "zh" ? "指派给了 " : "assigned to "}
          <span className="text-foreground">{e.toValue}</span>
        </>
      ) : (
        locale === "zh" ? "取消了指派" : "unassigned"
      );
    case "pin":
      return e.toValue === "1" ? (locale === "zh" ? "置顶了这条反馈" : "pinned this") : (locale === "zh" ? "取消了置顶" : "unpinned this");
    default:
      return null;
  }
}
