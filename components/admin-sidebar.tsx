import Link from "next/link";
import { ArrowLeft, BarChart3, Bot, Languages, LayoutDashboard, LifeBuoy, ListChecks, Settings2, ShieldCheck, Users, Webhook } from "lucide-react";
import { cn } from "@/lib/utils";
import { can, type SessionUser } from "@/lib/auth";
import { getDictionary, translate, type Locale } from "@/lib/i18n";

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  perm: "issue:view" | "user:view" | "user:create" | "role:view" | "settings:view" | "i18n:edit" | "audit:view";
  exact?: boolean;
  site?: boolean;
};

export function AdminSidebar({
  user,
  locale,
  path,
}: {
  user: SessionUser;
  locale: Locale;
  path: string;
}) {
  const dict = getDictionary(locale);
  const t = (k: string) => translate(dict, k);
  const zh = locale === "zh";

  const items = ([
    { href: "/admin", label: t("admin.overview"), icon: LayoutDashboard, perm: "issue:view", exact: true },
    { href: "/admin/users", label: t("admin.users"), icon: Users, perm: "user:view" },
    { href: "/admin/tokens", label: "AI 账号 & Token", icon: Bot, perm: "user:create" },
    { href: "/admin/roles", label: t("admin.roles"), icon: ShieldCheck, perm: "role:view" },
    { href: "/admin/settings", label: t("admin.settings"), icon: Settings2, perm: "settings:view" },
    { href: "/admin/webhooks", label: "Webhook 推送", icon: Webhook, perm: "settings:view" },
    { href: "/admin/i18n", label: t("admin.i18n"), icon: Languages, perm: "i18n:edit" },
    { href: "/admin/audit", label: t("admin.audit"), icon: ListChecks, perm: "audit:view" },
    { href: "/issues", label: t("issues.title"), icon: BarChart3, perm: "issue:view", site: true },
  ] as NavItem[]).filter((i) => can(user, i.perm));

  const groups: { label: string; hrefs: string[] }[] = [
    { label: zh ? "管理" : "Manage", hrefs: ["/admin", "/admin/users", "/admin/tokens", "/admin/roles"] },
    { label: zh ? "配置" : "Configuration", hrefs: ["/admin/settings", "/admin/webhooks", "/admin/i18n"] },
    { label: zh ? "记录" : "Records", hrefs: ["/admin/audit"] },
    { label: zh ? "站点" : "Site", hrefs: ["/issues"] },
  ];

  return (
    <aside className="hidden w-60 shrink-0 border-r bg-sidebar lg:block">
      <div className="sticky top-14 flex h-[calc(100vh-3.5rem)] flex-col overflow-y-auto py-4">
        <div className="flex items-center gap-2 px-4 pb-3 text-[11px] font-medium text-muted-foreground">
          <LifeBuoy className="h-3.5 w-3.5" />
          {t("admin.title")}
        </div>
        <nav className="flex-1 px-2.5" aria-label={t("admin.title")}>
          {groups.map((g) => {
            const list = g.hrefs.map((h) => items.find((i) => i.href === h)).filter(Boolean) as NavItem[];
            if (list.length === 0) return null;
            return (
              <div key={g.label} className="mb-4">
                <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-medium text-muted-foreground/80">{g.label}</p>
                <ul className="space-y-0.5">
                  {list.map((item) => {
                    const active = item.exact ? path === item.href : path.startsWith(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "bg-sidebar-accent font-medium text-foreground"
                              : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
                          )}
                        >
                          <item.icon className={cn("h-4 w-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")} />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
        <div className="mt-auto border-t px-2.5 pt-3">
          <Link
            href="/"
            className="flex h-8 items-center gap-2.5 rounded-md px-2.5 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t("admin.backSite")}
          </Link>
        </div>
      </div>
    </aside>
  );
}

export function AdminMobileNav({ user, locale, path }: { user: SessionUser; locale: Locale; path: string }) {
  const dict = getDictionary(locale);
  const t = (k: string) => translate(dict, k);
  const items = ([
    { href: "/admin", label: t("admin.overview"), icon: LayoutDashboard, perm: "issue:view", exact: true },
    { href: "/admin/users", label: t("admin.users"), icon: Users, perm: "user:view" },
    { href: "/admin/tokens", label: "AI & Token", icon: Bot, perm: "user:create" },
    { href: "/admin/roles", label: t("admin.roles"), icon: ShieldCheck, perm: "role:view" },
    { href: "/admin/settings", label: t("admin.settings"), icon: Settings2, perm: "settings:view" },
    { href: "/admin/webhooks", label: "Webhook", icon: Webhook, perm: "settings:view" },
    { href: "/admin/i18n", label: t("admin.i18n"), icon: Languages, perm: "i18n:edit" },
    { href: "/admin/audit", label: t("admin.audit"), icon: ListChecks, perm: "audit:view" },
  ] as NavItem[]).filter((i) => can(user, i.perm));

  return (
    <nav className="flex gap-1 overflow-x-auto border-b bg-card px-3 py-2 lg:hidden" aria-label={t("admin.title")}>
      {items.map((item) => {
        const active = item.exact ? path === item.href : path.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
              active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
