"use client";

import { useTransition } from "react";
import { Globe, Check } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { setLocaleAction } from "@/actions/register";
import { useI18n } from "@/components/i18n-provider";
import { LOCALES, LOCALE_LABELS } from "@/lib/i18n-dict";

export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  const { locale, t } = useI18n();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={compact ? "icon" : "sm"}
          disabled={pending}
          aria-label={t("common.language")}
          title={t("common.language")}
          className={compact ? "h-8 w-8 text-muted-foreground hover:text-foreground" : undefined}
        >
          <Globe className="h-4 w-4" />
          {!compact && <span>{LOCALE_LABELS[locale]}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {LOCALES.map((l) => (
          <DropdownMenuItem
            key={l}
            onClick={() => {
              if (l === locale) return;
              startTransition(async () => {
                await setLocaleAction(l);
                // 语言 cookie 改了，整页刷新拿到新词典
                window.location.reload();
              });
            }}
            className={l === locale ? "bg-muted" : ""}
          >
            <Globe />
            <span className="flex-1">{LOCALE_LABELS[l]}</span>
            {l === locale && <Check className="h-3.5 w-3.5 text-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
