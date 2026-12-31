import { SiteHeader } from "@/components/site-header";
import { CommandPalette } from "@/components/command-palette";
import { AdminSidebar, AdminMobileNav } from "@/components/admin-sidebar";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { toClientUser } from "@/lib/client-perms";
import type { SiteSettings } from "@/lib/settings";
import type { Locale } from "@/lib/i18n-dict";

export function AppShell({
  user,
  settings,
  locale,
  children,
  recentIssues = [],
  admin = false,
  path = "",
}: {
  user: SessionUser;
  settings: SiteSettings;
  locale: Locale;
  children: React.ReactNode;
  recentIssues?: { id: number; title: string }[];
  admin?: boolean;
  path?: string;
}) {
  const clientUser = toClientUser(user);
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader user={user} settings={settings} locale={locale} />
      {admin && <AdminMobileNav user={user} locale={locale} path={path} />}
      <div className={admin ? "flex flex-1" : "flex flex-1 flex-col"}>
        {admin && <AdminSidebar user={user} locale={locale} path={path} />}
        <main className={admin ? "page-enter min-w-0 flex-1" : "page-enter flex flex-1 flex-col"}>{children}</main>
      </div>
      <CommandPalette user={clientUser} issues={recentIssues} />
    </div>
  );
}

// 未登录时的简单壳：只有顶栏和内容
export function PublicShell({
  settings,
  locale,
  children,
}: {
  settings: SiteSettings;
  locale: Locale;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader user={null} settings={settings} locale={locale} />
      <main className="page-enter flex flex-1 flex-col">{children}</main>
    </div>
  );
}

export function Footer({ settings, locale }: { settings: SiteSettings; locale: Locale }) {
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:px-8">
        <span>{settings.footer}</span>
        <LocaleSwitcher compact />
      </div>
    </footer>
  );
}

export { Button, Link };
