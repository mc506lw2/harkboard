import { AppShell, PublicShell } from "@/components/app-shell";
import { HomeLanding } from "@/components/home/home-sections";
import { getCurrentUser } from "@/lib/auth";
import { getHomeOverview } from "@/lib/home-data";
import { resolveLocale } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import "./home.css";

export default async function HomePage() {
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const user = await getCurrentUser();
  const canView = user ? true : cfg.isPublic;
  const overview = getHomeOverview();

  const landing = (
    <HomeLanding cfg={cfg} locale={locale} user={user} canView={canView} overview={overview} />
  );

  if (user) {
    return (
      <AppShell
        user={user}
        settings={cfg}
        locale={locale}
        recentIssues={overview.recent.map((r) => ({ id: r.id, title: r.title }))}
      >
        {landing}
      </AppShell>
    );
  }

  return (
    <PublicShell settings={cfg} locale={locale}>
      {landing}
    </PublicShell>
  );
}
