import type { Locale } from "@/lib/i18n";

export const STATUSES = ["open", "in_progress", "waiting", "done", "closed"] as const;
export type IssueStatus = (typeof STATUSES)[number];

export const CATEGORIES = ["bug", "feature", "ui", "other"] as const;
export type IssueCategory = (typeof CATEGORIES)[number];

export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type IssuePriority = (typeof PRIORITIES)[number];

export const STATUS_META: Record<
  IssueStatus,
  { label: Record<Locale, string>; dot: string; badge: string; order: number }
> = {
  open: {
    label: { zh: "未处理", en: "Open" },
    dot: "bg-slate-400",
    badge: "border-transparent bg-muted text-muted-foreground",
    order: 0,
  },
  in_progress: {
    label: { zh: "处理中", en: "In progress" },
    dot: "bg-amber-500",
    badge: "border-amber-200/70 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300",
    order: 1,
  },
  waiting: {
    label: { zh: "等待反馈", en: "Waiting" },
    dot: "bg-sky-500",
    badge: "border-sky-200/70 bg-sky-50 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-300",
    order: 2,
  },
  done: {
    label: { zh: "完成", en: "Done" },
    dot: "bg-emerald-500",
    badge: "border-emerald-200/70 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300",
    order: 3,
  },
  closed: {
    label: { zh: "关闭", en: "Closed" },
    dot: "bg-zinc-400",
    badge: "border-transparent bg-muted text-muted-foreground",
    order: 4,
  },
};

export const CATEGORY_META: Record<IssueCategory, { label: Record<Locale, string>; badge: string }> = {
  bug: { label: { zh: "Bug", en: "Bug" }, badge: "border-border bg-card text-muted-foreground" },
  feature: { label: { zh: "新功能", en: "Feature" }, badge: "border-border bg-card text-muted-foreground" },
  ui: { label: { zh: "界面", en: "UI" }, badge: "border-border bg-card text-muted-foreground" },
  other: { label: { zh: "其他", en: "Other" }, badge: "border-border bg-card text-muted-foreground" },
};

export const PRIORITY_META: Record<IssuePriority, { label: Record<Locale, string>; badge: string; order: number }> = {
  urgent: { label: { zh: "紧急", en: "Urgent" }, badge: "border-red-200/70 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300", order: 0 },
  high: { label: { zh: "高", en: "High" }, badge: "border-orange-200/70 bg-orange-50 text-orange-700 dark:border-orange-900/50 dark:bg-orange-950/30 dark:text-orange-300", order: 1 },
  normal: { label: { zh: "普通", en: "Normal" }, badge: "border-border bg-card text-muted-foreground", order: 2 },
  low: { label: { zh: "低", en: "Low" }, badge: "border-border bg-card text-muted-foreground", order: 3 },
};

export function isIssueStatus(v: unknown): v is IssueStatus {
  return typeof v === "string" && (STATUSES as readonly string[]).includes(v);
}
export function isIssueCategory(v: unknown): v is IssueCategory {
  return typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
}
export function isIssuePriority(v: unknown): v is IssuePriority {
  return typeof v === "string" && (PRIORITIES as readonly string[]).includes(v);
}
