import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Eye,
  Globe,
  LifeBuoy,
  LockKeyhole,
  MessageCircle,
  MessagesSquare,
  Paperclip,
  Pin,
  Shield,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Webhook,
  Workflow,
  Zap,
} from "lucide-react";
import { HeroDemo } from "./hero-demo";
import { ProductTour } from "./product-tour";
import { ScrollMotion } from "./scroll-motion";
import { HOME_COPY, type HomeCopy } from "./copy";
import type { SessionUser } from "@/lib/auth";
import type { HomeOverview } from "@/lib/home-data";
import type { Locale } from "@/lib/i18n-dict";
import type { SiteSettings } from "@/lib/settings";
import { logoUrl } from "@/lib/settings";
import { STATUS_META } from "@/lib/status";
import { timeAgo } from "@/lib/utils";

export type HomeLandingProps = {
  cfg: SiteSettings;
  locale: Locale;
  user: SessionUser | null;
  canView: boolean;
  overview: HomeOverview;
};

const CAP_ICONS = [SquarePen, Paperclip, MessagesSquare, Workflow, LockKeyhole, Bot, Webhook, ShieldCheck];

const FEATURE_ICONS: Record<string, typeof Zap> = {
  zap: Zap,
  eye: Eye,
  shield: Shield,
  globe: Globe,
  sparkles: Sparkles,
  chat: MessagesSquare,
};

export function HomeLanding({ cfg, locale, user, canView, overview }: HomeLandingProps) {
  const copy = HOME_COPY[locale];
  const canAdmin = !!user && (user.isOwner || user.roleKey === "admin");
  const primaryHref = user ? "/issues/new" : "/login";

  return (
    <div className="home-landing">
      <HeroBand cfg={cfg} locale={locale} primaryHref={primaryHref} />
      <CapabilityBand copy={copy} />
      <ProductTour locale={locale} />
      <DarkBand cfg={cfg} copy={copy} stats={overview.stats} />
      <RecentBand
        cfg={cfg}
        locale={locale}
        user={user}
        canView={canView}
        overview={overview}
        primaryHref={primaryHref}
        copy={copy}
      />
      <CtaFooter cfg={cfg} locale={locale} user={user} canAdmin={canAdmin} copy={copy} />
      <ScrollMotion />
    </div>
  );
}

function HeroBand({
  cfg,
  locale,
  primaryHref,
}: {
  cfg: SiteSettings;
  locale: Locale;
  primaryHref: string;
}) {
  const c = HOME_COPY[locale];
  const siteName = cfg.siteName.trim() || "Harkboard";
  const heroTitle = cfg.heroTitle.trim() || siteName;
  const heroSubtitle = cfg.heroSubtitle.trim();
  const lines = splitHeroTitle(heroTitle);
  const highlight = findTitleHighlight(lines);
  const cta = cfg.heroCta.trim() || (locale === "zh" ? "提交反馈" : "Submit feedback");
  const secondary = cfg.heroSecondary.trim() || (locale === "zh" ? "查看已有反馈" : "View feedback");

  return (
    <section className="home-band home-band--hero" aria-labelledby="home-hero-title">
      <div className="home-frame">
        <div className="home-hero-copy">
          <Link className="home-announce" href="/api/docs#webhooks">
            <span className="home-announce-tag">
              <Sparkles aria-hidden="true" />
              {c.announceTag}
            </span>
            <span>{c.announceText}</span>
            <ArrowRight aria-hidden="true" />
          </Link>

          <h1 id="home-hero-title" className="home-hero-title">
            {lines.map((line, i) => {
              const word = highlight && highlight.line === i ? highlight.word : null;
              const at = word ? line.indexOf(word) : -1;
              return (
                <span className="home-title-line" key={i}>
                  {word && at >= 0 ? (
                    <>
                      {line.slice(0, at)}
                      <span className="home-title-accent">{word}</span>
                      {line.slice(at + word.length)}
                    </>
                  ) : (
                    line
                  )}
                </span>
              );
            })}
          </h1>

          {heroSubtitle && <p className="home-hero-sub">{heroSubtitle}</p>}

          <div className="home-hero-actions">
            <Link className="home-btn home-btn--primary home-btn--lg" href={primaryHref}>
              {cta}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link className="home-btn home-btn--ghost home-btn--lg" href="/issues">
              {secondary}
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="home-hero-art">
          <div className="home-hero-window">
            <HeroDemo locale={locale} />
          </div>
        </div>
      </div>
    </section>
  );
}

