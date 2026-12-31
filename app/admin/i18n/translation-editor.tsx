"use client";

import { useMemo, useState, useTransition } from "react";
import { Loader2, RotateCcw, Search, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveTranslationsAction, resetTranslationsAction } from "@/actions/admin";
import type { Locale } from "@/lib/i18n-dict";
import { useI18n } from "@/components/i18n-provider";

type Row = { key: string; default: string; custom: string | null };

export function TranslationEditor({ locale, rows }: { locale: Locale; rows: Row[] }) {
  const [q, setQ] = useState("");
  const [dirty, setDirty] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => r.key.toLowerCase().includes(s) || r.default.toLowerCase().includes(s) || (r.custom ?? "").toLowerCase().includes(s));
  }, [rows, q]);

  const dirtyCount = Object.keys(dirty).length;
  const { t } = useI18n();

  return (
    <div className="mt-4">
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("admin.i18nSearchPlaceholder")}
            aria-label={t("admin.i18nSearchPlaceholder")}
            className="h-8 w-64 max-w-full pl-8"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          {t("admin.i18nRows", { n: filtered.length })}
          {dirtyCount > 0 && ` · ${t("admin.i18nModifiedCount", { n: dirtyCount })}`}
        </span>
        <div className="ml-auto flex gap-2">
          <ResetButton locale={locale} />
        </div>
      </div>

      <form
        action={async (fd: FormData) => {
          fd.set("locale", locale);
          // 只提交有改动的
          for (const [k, v] of Object.entries(dirty)) fd.set(`t:${k}`, v);
          await saveTranslationsAction(undefined, fd);
        }}
        className="space-y-4"
      >
        <div className="relative overflow-x-auto rounded-lg border bg-card shadow-sm">
          <table className="ui-table min-w-[680px]">
            <thead>
              <tr>
                <th className="w-56">键</th>
                <th>默认</th>
                <th className="w-[40%]">自定义</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const val = dirty[r.key] ?? r.custom ?? "";
                const isDirty = r.key in dirty;
                const isCustom = !isDirty && r.custom !== null;
                return (
                  <tr key={r.key} className={isDirty ? "bg-amber-50/40 dark:bg-amber-950/10" : isCustom ? "bg-sky-50/30 dark:bg-sky-950/10" : ""}>
                    <td className="py-2 font-mono text-xs text-muted-foreground">{r.key}</td>
                    <td className="py-2 text-muted-foreground">{r.default}</td>
                    <td className="py-2">
                      <input
                        defaultValue={val}
                        placeholder={r.default}
                        aria-label={r.key}
                        onChange={(e) => {
                          const v = e.target.value;
                          setDirty((d) => {
                            const next = { ...d };
                            // 和已保存值一样就不算修改
                            if (v === (r.custom ?? "")) delete next[r.key];
                            else next[r.key] = v;
                            return next;
                          });
                        }}
                        className="h-8 w-full rounded-md border border-input bg-card px-2 text-[13px] text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-muted-foreground/40 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="sticky bottom-4 flex items-center gap-3 rounded-lg border bg-card p-2.5 shadow-md">
          <Button type="submit" size="sm">
            <Save className="h-4 w-4" />
            {t("admin.i18nSaveAll")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {dirtyCount > 0 ? t("admin.i18nPending", { n: dirtyCount }) : t("admin.i18nNoChanges")}
          </span>
        </div>
      </form>
    </div>
  );
}

function ResetButton({ locale }: { locale: Locale }) {
  const [pending, startTransition] = useTransition();
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() => {
        if (!confirm(t("admin.i18nClearConfirm", { locale: locale === "zh" ? "中文" : "English" }))) return;
        startTransition(async () => {
          await resetTranslationsAction(locale);
          window.location.reload();
        });
      }}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
      {t("admin.i18nClearCustom")}
    </Button>
  );
}
