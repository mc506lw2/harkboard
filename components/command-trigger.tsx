"use client";

import { Search } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";

/** Header entry for the command palette. The palette itself stays mounted in AppShell. */
export function CommandTrigger() {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event("nexus:open-command"))}
      className="flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:border-muted-foreground/30 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card md:w-48 lg:w-56"
      aria-label={t("nav.cmdk")}
      title={t("nav.cmdk")}
    >
      <Search className="h-3.5 w-3.5 shrink-0" />
      <span className="hidden truncate md:inline">{t("nav.cmdk")}</span>
      <kbd className="ml-auto hidden rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[10px] leading-none text-muted-foreground md:inline">
        Ctrl K
      </kbd>
    </button>
  );
}
