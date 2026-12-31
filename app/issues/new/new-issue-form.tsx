"use client";

import { useActionState, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { createIssueAction, type ActionState } from "@/actions/issues";
import { CATEGORIES, PRIORITIES, CATEGORY_META, PRIORITY_META } from "@/lib/status";
import { useI18n } from "@/components/i18n-provider";
import type { Locale } from "@/lib/i18n-dict";
import { AttachmentPicker } from "@/components/attachment-picker";

const ERROR_KEY: Record<string, string> = {
  title: "issue.errorTitle",
  titleLong: "issue.errorTitleLong",
  bodyLong: "issue.errorBodyLong",
  link: "issue.errorLink",
  forbidden: "common.forbidden",
};

export function NewIssueForm({
  locale,
  titleMax,
  bodyMax,
  maxImages,
  imageMaxMB,
  fileMaxMB,
}: {
  locale: Locale;
  titleMax: number;
  bodyMax: number;
  maxImages: number;
  imageMaxMB: number;
  fileMaxMB: number;
}) {
  const [state, formAction, pending] = useActionState<ActionState | undefined, FormData>(createIssueAction, undefined);
  const [uploading, setUploading] = useState(false);
  const router = useRouter();
  const { t } = useI18n();

  return (
    <form action={formAction} className="space-y-5 rounded-lg border bg-card p-5 shadow-sm sm:p-6">
      {state?.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">
          {t(ERROR_KEY[state.error] ?? "common.error", { n: state.error === "titleLong" ? titleMax : bodyMax })}
        </p>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="content">
          {t("issue.content")} <span className="font-normal text-muted-foreground">({t("issue.contentHelp")})</span>
        </Label>
        <Textarea
          id="content"
          name="content"
          required
          maxLength={titleMax + bodyMax + 10}
          rows={9}
          autoFocus
          placeholder={t("issue.contentPlaceholder")}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label>{t("issue.category")}</Label>
          <Select
            name="category"
            defaultValue="bug"
            options={CATEGORIES.map((c) => ({ value: c, label: CATEGORY_META[c].label[locale] }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t("issue.priority")}</Label>
          <Select
            name="priority"
            defaultValue="normal"
            options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_META[p].label[locale] }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="link">
            {t("issue.link")} <span className="font-normal text-muted-foreground">({t("issue.linkHelp")})</span>
          </Label>
          <Input id="link" name="link" type="url" maxLength={2048} placeholder="https://" />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t("issue.attachments")}</Label>
        <AttachmentPicker
          name="imageIds"
          maxCount={maxImages}
          imageMaxMB={imageMaxMB}
          fileMaxMB={fileMaxMB}
          onBusyChange={setUploading}
        />
      </div>

      <div className="flex items-center gap-2 border-t pt-5">
        <Button type="submit" disabled={pending || uploading}>
          {pending || uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {uploading ? t("issue.uploading") : pending ? t("issue.submitting") : t("issue.submit")}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()}>
          {t("issue.cancel")}
        </Button>
      </div>
    </form>
  );
}
