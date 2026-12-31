"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { updateRoleAction, deleteRoleAction, type EditUserState } from "@/actions/users";
import { PERMISSIONS, PERMISSION_KEYS, type PermissionKey } from "@/lib/permissions";

type Role = {
  id: number;
  key: string;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  memberCount: number;
};

const GROUPS: { key: string; label: string; match: (k: PermissionKey) => boolean }[] = [
  { key: "issue", label: "反馈", match: (k) => k.startsWith("issue:") },
  { key: "user", label: "用户", match: (k) => k.startsWith("user:") },
  { key: "invite", label: "密令", match: (k) => k.startsWith("invite:") },
  { key: "role", label: "角色", match: (k) => k.startsWith("role:") },
  { key: "settings", label: "设置", match: (k) => k.startsWith("settings:") },
  { key: "i18n", label: "翻译", match: (k) => k.startsWith("i18n:") },
  { key: "audit", label: "日志", match: (k) => k.startsWith("audit:") },
];

export function RoleCard({ role, canEdit, isOwner }: { role: Role; canEdit: boolean; isOwner: boolean }) {
  const [state, formAction, pending] = useActionState<EditUserState | undefined, FormData>(
    (prev, fd) => updateRoleAction(role.id, prev, fd),
    undefined,
  );
  const [expanded, setExpanded] = useState(false);
  const [deleting, startDeleting] = useTransition();

  return (
    <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-medium text-foreground">{role.name}</span>
              <code className="ui-chip">{role.key}</code>
              {role.isSystem && <Badge variant="admin">系统</Badge>}
            </div>
            {role.description && <p className="mt-1 text-xs text-muted-foreground">{role.description}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="whitespace-nowrap text-xs text-muted-foreground">{role.memberCount} 人</span>
          {canEdit && (
            <Button type="button" variant="outline" size="sm" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
              {expanded ? "收起" : "编辑权限"}
            </Button>
          )}
        </div>
      </div>

      {!expanded && (
        <div className="flex flex-wrap gap-1.5 border-t px-4 py-3 sm:px-5">
          {role.permissions.length === 0 ? (
            <span className="text-xs text-muted-foreground">没有任何权限</span>
          ) : (
            role.permissions.slice(0, 12).map((p) => (
              <span key={p} className="rounded-md border bg-card px-1.5 py-0.5 text-[11px] leading-relaxed text-muted-foreground">
                {(PERMISSIONS as Record<string, string>)[p] ?? p}
              </span>
            ))
          )}
          {role.permissions.length > 12 && (
            <span className="text-[11px] text-muted-foreground">+{role.permissions.length - 12}</span>
          )}
        </div>
      )}

      {expanded && canEdit && (
        <form action={formAction} className="space-y-5 border-t px-4 py-4 sm:px-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={`role-name-${role.id}`} className="text-xs font-medium text-muted-foreground">名称</label>
              <Input id={`role-name-${role.id}`} name="name" defaultValue={role.name} maxLength={32} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`role-desc-${role.id}`} className="text-xs font-medium text-muted-foreground">说明</label>
              <Input id={`role-desc-${role.id}`} name="description" defaultValue={role.description ?? ""} maxLength={120} />
            </div>
          </div>

          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {GROUPS.map((g) => {
              const keys = PERMISSION_KEYS.filter(g.match);
              return (
                <fieldset key={g.key}>
                  <legend className="mb-2 text-[11px] font-medium text-muted-foreground">{g.label}</legend>
                  <div className="space-y-2">
                    {keys.map((k) => (
                      <label key={k} className="flex cursor-pointer items-start gap-2 text-[13px] leading-5 text-foreground">
                        <Checkbox name="permissions" value={k} defaultChecked={role.permissions.includes(k)} className="mt-0.5" />
                        {PERMISSIONS[k]}
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t pt-4">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              保存
            </Button>
            {!role.isSystem && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={deleting}
                onClick={() => {
                  if (!confirm(`删除角色「${role.name}」？`)) return;
                  startDeleting(async () => {
                    await deleteRoleAction(role.id);
                  });
                }}
              >
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                删除角色
              </Button>
            )}
            {state?.ok && <span className="text-[13px] text-emerald-700 dark:text-emerald-400">已保存</span>}
            {state?.error === "inUse" && <span className="text-[13px] text-red-600 dark:text-red-400">还有成员用这个角色，不能删</span>}
          </div>
        </form>
      )}
    </div>
  );
}
