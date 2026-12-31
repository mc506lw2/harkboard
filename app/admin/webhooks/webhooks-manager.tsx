"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Webhook as WebhookIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/components/toast";
import { useCopy } from "@/components/use-copy";
import { WEBHOOK_EVENTS, WEBHOOK_EVENT_KEYS, type WebhookEvent } from "@/lib/webhook-events";
import {
  createWebhookAction,
  deleteWebhookAction,
  retryWebhookDeliveryAction,
  rotateWebhookSecretAction,
  setWebhookEnabledAction,
  testWebhookAction,
  updateWebhookAction,
  type WebhookFormState,
} from "@/actions/webhooks";
import { cn, formatDateTime, timeAgo } from "@/lib/utils";

export type DeliveryView = {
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

export type HookView = {
  id: number;
  name: string;
  url: string;
  secret: string;
  events: WebhookEvent[];
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  last: DeliveryView | null;
};

const FORM_ERRORS: Record<string, string> = {
  name: "请填写名称",
  url: "地址必须是 http:// 或 https:// 开头的合法 URL",
  events: "至少勾选一个事件",
  notfound: "这个 Webhook 已经被删掉了",
  forbidden: "没有权限",
  unknown: "保存失败，请再试一次",
};

const formErrorText = (code: string) => FORM_ERRORS[code] ?? FORM_ERRORS.unknown;

const STATUS_STYLE: Record<DeliveryView["status"], string> = {
  success: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300",
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300",
  failed: "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300",
};

const STATUS_LABEL: Record<DeliveryView["status"], string> = {
  success: "成功",
  pending: "排队中",
  failed: "失败",
};

function prettyPayload(payload: string): string {
  try {
    return JSON.stringify(JSON.parse(payload), null, 2);
  } catch {
    return payload;
  }
}

export function WebhooksManager({
  hooks,
  deliveries,
  canEdit,
}: {
  hooks: HookView[];
  deliveries: DeliveryView[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [revealed, setRevealed] = useState<{ name: string; secret: string } | null>(null);
  const [payloadView, setPayloadView] = useState<DeliveryView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(key: string, fn: () => Promise<{ ok?: boolean; error?: string } | void>) {
    if (busy) return;
    setBusy(key);
    try {
      const res = await fn();
      if (res && res.error) toast("操作失败：" + formErrorText(res.error), "error");
    } catch {
      toast("操作失败，请再试一次", "error");
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  async function test(id: number, name: string) {
    if (busy) return;
    setBusy(`test-${id}`);
    try {
      const res = await testWebhookAction(id);
      if (res.error) toast("发送失败：" + formErrorText(res.error), "error");
      else toast(`测试推送已发给「${name}」，稍后看下方投递结果`);
    } catch {
      toast("发送失败，请再试一次", "error");
    } finally {
      setBusy(null);
      router.refresh();
      // 推送是异步发的，等一下再刷新一次，让结果更早出现
      window.setTimeout(() => router.refresh(), 1500);
    }
  }

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {canEdit
            ? `共 ${hooks.length} 个地址。失败会自动重试（30 秒 / 2 分钟 / 10 分钟 / 30 分钟 / 1 小时）。`
            : "只有拥有「修改站点设置」权限的人可以管理 Webhook。"}
        </p>
        {canEdit && (
          <Button type="button" size="sm" onClick={() => setEditingId("new")}>
            <Plus className="h-4 w-4" />
            添加 Webhook
          </Button>
        )}
      </div>

      {hooks.length === 0 ? (
        <div className="mt-3 rounded-lg border border-dashed bg-card px-4 py-10 text-center">
          <WebhookIcon className="mx-auto h-5 w-5 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">
            还没有 Webhook。添加一个，让 AI 或机器人主动收到新反馈、新评论和状态变化。
          </p>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          {hooks.map((h) => (
            <div key={h.id} className={cn("rounded-lg border bg-card p-4 shadow-sm", !h.enabled && "opacity-70")}>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[14px] font-medium text-foreground">{h.name}</span>
                    {h.enabled ? (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-emerald-700 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        启用
                      </span>
                    ) : (
                      <span className="whitespace-nowrap text-[11px] text-muted-foreground">已停用</span>
                    )}
                  </div>
                  <code className="mt-1 block truncate text-xs text-muted-foreground" title={h.url}>
                    {h.url}
                  </code>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {h.events.map((e) => (
                      <code key={e} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {e}
                      </code>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {h.last ? (
                      <>
                        最近投递：
                        <span
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[11px]",
                            h.last.status === "success" && "text-emerald-700 dark:text-emerald-400",
                            h.last.status === "pending" && "text-amber-700 dark:text-amber-400",
                            h.last.status === "failed" && "text-red-700 dark:text-red-400",
                          )}
                        >
                          {STATUS_LABEL[h.last.status]}
                        </span>
                        {h.last.responseStatus ? ` · HTTP ${h.last.responseStatus}` : ""} · {timeAgo(h.last.createdAt)}
                      </>
                    ) : (
                      "还没有投递记录"
                    )}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                    <Switch
                      checked={h.enabled}
                      disabled={busy !== null}
                      aria-label="启用或停用这个 Webhook"
                      onCheckedChange={(v) => void run(`toggle-${h.id}`, () => setWebhookEnabledAction(h.id, v === true))}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2"
                      disabled={busy !== null}
                      onClick={() => void test(h.id, h.name)}
                    >
                      {busy === `test-${h.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      测试
                    </Button>
                    <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => setEditingId(h.id)}>
                      <Pencil className="h-3.5 w-3.5" />
                      编辑
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-muted-foreground hover:text-red-600 dark:hover:text-red-400"
                      disabled={busy !== null}
                      aria-label={`删除 ${h.name}`}
                      onClick={() => {
                        if (!confirm(`删除「${h.name}」？它的投递记录也会一起删掉。`)) return;
                        void run(`del-${h.id}`, () => deleteWebhookAction(h.id));
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mb-2.5 mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="ui-section-title">最近投递</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">失败会自动重试；也可以手动重试，或者点开看推送的 JSON。</p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => router.refresh()}>
          <RefreshCw className="h-3.5 w-3.5" />
          刷新
        </Button>
      </div>

      <div className="relative overflow-x-auto rounded-lg border bg-card shadow-sm">
        {deliveries.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-muted-foreground">还没有投递记录</p>
        ) : (
          <table className="ui-table min-w-[760px]">
            <thead>
              <tr>
                <th>时间</th>
                <th>事件</th>
                <th>状态</th>
                <th>响应</th>
                <th aria-label="操作" />
              </tr>
            </thead>
            <tbody>
              {deliveries.map((d) => (
                <tr key={d.id}>
                  <td className="align-top text-xs">
                    <div className="whitespace-nowrap">{formatDateTime(d.createdAt)}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{d.webhookName}</div>
                  </td>
                  <td className="align-top">
                    <code className="whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{d.event}</code>
                  </td>
                  <td className="align-top">
                    <span className={cn("whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium", STATUS_STYLE[d.status])}>
                      {STATUS_LABEL[d.status]}
                    </span>
                    {d.attempts > 1 && <div className="mt-1 text-[11px] text-muted-foreground">已尝试 {d.attempts} 次</div>}
                    {d.status === "pending" && d.attempts > 0 && (
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {d.nextAttemptAt ? `下次 ${timeAgo(d.nextAttemptAt)}` : "等待重试"}
                      </div>
                    )}
                  </td>
                  <td className="max-w-[220px] align-top text-xs text-muted-foreground">
                    <span className="line-clamp-2 break-all">{d.error ?? (d.responseStatus ? `HTTP ${d.responseStatus}` : "—")}</span>
                  </td>
                  <td className="whitespace-nowrap text-right align-top">
                    <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => setPayloadView(d)}>
                      查看
                    </Button>
                    {canEdit && d.status !== "success" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2"
                        disabled={busy !== null}
                        onClick={() => void run(`retry-${d.id}`, () => retryWebhookDeliveryAction(d.id))}
                      >
                        {busy === `retry-${d.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                        重试
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editingId !== null && (
        <WebhookDialog
          key={editingId}
          hook={editingId === "new" ? null : hooks.find((h) => h.id === editingId) ?? null}
          onClose={() => setEditingId(null)}
          onSaved={() => {
            setEditingId(null);
            toast("已保存");
            router.refresh();
          }}
          onCreated={(c) => {
            setEditingId(null);
            setRevealed({ name: c.name, secret: c.secret });
            router.refresh();
          }}
        />
      )}

      {revealed && <SecretReveal name={revealed.name} secret={revealed.secret} onClose={() => setRevealed(null)} />}

      {payloadView && (
        <Dialog open onOpenChange={(v) => !v && setPayloadView(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                推送 #{payloadView.id} · {payloadView.event}
              </DialogTitle>
              <DialogDescription>
                {payloadView.webhookName} · {formatDateTime(payloadView.createdAt)}
                {payloadView.attempts > 0 ? ` · 尝试 ${payloadView.attempts} 次` : ""}
              </DialogDescription>
            </DialogHeader>
            <div className="mt-3 space-y-3">
              {payloadView.error && (
                <p className="break-all rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                  {payloadView.error}
                </p>
              )}
              <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap break-all rounded-md border bg-muted/50 p-3 font-mono text-[11px] leading-5 text-foreground">
                {prettyPayload(payloadView.payload)}
              </pre>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

function WebhookDialog({
  hook,
  onClose,
  onSaved,
  onCreated,
}: {
  hook: HookView | null;
  onClose: () => void;
  onSaved: () => void;
  onCreated: (c: { id: number; name: string; secret: string }) => void;
}) {
  const { toast } = useToast();
  const { copied, copy } = useCopy();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState(hook?.secret ?? "");
  const [rotating, setRotating] = useState(false);
  const isEdit = !!hook;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    try {
      const state: WebhookFormState = hook
        ? await updateWebhookAction(hook.id, undefined, fd)
        : await createWebhookAction(undefined, fd);
      if (state.created) onCreated(state.created);
      else if (state.ok) onSaved();
      else setError(formErrorText(state.error ?? "unknown"));
    } catch {
      setError(formErrorText("unknown"));
    } finally {
      setPending(false);
    }
  }

  async function rotate() {
    if (!hook || rotating) return;
    if (!confirm("重新生成后旧密钥立刻失效，接收端要换成新的。继续？")) return;
    setRotating(true);
    try {
      const res = await rotateWebhookSecretAction(hook.id);
      if (res.secret) {
        setSecret(res.secret);
        toast("密钥已重新生成，记得更新接收端");
      } else {
        toast("重置失败：" + formErrorText(res.error ?? "unknown"), "error");
      }
    } catch {
      toast("重置失败，请再试一次", "error");
    } finally {
      setRotating(false);
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "编辑 Webhook" : "添加 Webhook"}</DialogTitle>
          <DialogDescription>有事件发生时，我们会向这个地址发送 POST 请求（JSON）。</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="wh-name">名称</Label>
            <Input
              id="wh-name"
              name="name"
              defaultValue={hook?.name ?? ""}
              maxLength={40}
              placeholder="比如「Claude 反馈助手」「QQ 群通知」"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="wh-url">地址</Label>
            <Input
              id="wh-url"
              name="url"
              type="url"
              defaultValue={hook?.url ?? ""}
              maxLength={500}
              placeholder="https://example.com/hooks/harkboard"
              autoComplete="off"
            />
            <p className="text-xs text-muted-foreground">支持 http 和 https；写在局域网或本机的接收端也可以用。</p>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">订阅事件</legend>
            <div className="space-y-2.5 rounded-md border p-3">
              {WEBHOOK_EVENT_KEYS.map((e) => (
                <label key={e} className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-5">
                  <Checkbox
                    name="events"
                    value={e}
                    defaultChecked={hook ? hook.events.includes(e) : true}
                    className="mt-0.5"
                  />
                  <span>
                    <code className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-foreground">{e}</code>
                    <span className="ml-2 text-muted-foreground">{WEBHOOK_EVENTS[e]}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {isEdit && (
            <div className="space-y-2 rounded-md border bg-muted/30 p-3">
              <Label htmlFor="wh-secret">签名密钥</Label>
              <div className="flex gap-2">
                <Input id="wh-secret" readOnly value={secret} className="font-mono text-xs" />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copy(secret)}
                  aria-label="复制签名密钥"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "已复制" : "复制"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                接收端用它对原始请求体做 HMAC-SHA256，再和 <code>X-Harkboard-Signature</code> 比对。旧密钥只在重置后失效。
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-muted-foreground"
                disabled={rotating}
                onClick={() => void rotate()}
              >
                {rotating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
                重新生成密钥
              </Button>
            </div>
          )}

          {error && (
            <p role="alert" className="text-[13px] text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "保存" : "创建"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SecretReveal({ name, secret, onClose }: { name: string; secret: string; onClose: () => void }) {
  const { copied, copy } = useCopy();
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Webhook 已创建</DialogTitle>
          <DialogDescription>
            这是签名密钥。接收端用它验证推送确实来自本站；之后在「编辑」里还能看到。
          </DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <div className="rounded-md border bg-muted/40 p-3">
            <div className="text-xs text-muted-foreground">名称</div>
            <div className="text-sm font-medium">{name}</div>
          </div>
          <pre className="max-h-24 overflow-x-auto whitespace-pre-wrap break-all rounded-md border bg-muted/50 p-3 font-mono text-xs text-foreground">
            {secret}
          </pre>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={() => void copy(secret)}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "已复制" : "复制密钥"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              我保存好了
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            验证方法：对原始请求体做 HMAC-SHA256，结果和请求头 <code>X-Harkboard-Signature</code> 里的{" "}
            <code>sha256=…</code> 比对。详细示例见{" "}
            <a href="/api/docs#webhooks" target="_blank" className="underline underline-offset-4">
              推送文档
            </a>
            。
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
