import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { users } from "@/lib/db/schema";

export type AuditAction =
  | "auth.login"
  | "auth.logout"
  | "auth.fail"
  | "auth.oauth.create"
  | "user.create"
  | "user.edit"
  | "user.suspend"
  | "user.activate"
  | "role.edit"
  | "invite.create"
  | "invite.delete"
  | "settings.update"
  | "i18n.update"
  | "issue.delete"
  | "issue.pin"
  | "issue.create"
  | "issue.update"
  | "comment.create"
  | "token.create"
  | "token.revoke"
  | "bot.create"
  | "webhook.create"
  | "webhook.update"
  | "webhook.delete"
  | "webhook.rotate"
  | "webhook.test";

export const AUDIT_LABELS: Record<AuditAction, string> = {
  "auth.login": "登录",
  "auth.logout": "退出登录",
  "auth.fail": "登录失败",
  "auth.oauth.create": "OAuth2 登录时自动建号",
  "user.create": "创建用户",
  "user.edit": "编辑用户",
  "user.suspend": "停用账号",
  "user.activate": "恢复账号",
  "role.edit": "修改角色权限",
  "invite.create": "生成密令",
  "invite.delete": "删除密令",
  "settings.update": "修改站点设置",
  "i18n.update": "修改翻译",
  "issue.delete": "删除反馈",
  "issue.pin": "置顶反馈",
  "issue.create": "提交反馈",
  "issue.update": "修改反馈",
  "comment.create": "发表评论",
  "token.create": "创建 Token",
  "token.revoke": "撤销 Token",
  "bot.create": "创建 AI 账号",
  "webhook.create": "创建 Webhook",
  "webhook.update": "修改 Webhook",
  "webhook.delete": "删除 Webhook",
  "webhook.rotate": "重置 Webhook 密钥",
  "webhook.test": "测试 Webhook",
};

export function logAudit(opts: {
  actorId?: number | null;
  action: AuditAction;
  target?: string;
  meta?: Record<string, unknown>;
  ip?: string | null;
}): void {
  db.insert(auditLogs)
    .values({
      actorId: opts.actorId ?? null,
      action: opts.action,
      target: opts.target ?? null,
      meta: opts.meta ? JSON.stringify(opts.meta) : null,
      ip: opts.ip ?? null,
      createdAt: new Date().toISOString(),
    })
    .run();
}

export async function clientIp(): Promise<string | null> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
}

// 需要 headers，所以单独 import
import { headers } from "next/headers";

export type AuditRow = {
  id: number;
  actorName: string | null;
  action: string;
  actionLabel: string;
  target: string | null;
  meta: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
};

export function listAudit(limit = 200): AuditRow[] {
  const rows = db
    .select({
      id: auditLogs.id,
      actorName: users.username,
      action: auditLogs.action,
      target: auditLogs.target,
      meta: auditLogs.meta,
      ip: auditLogs.ip,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorId, users.id))
    .orderBy(desc(auditLogs.id))
    .limit(limit)
    .all();

  return rows.map((r) => ({
    id: r.id,
    actorName: r.actorName,
    action: r.action,
    actionLabel: (AUDIT_LABELS as Record<string, string>)[r.action] ?? r.action,
    target: r.target,
    meta: r.meta ? safeParse(r.meta) : null,
    ip: r.ip,
    createdAt: r.createdAt,
  }));
}

function safeParse(s: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}