function CapabilityBand({ copy }: { copy: HomeCopy }) {
  return (
    <section className="home-band home-band--caps" aria-labelledby="home-caps-title">
      <div className="home-frame">
        <h2 id="home-caps-title" className="home-sr-only">
          {copy.capabilitiesTitle}
        </h2>
        <div className="home-capgrid">
          {copy.capabilities.map((cap, i) => {
            const Icon = CAP_ICONS[i] ?? Sparkles;
            return (
              <div
                className="home-capcell"
                key={cap.title}
                data-reveal
                style={{ "--reveal-delay": `${Math.min(i, 7) * 45}ms` } as CSSProperties}
              >
                <Icon className="home-capicon" aria-hidden="true" />
                <span className="home-captext">
                  <strong>{cap.title}</strong>
                  <span>{cap.desc}</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function DarkBand({
  cfg,
  copy,
  stats,
}: {
  cfg: SiteSettings;
  copy: HomeCopy;
  stats: HomeOverview["stats"];
}) {
  const features = cfg.features;
  const showStats = cfg.showStats && stats.total > 0;
  if (features.length === 0 && !showStats) return null;

  const statItems = [
    { key: "total" as const, value: stats.total },
    { key: "done" as const, value: stats.done },
    { key: "comments" as const, value: stats.comments },
    { key: "active" as const, value: stats.active },
  ];

  return (
    <section className="home-band home-band--dark" aria-labelledby="home-dark-title">
      <div className="home-frame">
        <div className="home-dark-inner">
          <div className="home-dark-head" data-reveal>
            <h2 id="home-dark-title">{copy.dark.title}</h2>
            <p>{copy.dark.desc}</p>
          </div>

          {features.length > 0 && (
            <div className="home-dark-features">
              {features.map((f, i) => {
                const Icon = FEATURE_ICONS[f.icon] ?? Sparkles;
                return (
                  <div
                    className="home-dark-feature"
                    key={`${f.title}-${i}`}
                    data-reveal
                    style={{ "--reveal-delay": `${i * 80}ms` } as CSSProperties}
                  >
                    <span className="home-dark-feature-icon" aria-hidden="true">
                      <Icon />
                    </span>
                    <h3>{f.title}</h3>
                    <p>{f.desc}</p>
                  </div>
                );
              })}
            </div>
          )}

          {showStats && (
            <dl className="home-dark-stats">
              {statItems.map((item, i) => (
                <div
                  className="home-dark-stat"
                  key={item.key}
                  data-reveal
                  style={{ "--reveal-delay": `${60 + i * 70}ms` } as CSSProperties}
                >
                  <dd data-count-to={item.value}>{item.value}</dd>
                  <dt>{copy.dark.stats[item.key].label}</dt>
                  <p>{copy.dark.stats[item.key].hint}</p>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}

function RecentBand({
  cfg,
  locale,
  user,
  canView,
  overview,
  primaryHref,
  copy,
}: {
  cfg: SiteSettings;
  locale: Locale;
  user: SessionUser | null;
  canView: boolean;
  overview: HomeOverview;
  primaryHref: string;
  copy: HomeCopy;
}) {
  if (!canView) return null;
  const issues = overview.recent;
  const cta = cfg.heroCta.trim() || (locale === "zh" ? "提交反馈" : "Submit feedback");

  return (
    <section className="home-band home-band--recent" aria-labelledby="home-recent-title">
      <div className="home-frame">
        <div className="home-recent-head" data-reveal>
          <div>
            <h2 id="home-recent-title">{copy.recent.title}</h2>
            <p>{copy.recent.desc}</p>
          </div>
          <Link className="home-textlink" href="/issues">
            {copy.recent.viewAll}
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>

        {issues.length === 0 ? (
          <div className="home-recent-empty">
            <p>{copy.recent.empty}</p>
            <Link className="home-btn home-btn--primary" href={primaryHref}>
              {cta}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="home-recent-grid" data-count={Math.min(issues.length, 6)}>
            {issues.map((r, i) => (
              <Link
                key={r.id}
                href={`/issues/${r.id}`}
                className="home-recent-card"
                data-reveal
                style={{ "--reveal-delay": `${i * 55}ms` } as CSSProperties}
              >
                <div className="home-recent-top">
                  <span className="home-recent-status" data-status={r.status}>
                    <i aria-hidden="true" />
                    {STATUS_META[r.status].label[locale]}
                  </span>
                  <span className="home-recent-ids">
                    {r.pinned && (
                      <span className="home-recent-pin">
                        <Pin aria-hidden="true" />
                        {copy.recent.pinned}
                      </span>
                    )}
                    <span>#{r.id}</span>
                  </span>
                </div>
                <h3>{r.title}</h3>
                <div className="home-recent-meta">
                  <span className="home-recent-author">{r.authorDisplayName || r.authorName}</span>
                  <span className="home-recent-comments">
                    <MessageCircle aria-hidden="true" />
                    {r.commentCount} {copy.recent.commentsLabel}
                  </span>
                  <time dateTime={r.updatedAt}>{timeAgo(r.updatedAt, locale)}</time>
                  <ArrowUpRight className="home-recent-arrow" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function CtaFooter({
  cfg,
  locale,
  user,
  canAdmin,
  copy,
}: {
  cfg: SiteSettings;
  locale: Locale;
  user: SessionUser | null;
  canAdmin: boolean;
  copy: HomeCopy;
}) {
  const primaryHref = user ? "/issues/new" : "/login";
  const cta = cfg.heroCta.trim() || (locale === "zh" ? "提交反馈" : "Submit feedback");
  const secondary = cfg.heroSecondary.trim() || (locale === "zh" ? "查看已有反馈" : "View feedback");
  const siteName = cfg.siteName.trim() || "Harkboard";
  const logoSrc = logoUrl(cfg.logo);
  const footerText = cfg.footer.trim() || `© ${new Date().getFullYear()} ${siteName}. ${copy.footer.rights}.`;

  return (
    <section className="home-band home-band--cta" aria-labelledby="home-cta-title">
      <div className="home-frame">
        <div className="home-cta-main">
          <div className="home-cta-scan" aria-hidden="true" />
          <h2 id="home-cta-title" data-reveal>
            {copy.cta.title}
          </h2>
          <p data-reveal style={{ "--reveal-delay": "90ms" } as CSSProperties}>
            {copy.cta.desc}
          </p>
          <div className="home-cta-actions" data-reveal style={{ "--reveal-delay": "170ms" } as CSSProperties}>
            <Link className="home-btn home-btn--light home-btn--lg" href={primaryHref}>
              {cta}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link className="home-btn home-btn--outline-light home-btn--lg" href="/issues">
              {secondary}
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>

        <footer className="home-footer">
          <div className="home-footer-top">
            <div className="home-footer-brand">
              <Link href="/" className="home-brand">
                {logoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logoSrc} alt="" className="home-brand-logo" />
                ) : (
                  <span className="home-brand-mark" aria-hidden="true">
                    <LifeBuoy />
                  </span>
                )}
                <span>{siteName}</span>
              </Link>
              <p>{cfg.tagline || copy.cta.desc}</p>
            </div>

            <nav className="home-footer-col" aria-label={copy.footer.exploreTitle}>
              <h3>{copy.footer.exploreTitle}</h3>
              <Link href="/issues">{copy.footer.issues}</Link>
              <Link href={primaryHref}>{copy.footer.newIssue}</Link>
              <Link href="/api/docs">{copy.footer.docs}</Link>
            </nav>

            <nav className="home-footer-col" aria-label={copy.footer.accountTitle}>
              <h3>{copy.footer.accountTitle}</h3>
              <Link href="/api/docs#webhooks">{copy.footer.webhookDocs}</Link>
              <Link href="/api/v1/openapi.json">{copy.footer.openapi}</Link>
              {canAdmin && <Link href="/admin">{copy.footer.admin}</Link>}
              {!user && <Link href="/login">{copy.footer.login}</Link>}
              {!user && cfg.registerOpen && <Link href="/register">{copy.footer.register}</Link>}
            </nav>
          </div>

          <div className="home-footer-bottom">
            <span>{footerText}</span>
            <span>{siteName}</span>
          </div>
        </footer>
      </div>
    </section>
  );
}

function splitHeroTitle(title: string): string[] {
  const idx = title.search(/[，,]/);
  if (idx < 0 || idx === title.length - 1) return [title];
  return [title.slice(0, idx + 1), title.slice(idx + 1).trim()];
}

function findTitleHighlight(lines: string[]): { line: number; word: string } | null {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/AI/i);
    if (m) return { line: i, word: m[0] };
  }
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/下一步|改进|更快|更好/);
    if (m) return { line: i, word: m[0] };
  }
  return null;
}
