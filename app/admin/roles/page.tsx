import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listRoles, listIssues } from "@/lib/issues";
import { resolveLocale, getDictionary, translate } from "@/lib/i18n";
import { RoleCard } from "./role-card";
import { NewRoleForm } from "./new-role-form";

export const metadata: Metadata = { title: "角色与权限" };

export default async function RolesPage() {
  const admin = await requirePerm("role:view");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const t = (k: string) => translate(getDictionary(locale), k);
  const roles = listRoles();
  const recent = listIssues({ limit: 8 });

  return (
    <AppShell user={admin} settings={cfg} locale={locale} admin path="/admin/roles" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="ui-console">
        <h1 className="ui-h1">{t("admin.roles")}</h1>
        <p className="ui-lead">{t("admin.rolesDesc")}</p>

        <div className="mt-5 space-y-3">
          {roles.map((r) => (
            <RoleCard key={r.id} role={r} canEdit={admin.isOwner || r.key !== "owner"} isOwner={admin.isOwner} />
          ))}
        </div>

        {admin.isOwner && (
          <>
            <h2 className="mb-2.5 mt-8 ui-section-title">{t("admin.newRole")}</h2>
            <NewRoleForm />
          </>
        )}
      </div>
    </AppShell>
  );
}
