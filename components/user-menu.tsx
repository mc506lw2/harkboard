"use client";

import Link from "next/link";
import { useTransition } from "react";
import { LayoutDashboard, Settings2, ChevronDown, LogOut, ListTodo } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/user-avatar";
import { useI18n } from "@/components/i18n-provider";
import { logoutAction } from "@/actions/auth";
import type { SessionUser } from "@/lib/auth";
import type { Locale } from "@/lib/i18n-dict";

export function UserMenu({ user, locale }: { user: SessionUser; locale: Locale }) {
  const { t } = useI18n();
  const admin = user.isOwner || user.roleKey === "admin";
  const name = user.displayName || user.username;
  const [signingOut, startSignOut] = useTransition();
  void locale;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="flex h-9 items-center gap-1.5 rounded-md px-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          aria-label={t("nav.userMenu")}
        >
          <UserAvatar name={name} avatarId={user.avatarUploadId} avatarIcon={user.avatarIcon} />
          <span className="hidden max-w-[7rem] truncate text-[13px] font-medium text-foreground lg:inline">{name}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <div className="px-2.5 py-2">
          <div className="truncate text-[13px] font-medium text-foreground">{name}</div>
          <div className="mt-0.5 truncate text-xs text-muted-foreground">
            @{user.username} · {user.roleName}
          </div>
        </div>
        <DropdownMenuSeparator />
        {admin && (
          <>
            <DropdownMenuItem asChild>
              <Link href="/admin">
                <LayoutDashboard />
                {t("admin.overview")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/admin/settings">
                <Settings2 />
                {t("admin.settings")}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem asChild>
          <Link href="/issues?mine=1">
            <ListTodo />
            {t("issues.mine")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={signingOut}
          onSelect={(e) => {
            e.preventDefault();
            startSignOut(async () => {
              await logoutAction();
            });
          }}
        >
          <LogOut />
          {t("nav.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
