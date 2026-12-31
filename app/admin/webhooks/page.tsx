import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { requirePerm } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { listIssues } from "@/lib/issues";
import { resolveLocale } from "@/lib/i18n";
import { listWebhookDeliveries, listWebhooks } from "@/lib/webhooks";
import { parseWebhookEvents } from "@/lib/webhook-events";
import { WebhooksManager } from "./webhooks-manager";

export const metadata: Metadata = { title: "Webhook 推送" };

export default async function WebhooksPage() {
  const admin = await requirePerm("settings:view");
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const recent = listIssues({ limit: 8 });

  const hooks = listWebhooks().map((h) => ({
    id: h.id,
    name: h.name,
    url: h.url,
    secret: h.secret,
    events: parseWebhookEvents(h.events),
    enabled: h.enabled,
    createdAt: h.createdAt,
    updatedAt: h.updatedAt,
    last: listWebhookDeliveries({ webhookId: h.id, limit: 1 })[0] ?? null,
  }));
  const deliveries = listWebhookDeliveries({ limit: 30 });
  const canEdit = admin.isOwner || admin.permissions.has("settings:edit");

  return (
    <AppShell
      user={admin}
      settings={cfg}
      locale={locale}
      admin
      path="/admin/webhooks"
      recentIssues={recent.map((r) => ({ id: r.id, title: r.title }))}
    >
      <div className="ui-console">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="ui-h1">Webhook 推送</h1>
            <p className="ui-lead max-w-2xl">
              反馈有新动态时，自动 POST 一个 JSON 到你的地址。AI 助手或聊天机器人用它主动收通知，不用一直轮询。
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/api/docs#webhooks" target="_blank">
              推送文档
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>

        <WebhooksManager hooks={hooks} deliveries={deliveries} canEdit={canEdit} />
      </div>
    </AppShell>
  );
}
