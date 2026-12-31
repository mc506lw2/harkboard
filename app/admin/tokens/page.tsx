import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listIssues, listRoles, listUsers } from "@/lib/issues";
import { listAllTokens } from "@/lib/tokens";
import { resolveLocale } from "@/lib/i18n";
import { formatDateTime } from "@/lib/utils";
import { CreateBotForm } from "./create-bot-form";
import { BotList } from "./bot-list";
import { TokenList } from "./token-list";

export const metadata: Metadata = { title: "AI 账号 & Token" };

export default async function TokensPage() {
  const admin = await requirePerm("user:create");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const [users, roles, recent, tokens] = [listUsers(), listRoles(), listIssues({ limit: 8 }), listAllTokens()];

  const bots = users.filter((u) => u.kind === "bot");
  const humans = users.filter((u) => u.kind === "human");

  return (
    <AppShell user={admin} settings={cfg} locale={locale} admin path="/admin/tokens" recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}>
      <div className="ui-console">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="ui-h1">AI 账号 & Token</h1>
            <p className="ui-lead max-w-2xl">
              给 AI 助手建一个独立账号，配一个 Token，它就能通过 API 读写反馈。
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/api/docs" target="_blank">
              接口文档
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <CreateBotForm roles={roles.filter((r) => r.key !== "owner")} currentUsername={admin.username} />
          <div className="rounded-lg border bg-card p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-[13px] font-medium text-foreground">怎么用</h2>
            <ol className="list-decimal space-y-2 pl-5 text-[13px] leading-relaxed text-muted-foreground marker:text-muted-foreground/70">
              <li>左边创建一个 AI 账号，比如「团队助手」。账号类型是 <code className="rounded bg-muted px-1">bot</code>，不能登录网页。</li>
              <li>创建后在下方列表里给它生成 Token，勾选权限范围（scope）。</li>
              <li>
                Token 明文只显示一次。把它交给 AI，请求时带{" "}
                <code className="rounded bg-muted px-1">Authorization: Bearer nxs_…</code>。
              </li>
              <li>
                接口规范在{" "}
                <a href="/api/docs" target="_blank" className="underline underline-offset-4">
                  /api/docs
                </a>
                ，机器可读版在{" "}
                <a href="/api/v1/openapi.json" target="_blank" className="underline underline-offset-4">
                  /api/v1/openapi.json
                </a>
                。
              </li>
            </ol>
            <div className="mt-4 overflow-x-auto rounded-md border bg-muted/40 p-3 font-mono text-xs leading-5 text-foreground">
              <div className="text-muted-foreground"># 示例</div>
              <div>curl -H "Authorization: Bearer nxs_…" \</div>
              <div className="pl-4">https://你的站点/api/v1/issues?status=open</div>
            </div>
          </div>
        </div>

        <h2 className="mb-2.5 mt-8 ui-section-title">AI 账号</h2>
        <BotList bots={bots} roles={roles} />

        <h2 className="mb-2.5 mt-8 flex items-center gap-2.5 ui-section-title">
          Token
          <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-normal leading-none text-muted-foreground">
            {tokens.filter((t) => !t.revokedAt && !t.isExpired).length} 个有效
          </span>
        </h2>
        <TokenList tokens={tokens} accounts={[...bots, ...humans].map((u) => ({ id: u.id, username: u.username, displayName: u.displayName, kind: u.kind, avatarIcon: u.avatarIcon }))} isOwner={admin.isOwner} />
      </div>
    </AppShell>
  );
}
