"use client";

import { useActionState, useEffect, useState } from "react";
import { Check, Copy, KeyRound, Loader2, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { UserAvatar } from "@/components/user-avatar";
import { createTokenAction, revokeTokenAction, type CreateTokenState } from "@/actions/tokens";
import { TOKEN_SCOPES, TOKEN_SCOPE_KEYS, type TokenScope } from "@/lib/token-scopes";
import { useCopy } from "@/components/use-copy";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

type TokenRow = {
  id: number;
  name: string;
  prefix: string;
  scopes: TokenScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  isExpired: boolean;
  userId: number;
  username: string;
  displayName: string | null;
  kind: "human" | "bot";
};

type Account = { id: number; username: string; displayName: string | null; kind: "human" | "bot"; avatarIcon: string | null };

export function TokenList({ tokens, accounts, isOwner }: { tokens: TokenRow[]; accounts: Account[]; isOwner: boolean }) {
  const [showCreate, setShowCreate] = useState(false);
  const [revoking, setRevoking] = useState<number | null>(null);
  const [created, setCreated] = useState<{ token: string; name: string } | null>(null);

  async function revoke(id: number) {
    if (!confirm("撤销后这个 Token 立刻失效，确定？")) return;
    setRevoking(id);
    await revokeTokenAction(id);
    setRevoking(null);
    window.location.reload();
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">明文只在创建时显示一次。前缀用来辨认是哪个 Token。</p>
        <Button type="button" size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />
          生成 Token
        </Button>
      </div>

      <div className="relative overflow-x-auto rounded-lg border bg-card shadow-sm">
        {tokens.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-muted-foreground">还没有 Token</p>
        ) : (
          <table className="ui-table min-w-[860px]">
            <thead>
              <tr>
                <th>名称</th>
                <th>账号</th>
                <th>Scope</th>
                <th>最后使用</th>
                <th>过期</th>
                <th>状态</th>
                <th aria-label="操作" />
              </tr>
            </thead>
            <tbody>
              {tokens.map((t) => {
                const dead = !!t.revokedAt || t.isExpired;
                const acc = accounts.find((a) => a.id === t.userId);
                return (
                  <tr key={t.id} className={cn(dead && "text-muted-foreground")}>
                    <td>
                      <div className="font-medium text-foreground">{t.name}</div>
                      <code className="text-[11px] text-muted-foreground">{t.prefix}…</code>
                    </td>
                    <td>
                      {acc ? (
                        <span className="flex items-center gap-2">
                          <UserAvatar name={acc.displayName || acc.username} avatarIcon={acc.avatarIcon} className="h-5 w-5 text-[10px]" />
                          <span className="truncate">{acc.displayName || acc.username}</span>
                        </span>
                      ) : (
                        <span>#{t.userId}</span>
                      )}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {t.scopes.map((s) => (
                          <code key={s} className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            {s}
                          </code>
                        ))}
                      </div>
                    </td>
                    <td className="whitespace-nowrap text-xs">{t.lastUsedAt ? formatDateTime(t.lastUsedAt) : "从未"}</td>
                    <td className="whitespace-nowrap text-xs">{t.expiresAt ? formatDateTime(t.expiresAt) : "永不"}</td>
                    <td>
                      {t.revokedAt ? (
                        <span className="whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">已撤销</span>
                      ) : t.isExpired ? (
                        <span className="whitespace-nowrap rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">已过期</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-emerald-700 dark:text-emerald-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          有效
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      {!dead && (
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-red-600 dark:hover:text-red-400" disabled={revoking === t.id} onClick={() => revoke(t.id)}>
                          {revoking === t.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
                          撤销
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <CreateTokenDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        accounts={accounts}
        isOwner={isOwner}
        onCreated={(c) => {
          setShowCreate(false);
          setCreated(c);
        }}
      />
      {created && (
        <TokenReveal
          token={created.token}
          onClose={() => {
            setCreated(null);
            window.location.reload();
          }}
        />
      )}
    </>
  );
}

function CreateTokenDialog({
  open,
  onClose,
  accounts,
  isOwner,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  isOwner: boolean;
  onCreated: (c: { token: string; name: string }) => void;
}) {
  // AI 账号排前面，真人排后面（真人只有 owner 或本人能选，这里简化为 owner 可选所有）
  const selectable = isOwner ? accounts : accounts.filter((a) => a.kind === "bot");
  const first = selectable[0];
  const [state, formAction, pending] = useActionState<CreateTokenState | undefined, FormData>(createTokenAction, undefined);
  const created = state?.created;
  // 创建成功后把明文交给父组件显示
  useEffect(() => {
    if (created) onCreated(created);
  }, [created]);

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>生成 Token</DialogTitle>
          <DialogDescription>选账号、起个名字、勾权限范围。明文只显示一次。</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="mt-4 space-y-4">
          <div className="space-y-1.5">
            <Label>账号</Label>
            <Select
              name="userId"
              aria-label="账号"
              defaultValue={first ? String(first.id) : ""}
              options={selectable.map((a) => ({
                value: String(a.id),
                label: `${a.displayName || a.username}${a.kind === "bot" ? " (AI)" : ""} · @${a.username}`,
              }))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="name">名称</Label>
              <Input id="name" name="name" maxLength={40} placeholder="比如「Claude Code」「每日巡检」" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="expiresDays">
                有效期 <span className="font-normal text-muted-foreground">（天，留空永久）</span>
              </Label>
              <Input id="expiresDays" name="expiresDays" type="number" min={1} max={3650} placeholder="永久" />
            </div>
          </div>
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-medium">权限范围（Scope）</legend>
            {TOKEN_SCOPE_KEYS.map((s) => (
              <label key={s} className="flex cursor-pointer items-start gap-2 text-[13px] leading-5">
                <Checkbox name="scopes" value={s} defaultChecked={s !== "user:read"} className="mt-0.5" />
                <span>
                  <code className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-foreground">{s}</code>
                  <span className="ml-2 text-muted-foreground">{TOKEN_SCOPES[s]}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {state?.error && (
            <p className="text-[13px] text-red-600 dark:text-red-400">
              {state.error === "forbidden" ? "只能给 AI 账号或自己建 Token" : "出错了"}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              取消
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              生成
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// 创建成功后显示明文的对话框（放在 TokenList 里控制）
export function TokenReveal({
  token,
  onClose,
}: {
  token: string;
  onClose: () => void;
}) {
  const { copied, copy } = useCopy();
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Token 已生成</DialogTitle>
          <DialogDescription>这是唯一一次显示明文。关掉就再也看不到了，先复制。</DialogDescription>
        </DialogHeader>
        <div className="mt-4 space-y-3">
          <pre className="max-h-24 overflow-x-auto whitespace-pre-wrap break-all rounded-md border bg-muted/50 p-3 font-mono text-xs text-foreground">{token}</pre>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={() => copy(token)}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "已复制" : "复制 Token"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onClose}>
              我保存好了
            </Button>
          </div>
          <div className="overflow-x-auto rounded-md border bg-muted/40 p-3 font-mono text-xs leading-5 text-foreground">
            <div className="text-muted-foreground"># 用法</div>
            <div>curl -H "Authorization: Bearer {token.slice(0, 12)}…" \</div>
            <div className="pl-4">https://你的站点/api/v1/me</div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
