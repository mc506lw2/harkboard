import Link from "next/link";
import { LifeBuoy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/user-avatar";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { CommandTrigger } from "@/components/command-trigger";
import { HeaderNavLink } from "@/components/nav-link";
import type { SessionUser } from "@/lib/auth";
import { logoUrl, type SiteSettings } from "@/lib/settings";
import { getDictionary, translate, type Locale } from "@/lib/i18n";

export function SiteHeader({
  user,
  settings,
  locale,
}: {
  user: SessionUser | null;
  settings: SiteSettings;
  locale: Locale;
}) {
  const dict = getDictionary(locale);
  const t = (k: string, v?: Record<string, string | number>) => translate(dict, k, v);
  const isAdmin = user && (user.isOwner || user.roleKey === "admin");

  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="flex h-14 w-full items-center gap-2 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          aria-label={settings.siteName}
        >
          <Brand settings={settings} />
          <span className="hidden truncate text-[13.5px] font-semibold tracking-[-0.005em] text-foreground sm:inline">
            {settings.siteName}
          </span>
        </Link>
        <span className="mx-1.5 hidden h-4 w-px bg-border sm:block" aria-hidden />
        <nav className="flex items-center gap-0.5" aria-label="主导航">
          <HeaderNavLink href="/issues">{t("nav.issues")}</HeaderNavLink>
          {isAdmin && <HeaderNavLink href="/admin">{t("nav.admin")}</HeaderNavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
          {user && <CommandTrigger />}
          <ThemeToggle />
          <LocaleSwitcher compact />
          {user ? (
            <UserMenu user={user} locale={locale} />
          ) : (
            <Button asChild size="sm" className="ml-1">
              <Link href="/login">{t("login.title")}</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

export function Brand({ settings }: { settings: SiteSettings }) {
  const src = logoUrl(settings.logo);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="h-7 w-7 shrink-0 rounded-md object-cover" />;
  }
  return (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
      <LifeBuoy className="h-4 w-4" />
    </span>
  );
}

export { UserAvatar };
