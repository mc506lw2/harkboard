"use client";

import Link from "next/link";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { STATUSES, STATUS_META, type IssueStatus } from "@/lib/status";
import { cn } from "@/lib/utils";
import { FilterSelect } from "./filter-select";
import type { Locale } from "@/lib/i18n-dict";

type Patch = Record<string, string | undefined>;

export function FilterBar({
  counts,
  status,
  category,
  priority,
  q,
  mine,
  assigned,
  showMine,
  locale,
}: {
  counts: Record<IssueStatus | "all", number>;
  status?: IssueStatus;
  category?: string;
  priority?: string;
  q?: string;
  mine: boolean;
  assigned: boolean;
  showMine: boolean;
  locale: Locale;
}) {
  const build = (patch: Patch) => {
    const next = new URLSearchParams();
    const merged: Patch = {
      status,
      category,
      priority,
      q,
      mine: mine ? "1" : undefined,
      assigned: assigned ? "1" : undefined,
      ...patch,
    };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const s = next.toString();
    return `/issues${s ? `?${s}` : ""}`;
  };

  const hasFilter = !!status || !!category || !!priority || !!q || mine || assigned;

  return (
    <div className="mb-3 space-y-3">
      {/* 第一行：状态 Tab，下划线式，可横向滚动 */}
      <nav className="flex items-center gap-0.5 overflow-x-auto border-b" aria-label={locale === "zh" ? "按状态筛选" : "Filter by status"}>
        <Tab href={build({ status: undefined, mine: undefined, assigned: undefined })} active={!status && !mine && !assigned}>
          {locale === "zh" ? "全部" : "All"}
          <Count n={counts.all} active={!status && !mine && !assigned} />
        </Tab>
        {STATUSES.map((s) => (
          <Tab key={s} href={build({ status: s, mine: undefined, assigned: undefined })} active={status === s}>
            {STATUS_META[s].label[locale]}
            <Count n={counts[s]} active={status === s} />
          </Tab>
        ))}
        {showMine && (
          <Tab href={build({ mine: "1", status: undefined, assigned: undefined })} active={mine}>
            {locale === "zh" ? "我提交的" : "Mine"}
          </Tab>
        )}
        {showMine && (
          <Tab href={build({ assigned: "1", status: undefined, mine: undefined })} active={assigned}>
            {locale === "zh" ? "指派给我" : "Assigned to me"}
          </Tab>
        )}
      </nav>

      {/* 第二行：筛选 + 搜索 */}
      <div className="flex flex-wrap items-center gap-2">
        <FilterSelect
          param="category"
          value={category}
          placeholder={locale === "zh" ? "分类" : "Category"}
          options={[
            { value: "bug", label: locale === "zh" ? "Bug" : "Bug" },
            { value: "feature", label: locale === "zh" ? "新功能" : "Feature" },
            { value: "ui", label: locale === "zh" ? "界面" : "UI" },
            { value: "other", label: locale === "zh" ? "其他" : "Other" },
          ]}
          build={build}
        />
        <FilterSelect
          param="priority"
          value={priority}
          placeholder={locale === "zh" ? "优先级" : "Priority"}
          options={[
            { value: "urgent", label: locale === "zh" ? "紧急" : "Urgent" },
            { value: "high", label: locale === "zh" ? "高" : "High" },
            { value: "normal", label: locale === "zh" ? "普通" : "Normal" },
            { value: "low", label: locale === "zh" ? "低" : "Low" },
          ]}
          build={build}
        />
        <SearchBox defaultValue={q} build={build} locale={locale} />
        {hasFilter && (
          <Link
            href="/issues"
            className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title={locale === "zh" ? "清除筛选" : "Clear filters"}
          >
            <X className="h-3.5 w-3.5" />
            {locale === "zh" ? "清除" : "Clear"}
          </Link>
        )}
        <span className="ml-auto whitespace-nowrap text-xs tabular text-muted-foreground">
          {locale === "zh" ? `共 ${counts.all} 条` : `${counts.all} total`}
        </span>
      </div>
    </div>
  );
}

function Tab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "-mb-px inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "border-foreground font-medium text-foreground"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

function Count({ n, active }: { n: number; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded px-1 text-[11px] font-medium leading-none tabular",
        active ? "bg-muted text-foreground" : "text-muted-foreground/80",
      )}
    >
      {n}
    </span>
  );
}

function SearchBox({ defaultValue, build, locale }: { defaultValue?: string; build: (p: Patch) => string; locale: Locale }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const v = new FormData(e.currentTarget).get("q");
        window.location.href = build({ q: typeof v === "string" && v.trim() ? v.trim() : undefined });
      }}
      className="relative"
      role="search"
    >
      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        name="q"
        defaultValue={defaultValue}
        placeholder={locale === "zh" ? "搜索" : "Search"}
        aria-label={locale === "zh" ? "搜索反馈" : "Search feedback"}
        className="h-8 w-40 pl-8 lg:w-56"
        key={defaultValue ?? ""}
      />
    </form>
  );
}
