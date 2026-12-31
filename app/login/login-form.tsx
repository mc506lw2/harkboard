"use client";

import { useActionState } from "react";
import Link from "next/link";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, type LoginState } from "@/actions/auth";
import { useI18n } from "@/components/i18n-provider";

const ERROR_KEY: Record<NonNullable<LoginState["error"]>, string> = {
  invalid: "login.error",
  locked: "login.errorLocked",
  empty: "login.errorEmpty",
  suspended: "login.suspended",
  oauthOnly: "login.oauthOnly",
};

export function LoginForm({ registerOpen }: { registerOpen: boolean }) {
  const [state, formAction, pending] = useActionState<LoginState | undefined, FormData>(loginAction, undefined);
  const { t } = useI18n();

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="username">{t("login.username")}</Label>
        <Input id="username" name="username" autoComplete="username" required maxLength={32} placeholder="用户名" autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">{t("login.password")}</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required maxLength={72} />
      </div>
      {state?.error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">
          {t(ERROR_KEY[state.error])}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={pending}>
        <LogIn className="h-4 w-4" />
        {pending ? t("login.submitting") : t("login.submit")}
      </Button>
      {registerOpen && (
        <p className="pt-1 text-center text-[13px] text-muted-foreground">
          {t("login.register")}{" "}
          <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
            {t("login.registerLink")}
          </Link>
        </p>
      )}
    </form>
  );
}
