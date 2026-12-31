"use client";

import { useActionState, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createInviteCodeAction, deleteInviteCodeAction, type InviteCodeState } from "@/actions/users";
import { formatDateTime } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";
import { useCopy } from "@/components/use-copy";

type CodeRow = {
  id: number;
  code: string;
  maxUses: number | null;
  usedCount: number;
  note: string | null;
  roleName: string;
  createdAt: string;
};

type Role = { id: number; key: string; name: string };

export function InviteCodes({ rows, roles }: { rows: CodeRow[]; roles: Role[] }) {
  const [state, formAction, pending] = useActionState<InviteCodeState | undefined, FormData>(createInviteCodeAction, undefined);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { copy: copyText } = useCopy(1200);
  const { t } = useI18n();
  const created = state?.created;
  const memberRole = roles.find((r) => r.key === "member") ?? roles[0];

  const allRows = created && !rows.some((r) => r.code === created)
    ? [{ id: -1, code: created, maxUses: null, usedCount: 0, note: null, roleName: memberRole?.name ?? "", createdAt: "" }, ...rows]
    : rows;

  async function copy(code: string) {
    if (await copyText(code)) {
      setCopiedKey(code);
      setTimeout(() => setCopiedKey(null), 1200);
    }
  }

  return (
    <section className="mt-8">
      <h2 className="ui-section-title flex items-center gap-2">
        <KeyRound className="h-4 w-4" />
        {t("admin.inviteCodes")}
      </h2>
      <p className="mb-3 mt-1 text-[13px] text-muted-foreground">{t("admin.inviteDesc")}</p>

      <form action={formAction} className="mb-3 flex flex-wrap items-end gap-2.5 rounded-lg border bg-card p-3.5 shadow-sm">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="note" className="text-xs leading-4">
            {t("admin.inviteNote")} <span className="font-normal text-muted-foreground">({t("admin.inviteNoteOptional")})</span>
          </Label>
          <Input id="note" name="note" maxLength={50} placeholder="" className="h-8 w-36" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="maxUses" className="text-xs leading-4">
            {t("admin.inviteUses")} <span className="font-normal text-muted-foreground">({t("admin.inviteUsesUnlimited")})</span>
          </Label>
          <Input id="maxUses" name="maxUses" type="number" min={1} max={999} placeholder="∞" className="h-8 w-20" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs leading-4">{t("admin.inviteRole")}</Label>
          <Select
            name="roleId"
            aria-label={t("admin.inviteRole")}
            defaultValue={String(memberRole?.id ?? "")}
            size="sm"
            className="w-32"
            options={roles
              .filter((r) => r.key !== "owner")
              .map((r) => ({ value: String(r.id), label: r.name }))}
          />
        </div>
        <Button type="submit" size="sm" disabled={pending} className="h-8">
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          {t("admin.inviteGenerate")}
        </Button>
        {state?.error && <span className="text-xs text-red-600 dark:text-red-400">{state.error === "uses" ? "次数填 1–999" : "出错了"}</span>}
      </form>

      <div className="relative overflow-x-auto rounded-lg border bg-card shadow-sm">
        <table className="ui-table min-w-[760px]">
          <thead>
            <tr>
              <th>{t("admin.inviteCodes")}</th>
              <th>{t("admin.inviteNote")}</th>
              <th>{t("admin.inviteRole")}</th>
              <th>{t("admin.inviteUses")}</th>
              <th>{t("admin.createdAt")}</th>
              <th aria-label="操作" />
            </tr>
          </thead>
          <tbody>
            {allRows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-muted-foreground">
                  {t("admin.inviteEmpty")}
                </td>
              </tr>
            )}
            {allRows.map((r) => {
              const exhausted = r.maxUses !== null && r.usedCount >= r.maxUses;
              return (
                <tr key={r.id} className={exhausted ? "text-muted-foreground" : ""}>
                  <td>
                    <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs tracking-wider text-foreground">{r.code}</code>
                  </td>
                  <td>{r.note || <span className="text-muted-foreground">—</span>}</td>
                  <td>{r.roleName}</td>
                  <td className="tabular">
                    {r.usedCount} / {r.maxUses ?? "∞"}
                    {exhausted && <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{t("admin.inviteUsed")}</span>}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">{r.createdAt ? formatDateTime(r.createdAt) : "刚刚"}</td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1">
                      {!exhausted && (
                        <Button type="button" variant="ghost" size="sm" onClick={() => copy(r.code)}>
                          {copiedKey === r.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          {copiedKey === r.code ? t("admin.copied") : t("admin.copyCode")}
                        </Button>
                      )}
                      {r.id > 0 && (
                        <form action={async () => {
                          await deleteInviteCodeAction(r.id);
                        }}>
                          <Button type="submit" variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-red-600 dark:hover:text-red-400">
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </form>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
