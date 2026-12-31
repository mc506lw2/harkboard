import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getDictionary, resolveLocale, translate } from "@/lib/i18n";
import { AuthShell } from "@/components/auth-shell";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "注册" };

export default async function RegisterPage() {
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const dict = getDictionary(locale);
  const t = (k: string) => translate(dict, k);

  const user = await getCurrentUser();
  if (user) redirect("/issues");

  const closed = !cfg.registerOpen;

  return (
    <AuthShell
      settings={cfg}
      locale={locale}
      title={t("register.title")}
      subtitle={cfg.registerMode === "invite" ? t("register.subtitle") : cfg.siteName}
      note={
        cfg.registerMode === "invite" && !closed ? (
          <>
            <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{t("register.noCode")}</span>
          </>
        ) : undefined
      }
    >
      {closed ? (
        <p className="rounded-md border border-border bg-muted px-3 py-3 text-center text-[13px] text-muted-foreground">
          {t("register.closed")}
        </p>
      ) : (
        <RegisterForm inviteMode={cfg.registerMode === "invite"} passwordMin={cfg.passwordMin} />
      )}
    </AuthShell>
  );
}
