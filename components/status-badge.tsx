import { cn } from "@/lib/utils";
import { STATUS_META, type IssueStatus } from "@/lib/status";
import type { Locale } from "@/lib/i18n-dict";

export function StatusBadge({ status, locale = "zh", className }: { status: IssueStatus; locale?: Locale; className?: string }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium leading-none",
        meta.badge,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label[locale]}
    </span>
  );
}
