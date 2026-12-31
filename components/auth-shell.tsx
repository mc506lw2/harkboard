import Link from "next/link";
import { Brand } from "@/components/site-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import type { SiteSettings } from "@/lib/settings";
import type { Locale } from "@/lib/i18n-dict";

/** 登录/注册共用的干净壳：顶栏只有品牌与显示偏好，内容左对齐单列。 */
export function AuthShell({
  settings,
  locale,
  title,
  subtitle,
  children,
  note,
}: {
  settings: SiteSettings;
  locale: Locale;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  note?: React.ReactNode;
}) {
  void locale;
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Brand settings={settings} />
          <span className="truncate text-[13.5px] font-semibold tracking-[-0.005em] text-foreground">{settings.siteName}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-0.5">
          <ThemeToggle />
          <LocaleSwitcher compact />
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-16 pt-6 sm:pt-10">
        <div className="w-full max-w-[380px]">
          <div className="mb-6">
            <h1 className="text-[24px] font-semibold tracking-[-0.02em] text-foreground">{title}</h1>
            {subtitle && <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{subtitle}</p>}
          </div>
          <div className="rounded-xl border border-border bg-card p-6 shadow-sm">{children}</div>
          {note && <div className="mt-4 flex items-start justify-center gap-1.5 text-center text-xs leading-relaxed text-muted-foreground">{note}</div>}
        </div>
      </main>
    </div>
  );
}
