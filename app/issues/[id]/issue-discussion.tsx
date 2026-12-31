"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, Lock, Send } from "lucide-react";
import { UserAvatar } from "@/components/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { addCommentAction, type ActionState } from "@/actions/issues";
import { AttachmentPicker } from "@/components/attachment-picker";
import { AttachmentView } from "@/components/attachment-view";
import type { AttachmentMeta } from "@/lib/upload-shared";
import { formatDateTime } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";
import type { Locale } from "@/lib/i18n-dict";

type Comment = {
  id: number;
  body: string;
  internal: boolean;
  createdAt: string;
  authorName: string;
  authorDisplayName: string | null;
  authorAvatarIcon: string | null;
  attachments: AttachmentMeta[];
};

export function IssueDiscussion({
  issueId,
  comments,
  total,
  locale,
  canInternal,
  canComment,
  maxAttachments,
  imageMaxMB,
  fileMaxMB,
}: {
  issueId: number;
  comments: Comment[];
  total: number;
  locale: Locale;
  canInternal: boolean;
  canComment: boolean;
  maxAttachments: number;
  imageMaxMB: number;
  fileMaxMB: number;
}) {
  const [internal, setInternal] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 发送成功后 +1，让附件选择器整个重建，顺带清空
  const [pickerKey, setPickerKey] = useState(0);
  const ref = useRef<HTMLTextAreaElement>(null);
  const { t } = useI18n();

  const [state, formAction, pending] = useActionState<ActionState | undefined, FormData>(
    (prev, fd) => addCommentAction(issueId, prev, fd),
    undefined,
  );

  // 依赖 state 对象本身：每次发成功都是新对象。只看 state?.ok 的话，连发两条第二条不会清空。
  useEffect(() => {
    if (state?.ok && ref.current) {
      ref.current.value = "";
      setInternal(false);
      setPickerKey((k) => k + 1);
    }
  }, [state]);

  return (
    <section className="mt-9">
      <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground">
        {t("issue.discussion")}
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-muted px-1.5 text-[11px] font-medium leading-none text-muted-foreground tabular">{total}</span>
      </h2>

      {comments.length === 0 ? (
        <p className="mb-4 text-[13px] text-muted-foreground">{t("issue.noComments")}</p>
      ) : (
        <ul className="space-y-4">
          {comments.map((c) => {
            const name = c.authorDisplayName || c.authorName;
            return (
              <li key={c.id} className="flex gap-3">
                <UserAvatar name={name} avatarIcon={c.authorAvatarIcon} className="mt-0.5 h-8 w-8 text-xs" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="font-medium">{name}</span>
                    {c.internal && (
                      <Badge className="border-amber-200/70 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                        <Lock className="h-3 w-3" />
                        {t("issue.commentInternal")}
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">{formatDateTime(c.createdAt, locale)}</span>
                  </div>
                  {c.body && (
                    <div
                      className={`mt-1.5 whitespace-pre-wrap break-words rounded-lg border px-3.5 py-2.5 text-[13.5px] leading-6 text-foreground ${
                        c.internal ? "border-amber-200/70 bg-amber-50/50 dark:border-amber-900/50 dark:bg-amber-950/20" : "bg-card"
                      }`}
                    >
                      {c.body}
                    </div>
                  )}
                  <AttachmentView items={c.attachments} compact />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canComment && (
        <form action={formAction} className="mt-5 space-y-3 rounded-lg border bg-card p-3.5 shadow-sm">
          <Textarea
            ref={ref}
            name="body"
            maxLength={2000}
            rows={3}
            placeholder={t("issue.commentPlaceholder")}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !uploading) {
                e.preventDefault();
                (e.currentTarget.form as HTMLFormElement)?.requestSubmit();
              }
            }}
          />
          <input type="hidden" name="internal" value={internal ? "1" : "0"} />
          <AttachmentPicker
            key={pickerKey}
            name="attachmentIds"
            maxCount={maxAttachments}
            imageMaxMB={imageMaxMB}
            fileMaxMB={fileMaxMB}
            compact
            onBusyChange={setUploading}
          />
          <div className="flex items-center justify-between gap-3">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              {state?.error && (
                <span className="text-red-600 dark:text-red-400">
                  {state.error === "forbidden"
                    ? t("common.forbidden")
                    : state.error === "empty"
                      ? t("issue.commentEmpty")
                      : state.error === "long"
                        ? t("issue.errorCommentLong")
                        : t("common.error")}
                </span>
              )}
              {canInternal && (
                <label className="flex cursor-pointer items-center gap-1.5">
                  <Checkbox checked={internal} onCheckedChange={(v) => setInternal(v === true)} className="h-3.5 w-3.5" />
                  <Lock className="h-3 w-3" />
                  {t("issue.commentInternal")}
                  <span className="text-muted-foreground/70">({t("issue.commentInternalHelp")})</span>
                </label>
              )}
            </span>
            <Button type="submit" size="sm" disabled={pending || uploading}>
              {pending || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {uploading ? t("issue.uploading") : t("issue.send")}
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
