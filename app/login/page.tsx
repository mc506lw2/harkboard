import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogIn, ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDictionary, resolveLocale, translate } from "@/lib/i18n";
import { oauthUsable } from "@/lib/oauth";
import { Button } from "@/components/ui/button";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "登录" };

// OAuth2 回调失败时 ?oauth_error=xxx 对应的文案
const OAUTH_ERROR_KEY: Record<string, string> = {
  config: "login.oauthNotReady",
  denied: "login.oauthDenied",
  unlinked: "login.oauthUnlinked",
  conflict: "login.oauthConflict",
  suspended: "login.suspended",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ oauth_error?: string }>;
}) {
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const dict = getDictionary(locale);
  const t = (k: string) => translate(dict, k);
  const sp = await searchParams;

  const user = await getCurrentUser();
  if (user) redirect("/issues");

  const oauthReady = oauthUsable(cfg);
  const showPassword = cfg.loginMode !== "oauth2";
  const showOAuth = cfg.loginMode !== "password";
  const oauthError = sp.oauth_error;
  const errorText = oauthError
    ? t(OAUTH_ERROR_KEY[oauthError] ?? "login.oauthFailed")
    : null;

  return (
    <AuthShell
      settings={cfg}
      locale={locale}
      title={t("login.title")}
      subtitle={t("login.subtitle")}
      note={
        <>
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{cfg.loginNotice}</span>
        </>
      }
    >
      {errorText && (
        <p
          className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
          role="alert"
        >
          {errorText}
        </p>
      )}

      {showPassword && <LoginForm registerOpen={cfg.registerOpen} />}

      {showOAuth && oauthReady && (
        <>
          {showPassword && (
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              {t("login.or")}
              <span className="h-px flex-1 bg-border" />
            </div>
          )}
          <Button asChild className="w-full" size={showPassword ? "default" : "lg"}>
            <a href="/api/auth/oauth/start">
              <LogIn className="h-4 w-4" />
              {cfg.oauthLabel}
            </a>
          </Button>
        </>
      )}

      {showOAuth && !oauthReady && (
        <p className="mt-4 rounded-md border border-border bg-muted px-3 py-2 text-[13px] text-muted-foreground" role="status">
          {t("login.oauthNotReady")}
        </p>
      )}
    </AuthShell>
  );
}
