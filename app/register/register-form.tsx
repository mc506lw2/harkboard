"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerAction, type RegisterState } from "@/actions/register";
import { useI18n } from "@/components/i18n-provider";

export function RegisterForm({ inviteMode, passwordMin }: { inviteMode: boolean; passwordMin: number }) {
  const [state, formAction, pending] = useActionState<RegisterState | undefined, FormData>(registerAction, undefined);
  const [username, setUsername] = useState("");
  const { t } = useI18n();

  const errorKey: Record<NonNullable<RegisterState["error"]>, string> = {
    code: "register.errorCode",
    exists: "register.errorExists",
    username: "register.errorUsername",
    password: "register.errorPassword",
    closed: "register.closed",
  };

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="username">账号</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          required
          maxLength={32}
          placeholder="letters, digits, _"
          autoFocus
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">密码</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={passwordMin}
          maxLength={72}
          placeholder={`≥ ${passwordMin}`}
        />
      </div>
      {inviteMode && (
        <div className="space-y-1.5">
          <Label htmlFor="code">
            {t("register.code")} <span className="font-normal text-muted-foreground">({t("register.codeHelp")})</span>
          </Label>
          <Input
            id="code"
            name="code"
            required
            placeholder="ABCD-EFGH-JKMN"
            className="font-mono uppercase tracking-wider"
            autoComplete="off"
          />
        </div>
      )}
      {state?.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">
          {t(errorKey[state.error], { min: passwordMin })}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        <UserPlus className="h-4 w-4" />
        {pending ? t("register.submitting") : t("register.submit")}
      </Button>
      <p className="pt-1 text-center text-[13px] text-muted-foreground">
        {t("register.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          {t("register.loginLink")}
        </Link>
      </p>
    </form>
  );
}
