"use client";

import { useEffect, useState } from "react";
import { Moon, Sun, Monitor, Check } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

type Theme = "light" | "dark" | "system";

const STORAGE_KEY = "nexus_theme";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");
  const [mounted, setMounted] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    setMounted(true);
    const saved = localStorage.getItem(STORAGE_KEY) as Theme | null;
    if (saved === "light" || saved === "dark" || saved === "system") setTheme(saved);
  }, []);

  const apply = (next: Theme) => {
    setTheme(next);
    localStorage.setItem(STORAGE_KEY, next);
    const root = document.documentElement;
    if (next === "system") {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      root.dataset.theme = prefersDark ? "dark" : "light";
    } else {
      root.dataset.theme = next;
    }
  };

  // 监听系统主题变化
  useEffect(() => {
    if (!mounted || theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => {
      document.documentElement.dataset.theme = e.matches ? "dark" : "light";
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mounted, theme]);

  if (!mounted) {
    return (
      <Button variant="ghost" size="icon" aria-label={t("theme.label")} className="h-8 w-8">
        <Sun className="h-4 w-4" />
      </Button>
    );
  }

  const isDark = document.documentElement.dataset.theme === "dark";
  const options: { value: Theme; label: string; icon: React.ElementType }[] = [
    { value: "light", label: t("theme.light"), icon: Sun },
    { value: "dark", label: t("theme.dark"), icon: Moon },
    { value: "system", label: t("theme.system"), icon: Monitor },
  ];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("theme.label")}
          title={t("theme.label")}
          className="relative h-8 w-8 text-muted-foreground hover:text-foreground"
        >
          <Sun className={cn("h-4 w-4 transition-all duration-150", isDark ? "scale-0 -rotate-90" : "scale-100 rotate-0")} />
          <Moon className={cn("absolute h-4 w-4 transition-all duration-150", isDark ? "scale-100 rotate-0" : "scale-0 rotate-90")} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <div className="px-2.5 py-1.5 text-[11.5px] font-medium text-muted-foreground">{t("theme.label")}</div>
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => apply(o.value)} className={cn(theme === o.value && "bg-muted")}>
            <o.icon />
            <span className="flex-1">{o.label}</span>
            {theme === o.value && <Check className="h-3.5 w-3.5 text-foreground" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
