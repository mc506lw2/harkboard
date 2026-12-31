"use client";

import { useActionState, useState, useTransition } from "react";
import { Loader2, MoreHorizontal, Pencil, Ban, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { updateUserAction, toggleUserStatusAction, type EditUserState } from "@/actions/users";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { formatDateTime } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";

type UserRow = {
  id: number;
  username: string;
  displayName: string | null;
  email: string | null;
  avatarIcon: string | null;
  kind: "human" | "bot";
  status: "active" | "suspended";
  lastLoginAt: string | null;
  createdAt: string;
  roleId: number;
  roleKey: string;
  roleName: string;
  issueCount: number;
};

type Role = { id: number; key: string; name: string };

export function UsersTable({ users, roles, isOwner }: { users: UserRow[]; roles: Role[]; isOwner: boolean }) {
  const [editing, setEditing] = useState<UserRow | null>(null);
  const { t } = useI18n();

  return (
    <>
      <div className="relative overflow-x-auto rounded-lg border bg-card shadow-sm">
        <table className="ui-table min-w-[820px]">
          <thead>
            <tr>
              <th>{t("admin.username")}</th>
              <th>{t("admin.role")}</th>
              <th>{t("admin.status")}</th>
              <th>{t("admin.issueCount")}</th>
              <th>{t("admin.lastLogin")}</th>
              <th>{t("admin.createdAt")}</th>
              <th aria-label="操作" />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isOwnerRow = u.roleKey === "owner";
              return (
                <tr key={u.id} className={u.status === "suspended" ? "text-muted-foreground" : ""}>
                  <td>
                    <div className="flex items-center gap-2">
                      <UserAvatar name={u.displayName || u.username} avatarIcon={u.avatarIcon} className="h-6 w-6 text-[11px]" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{u.displayName || u.username}</p>
                        {u.displayName && <p className="truncate text-xs text-muted-foreground">@{u.username}</p>}
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge variant={u.roleKey === "owner" ? "default" : "outline"}>{u.roleName}</Badge>
                  </td>
                  <td>
                    {u.status === "active" ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        {t("admin.active")}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-red-600 dark:text-red-400">
                        <Ban className="h-3 w-3" />
                        {t("admin.suspended")}
                      </span>
                    )}
                  </td>
                  <td className="tabular">{u.issueCount}</td>
                  <td className="whitespace-nowrap text-muted-foreground">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "—"}</td>
                  <td className="whitespace-nowrap text-muted-foreground">{formatDateTime(u.createdAt)}</td>
                  <td className="text-right">
                    {!isOwnerRow && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Actions">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>@{u.username}</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setEditing(u)}>
                            <Pencil />
                            {t("common.edit")}
                          </DropdownMenuItem>
                          <SuspendItem userId={u.id} suspended={u.status === "suspended"} />
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <EditUserDialog user={editing} roles={roles} isOwner={isOwner} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

function SuspendItem({ userId, suspended }: { userId: number; suspended: boolean }) {
  const [pending, startTransition] = useTransition();
  const { t } = useI18n();
  return (
    <DropdownMenuItem
      onSelect={(e) => {
        e.preventDefault();
        startTransition(async () => {
          await toggleUserStatusAction(userId);
        });
      }}
      className={suspended ? "" : "text-red-600 focus:bg-red-50 dark:text-red-400 dark:focus:bg-red-950/40"}
    >
      {suspended ? <CheckCircle2 /> : <Ban />}
      {suspended ? t("admin.activate") : t("admin.suspend")}
    </DropdownMenuItem>
  );
  void pending;
}

function EditUserDialog({ user, roles, isOwner, onClose }: { user: UserRow; roles: Role[]; isOwner: boolean; onClose: () => void }) {
  const [state, formAction, pending] = useActionState<EditUserState | undefined, FormData>(
    (prev, fd) => updateUserAction(user.id, prev, fd),
    undefined,
  );
  const { t } = useI18n();

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("common.edit")} @{user.username}</DialogTitle>
          <DialogDescription>修改显示名、邮箱、角色或重置密码。</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="displayName">显示名</Label>
              <Input id="displayName" name="displayName" defaultValue={user.displayName ?? ""} maxLength={32} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="email">邮箱</Label>
              <Input id="email" name="email" type="email" defaultValue={user.email ?? ""} maxLength={120} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t("admin.role")}</Label>
            <Select
              name="roleId"
              aria-label={t("admin.role")}
              defaultValue={String(user.roleId)}
              options={roles
                .filter((r) => isOwner || r.key !== "owner")
                .map((r) => ({ value: String(r.id), label: r.name }))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="newPassword">
              重置密码 <span className="font-normal text-muted-foreground">(留空不改)</span>
            </Label>
            <Input id="newPassword" name="password" type="password" autoComplete="new-password" maxLength={72} placeholder="••••••" />
          </div>
          {state?.error && (
            <p className="text-[13px] text-red-600 dark:text-red-400">
              {state.error === "selfRole" ? "不能改自己的角色" : state.error === "email" ? "邮箱格式不对" : state.error === "passwordShort" ? "密码至少 6 位" : t("common.error")}
            </p>
          )}
          {state?.ok && <p className="text-[13px] text-emerald-700 dark:text-emerald-400">{t("admin.saved")}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("common.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
