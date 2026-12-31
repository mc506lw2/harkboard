import { createHmac, randomBytes } from "node:crypto";
import { and, asc, desc, eq, isNull, lte, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { webhookDeliveries, webhooks } from "@/lib/db/schema";
import { parseWebhookEvents, type WebhookEvent } from "@/lib/webhook-events";
import { getIssuePayload, type IssuePayload } from "@/lib/issue-api";

// Webhook 推送：事件入队 → 后台队列逐条 POST → 失败按退避重试。
// 队列记录存在 SQLite 里，进程重启后还能接着投。

export type WebhookRow = typeof webhooks.$inferSelect;
export type WebhookDeliveryRow = typeof webhookDeliveries.$inferSelect;

export type IssueChange = {
  field: string;
  from: string | boolean | null;
  to: string | boolean | null;
};

export type WebhookDeliveryView = {
  id: number;
  webhookId: number;
  webhookName: string;
  event: string;
  payload: string;
  status: "pending" | "success" | "failed";
  attempts: number;
  responseStatus: number | null;
  error: string | null;
  nextAttemptAt: string | null;
  createdAt: string;
  deliveredAt: string | null;
};

export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

// 签名：HMAC-SHA256(secret, 原始请求体)，放在 X-Harkboard-Signature 里
export function signWebhook(secret: string, body: string): string {
  return `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;
}

export function listWebhooks(): WebhookRow[] {
  return db.select().from(webhooks).orderBy(desc(webhooks.id)).all();
}

export function getWebhook(id: number): WebhookRow | undefined {
  return db.select().from(webhooks).where(eq(webhooks.id, id)).get();
}

export function listWebhookDeliveries(opts: { webhookId?: number; limit?: number } = {}): WebhookDeliveryView[] {
  const limit = Math.min(Math.max(opts.limit ?? 30, 1), 200);
  const base = db
    .select({
      id: webhookDeliveries.id,
      webhookId: webhookDeliveries.webhookId,
      webhookName: webhooks.name,
      event: webhookDeliveries.event,
      payload: webhookDeliveries.payload,
      status: webhookDeliveries.status,
      attempts: webhookDeliveries.attempts,
      responseStatus: webhookDeliveries.responseStatus,
      error: webhookDeliveries.error,
      nextAttemptAt: webhookDeliveries.nextAttemptAt,
      createdAt: webhookDeliveries.createdAt,
      deliveredAt: webhookDeliveries.deliveredAt,
    })
    .from(webhookDeliveries)
    .innerJoin(webhooks, eq(webhookDeliveries.webhookId, webhooks.id));
  const rows = opts.webhookId
    ? base.where(eq(webhookDeliveries.webhookId, opts.webhookId)).orderBy(desc(webhookDeliveries.id)).limit(limit).all()
    : base.orderBy(desc(webhookDeliveries.id)).limit(limit).all();
  return rows;
}

// ---------- 入队 ----------

function retryDelays(): number[] {
  const raw = process.env.WEBHOOK_RETRY_DELAYS_MS || "30000,120000,600000,1800000,3600000";
  return raw
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0);
}

function requestTimeoutMs(): number {
  const v = Number(process.env.WEBHOOK_TIMEOUT_MS);
  return Number.isFinite(v) && v > 0 ? v : 8000;
}

function insertDelivery(webhookId: number, event: string, data: unknown): number {
  const now = new Date().toISOString();
  const payload = JSON.stringify({ event, at: now, data });
  const inserted = db
    .insert(webhookDeliveries)
    .values({
      webhookId,
      event,
      payload,
      status: "pending",
      attempts: 0,
      nextAttemptAt: now,
      createdAt: now,
    })
    .returning({ id: webhookDeliveries.id })
    .get();
  return inserted.id;
}

function enqueueEvent(event: WebhookEvent, data: unknown): void {
  const hooks = db
    .select()
    .from(webhooks)
    .where(eq(webhooks.enabled, true))
    .all()
    .filter((h) => parseWebhookEvents(h.events).includes(event));
  if (!hooks.length) return;
  for (const h of hooks) insertDelivery(h.id, event, data);
  kickWebhookWorker();
}

export function emitIssueCreated(issueId: number): void {
  const issue = getIssuePayload(issueId, { includeInternal: false });
  if (!issue) return;
  enqueueEvent("issue.created", { issue });
}

export function emitIssueUpdated(issueId: number, changes: IssueChange[]): void {
  if (!changes.length) return;
  const issue = getIssuePayload(issueId, { includeInternal: false });
  if (!issue) return;
  enqueueEvent("issue.updated", { issue, changes });
}

export function emitIssueDeleted(issue: IssuePayload): void {
  enqueueEvent("issue.deleted", { issue });
}

// 内部备注事件才会带上内部备注；公开事件只带公开评论，避免泄漏
export function emitCommentCreated(issueId: number, commentId: number, internal: boolean): void {
  const issue = getIssuePayload(issueId, { includeInternal: internal });
  if (!issue) return;
  const comment = issue.comments.find((c) => c.id === commentId);
  if (!comment) return;
  enqueueEvent(internal ? "comment.internal" : "comment.created", { issue, comment });
}

// 后台点「发送测试」：不挑事件订阅，直接往这个地址发一条 ping
export function enqueueTestWebhook(webhookId: number): { ok: boolean; deliveryId?: number; error?: string } {
  const hook = getWebhook(webhookId);
  if (!hook) return { ok: false, error: "notfound" };
  const deliveryId = insertDelivery(webhookId, "ping", {
    message: "这是一条来自 Harkboard 的测试推送",
    webhook: { id: hook.id, name: hook.name },
  });
  kickWebhookWorker();
  return { ok: true, deliveryId };
}

export function retryWebhookDelivery(deliveryId: number): { ok: boolean; error?: string } {
  const row = db.select().from(webhookDeliveries).where(eq(webhookDeliveries.id, deliveryId)).get();
  if (!row) return { ok: false, error: "notfound" };
  const now = new Date().toISOString();
  db.update(webhookDeliveries)
    .set({ status: "pending", attempts: 0, nextAttemptAt: now, lastAttemptAt: null, deliveredAt: null, error: null, responseStatus: null })
    .where(eq(webhookDeliveries.id, deliveryId))
    .run();
  kickWebhookWorker();
  return { ok: true };
}

// ---------- 投递队列 ----------

type WorkerState = {
  interval: ReturnType<typeof setInterval> | null;
  kick: ReturnType<typeof setTimeout> | null;
  running: boolean;
  rerun: boolean;
};

const globalForWorker = globalThis as unknown as { __nexusWebhookWorker?: WorkerState };

function workerState(): WorkerState {
  if (!globalForWorker.__nexusWebhookWorker) {
    globalForWorker.__nexusWebhookWorker = { interval: null, kick: null, running: false, rerun: false };
  }
  return globalForWorker.__nexusWebhookWorker;
}

export function startWebhookWorker(): void {
  const st = workerState();
  if (st.interval) return;
  st.interval = setInterval(() => {
    void tick();
  }, 5000);
  st.interval.unref?.();
  void tick();
}

export function kickWebhookWorker(): void {
  const st = workerState();
  startWebhookWorker();
  if (st.kick) return;
  st.kick = setTimeout(() => {
    st.kick = null;
    void tick();
  }, 30);
  st.kick.unref?.();
}

async function attemptDelivery(d: WebhookDeliveryRow): Promise<void> {
  const hook = getWebhook(d.webhookId);
  const now = new Date().toISOString();
  const attempt = d.attempts + 1;
  if (!hook) return; // 订阅已删，投递记录会被级联删除

  if (!hook.enabled) {
    db.update(webhookDeliveries)
      .set({ status: "failed", attempts: attempt, error: "Webhook 已停用", lastAttemptAt: now, nextAttemptAt: null })
      .where(eq(webhookDeliveries.id, d.id))
      .run();
    return;
  }

  let ok = false;
  let status: number | null = null;
  let err: string | null = null;
  try {
    const res = await fetch(hook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "User-Agent": "Harkboard-Webhook/1.0",
        "X-Harkboard-Event": d.event,
        "X-Harkboard-Delivery": String(d.id),
        "X-Harkboard-Attempt": String(attempt),
        "X-Harkboard-Signature": signWebhook(hook.secret, d.payload),
      },
      body: d.payload,
      signal: AbortSignal.timeout(requestTimeoutMs()),
      cache: "no-store",
    });
    status = res.status;
    ok = res.ok;
    const text = await res.text().catch(() => "");
    if (!ok) err = `HTTP ${res.status}${text ? `: ${text.slice(0, 200)}` : ""}`;
  } catch (e) {
    err = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  }

  if (ok) {
    db.update(webhookDeliveries)
      .set({
        status: "success",
        attempts: attempt,
        responseStatus: status,
        error: null,
        lastAttemptAt: now,
        deliveredAt: now,
        nextAttemptAt: null,
      })
      .where(eq(webhookDeliveries.id, d.id))
      .run();
    return;
  }

  const delays = retryDelays();
  const delay = delays[attempt - 1];
  const exhausted = delay === undefined;
  db.update(webhookDeliveries)
    .set({
      status: exhausted ? "failed" : "pending",
      attempts: attempt,
      responseStatus: status,
      error: (err ?? "发送失败").slice(0, 500),
      lastAttemptAt: now,
      nextAttemptAt: exhausted ? null : new Date(Date.now() + delay).toISOString(),
    })
    .where(eq(webhookDeliveries.id, d.id))
    .run();
}

async function tick(): Promise<void> {
  const st = workerState();
  if (st.running) {
    st.rerun = true;
    return;
  }
  st.running = true;
  let handled = 0;
  try {
    while (handled < 25) {
      const now = new Date().toISOString();
      const due = db
        .select()
        .from(webhookDeliveries)
        .where(
          and(
            eq(webhookDeliveries.status, "pending"),
            or(isNull(webhookDeliveries.nextAttemptAt), lte(webhookDeliveries.nextAttemptAt, now)),
          ),
        )
        .orderBy(asc(webhookDeliveries.id))
        .limit(5)
        .all();
      if (!due.length) break;
      for (const d of due) {
        await attemptDelivery(d);
        handled += 1;
      }
    }
  } catch (e) {
    console.error("[webhook] 队列处理出错:", e);
  } finally {
    st.running = false;
    if (st.rerun) {
      st.rerun = false;
      kickWebhookWorker();
    }
  }
}
