import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listInviteCodes, listRoles, listUsers, listIssues } from "@/lib/issues";
import { resolveLocale, getDictionary, translate } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";
import { CreateUserForm } from "./create-user-form";
import { InviteCodes } from "./invite-codes";
import { UsersTable } from "./users-table";

export const metadata: Metadata = { title: "用户管理" };

export default async function UsersPage() {
  const admin = await requirePerm("user:view");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const t = (k: string) => translate(getDictionary(locale), k);
  const [rows, roles, codes, recent] = [
    listUsers(),
    listRoles(),
    listInviteCodes(),
    listIssues({ limit: 8 }),
  ];

  return (
    <AppShell user={admin} settings={cfg} locale={locale} admin path="/admin/users" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="ui-console">
        <h1 className="ui-h1">{t("admin.users")}</h1>
        <p className="ui-lead">{t("admin.usersDesc")}</p>

        <div className="mt-5">
          <CreateUserForm roles={roles} />
        </div>

        <InviteCodes rows={codes} roles={roles} />

        <h2 className="mb-2.5 mt-8 ui-section-title">{t("admin.existingUsers")}</h2>
        <UsersTable users={rows} roles={roles} isOwner={admin.isOwner} />
      </div>
    </AppShell>
  );
}
