"use client";

import { useActionState, useTransition as ReactUseTransition } from "react";
import * as React from "react";
import { Pin, PinOff, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  STATUSES,
  PRIORITIES,
  CATEGORIES,
  STATUS_META,
  PRIORITY_META,
  CATEGORY_META,
  type IssueStatus,
  type IssuePriority,
  type IssueCategory,
} from "@/lib/status";
import { setFieldAction, deleteIssueAction, type UpdateFieldState } from "@/actions/issues";
import { canFromClient, type ClientUser } from "@/lib/client-perms";
import { useI18n } from "@/components/i18n-provider";
import type { Locale } from "@/lib/i18n-dict";

type Issue = {
  id: number;
  status: IssueStatus;
  priority: IssuePriority;
  category: IssueCategory;
  pinned: boolean;
  authorId: number;
  assigneeId: number | null;
  assigneeName: string | null;
  assigneeDisplayName: string | null;
};

export function IssueSidebar({
  issue,
  user,
  locale,
  assignees,
}: {
  issue: Issue;
  user: ClientUser | null;
  locale: Locale;
  assignees: { id: number; name: string }[];
}) {
  const { t } = useI18n();

  if (!user) return null;
  const canStatus = canFromClient(user, "issue:set.status");
  const canPriority = canFromClient(user, "issue:set.priority");
  const canCategory = canFromClient(user, "issue:set.category");
  const canAssign = canFromClient(user, "issue:assign");
  const canPin = canFromClient(user, "issue:pin");
  const canDelete =
    canFromClient(user, "issue:delete.any") ||
    (canFromClient(user, "issue:delete.own") && issue.authorId === user.id);

  if (!canStatus && !canPriority && !canCategory && !canAssign && !canPin && !canDelete) return null;

  return (
    <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
      <div className="space-y-4 rounded-lg border bg-card p-4 shadow-sm">
        <p className="text-[11px] font-medium text-muted-foreground">{locale === "zh" ? "属性" : "Fields"}</p>
        {canStatus && (
          <Field
            label={locale === "zh" ? "状态" : "Status"}
            field="status"
            issueId={issue.id}
            value={issue.status}
            options={STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label[locale] }))}
          />
        )}
        {canPriority && (
          <Field
            label={t("issue.priority")}
            field="priority"
            issueId={issue.id}
            value={issue.priority}
            options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_META[p].label[locale] }))}
          />
        )}
        {canCategory && (
          <Field
            label={t("issue.category")}
            field="category"
            issueId={issue.id}
            value={issue.category}
            options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_META[c].label[locale] }))}
          />
        )}
        {canAssign && <AssignField issueId={issue.id} value={issue.assigneeId} assignees={assignees} />}
        {(canPin || canDelete) && (
          <div className="flex flex-wrap gap-2 border-t pt-4">
            {canPin && <PinButton issueId={issue.id} pinned={issue.pinned} />}
            {canDelete && (
              <form
                action={async () => {
                  if (!confirm(t("issue.deleteConfirm"))) return;
                  await deleteIssueAction(issue.id);
                }}
              >
                <Button type="submit" variant="destructive" size="sm">
                  <Trash2 className="h-3.5 w-3.5" />
                  {t("issue.delete")}
                </Button>
              </form>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

// 选中即提交
function Field({
  label,
  field,
  issueId,
  value,
  options,
}: {
  label: string;
  field: "status" | "priority" | "category";
  issueId: number;
  value: string;
  options: { value: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState<UpdateFieldState | undefined, FormData>(
    (prev, fd) => setFieldAction(issueId, field, prev, fd),
    undefined,
  );
  const { t } = useI18n();

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <Select
        value={value}
        size="sm"
        disabled={pending}
        aria-label={label}
        options={options}
        onValueChange={(v) => {
          if (v === value) return;
          const fd = new FormData();
          fd.set(field, v);
          formAction(fd);
        }}
      />
      {state?.error === "forbidden" && <p className="text-xs text-red-600">{t("common.forbidden")}</p>}
    </div>
  );
}

function AssignField({
  issueId,
  value,
  assignees,
}: {
  issueId: number;
  value: number | null;
  assignees: { id: number; name: string }[];
}) {
  const [state, formAction, pending] = useActionState<UpdateFieldState | undefined, FormData>(
    (prev, fd) => setFieldAction(issueId, "assigneeId", prev, fd),
    undefined,
  );
  const { t } = useI18n();
  const current = value ? String(value) : "none";

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">{t("issues.assignee")}</p>
      <Select
        value={current}
        size="sm"
        disabled={pending}
        aria-label={t("issues.assignee")}
        options={[
          { value: "none", label: t("issues.unassigned") },
          ...assignees.map((a) => ({ value: String(a.id), label: a.name })),
        ]}
        onValueChange={(v) => {
          if (v === current) return;
          const fd = new FormData();
          fd.set("assigneeId", v === "none" ? "" : v);
          formAction(fd);
        }}
      />
      {state?.error === "forbidden" && <p className="text-xs text-red-600">{t("common.forbidden")}</p>}
    </div>
  );
}

function PinButton({ issueId, pinned }: { issueId: number; pinned: boolean }) {
  const [pending, startTransition] = React.useTransition();
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        const fd = new FormData();
        fd.set("pinned", pinned ? "0" : "1");
        startTransition(async () => {
          await setFieldAction(issueId, "pinned", undefined, fd);
        });
      }}
    >
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
      {pinned ? t("issue.logUnpin") : t("issue.logPin")}
    </Button>
  );
}
