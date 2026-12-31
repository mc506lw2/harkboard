"use client";

import { useActionState, useState } from "react";
import { Check, Copy, Dices, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createUserAction, generatePasswordAction, type CreateUserState } from "@/actions/users";
import { useI18n } from "@/components/i18n-provider";
import { useCopy } from "@/components/use-copy";

type Role = { id: number; key: string; name: string };

export function CreateUserForm({ roles }: { roles: Role[] }) {
  const [state, formAction, pending] = useActionState<CreateUserState | undefined, FormData>(createUserAction, undefined);
  const [generating, setGenerating] = useState(false);
  const { copied, copy } = useCopy();
  const { t } = useI18n();

  const created = state?.created;
  const memberRole = roles.find((r) => r.key === "member") ?? roles[0];

  async function randomize() {
    setGenerating(true);
    try {
      const pwd = await generatePasswordAction();
      const input = document.querySelector<HTMLInputElement>('input[name="password"]');
      if (input) {
        input.value = pwd;
        input.focus();
      }
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <form action={formAction} className="space-y-4 rounded-lg border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-[13px] font-medium text-foreground">
          <UserPlus className="h-4 w-4" />
          {t("admin.createUser")}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="username">{t("admin.username")}</Label>
            <Input id="username" name="username" required maxLength={32} placeholder="letters, digits, _" autoComplete="off" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">
              {t("admin.password")} <span className="font-normal text-muted-foreground">({t("admin.passwordAuto")})</span>
            </Label>
            <div className="flex gap-2">
              <Input id="password" name="password" autoComplete="new-password" maxLength={72} placeholder="auto" />
              <Button type="button" variant="outline" size="icon" onClick={randomize} title={t("admin.passwordGenerate")}>
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Dices className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>{t("admin.role")}</Label>
            <Select
              name="roleId"
              aria-label={t("admin.role")}
              defaultValue={String(memberRole?.id ?? "")}
              options={roles
                .filter((r) => r.key !== "owner")
                .map((r) => ({ value: String(r.id), label: r.name }))}
            />
          </div>
        </div>
        {state?.error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">
            {state.error === "exists" ? "这个账号已经存在了" : state.error === "username" ? "账号格式不对" : state.error === "role" ? "角色不对" : "出错了"}
          </p>
        )}
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          {t("admin.create")}
        </Button>
      </form>

      <Dialog open={!!created} onOpenChange={(v) => !v && window.location.reload()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("admin.createdTitle")}</DialogTitle>
            <DialogDescription>{t("admin.createdDesc")}</DialogDescription>
          </DialogHeader>
          {created && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border bg-muted/40 px-3.5 py-3 text-[13px]">
                <span className="text-muted-foreground">{t("admin.username")}</span>
                <span className="break-all font-mono text-foreground">{created.username}</span>
                <span className="text-muted-foreground">{t("admin.password")}</span>
                <span className="break-all font-mono text-foreground">{created.password}</span>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={() => copy(`账号：${created.username}\n密码：${created.password}`)}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? t("admin.copied") : t("admin.copy")}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => window.location.reload()}>
                  {t("admin.done")}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
