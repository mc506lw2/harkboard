"use client";

import { useActionState, useState } from "react";
import { Bot, Check, Copy, Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createBotAction, type CreateBotState } from "@/actions/tokens";
import { BOT_AVATARS } from "@/lib/token-scopes";
import { AvatarPicker } from "@/components/lobe-avatar";
import { useCopy } from "@/components/use-copy";

type Role = { id: number; key: string; name: string };

export function CreateBotForm({ roles, currentUsername }: { roles: Role[]; currentUsername: string }) {
  const [state, formAction, pending] = useActionState<CreateBotState | undefined, FormData>(createBotAction, undefined);
  const [avatar, setAvatar] = useState("OpenAI");
  const [username, setUsername] = useState(`${currentUsername}-`);
  const [displayName, setDisplayName] = useState(`${currentUsername} 的`);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  const memberRole = roles.find((r) => r.key === "member") ?? roles[0];

  const created = state?.created;

  return (
    <>
      <form action={formAction} className="space-y-4 rounded-lg border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex items-center gap-2 text-[13px] font-medium text-foreground">
          <Bot className="h-4 w-4" />
          新建 AI 账号
        </div>

        <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="username">账号</Label>
                <Input
                  id="username"
                  name="username"
                  required
                  maxLength={32}
                  placeholder={`${currentUsername}-gpt`}
                  autoComplete="off"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (usernameError) setUsernameError(null);
                  }}
                  aria-invalid={!!usernameError}
                />
                {usernameError && <p className="text-xs text-red-600 dark:text-red-400">{usernameError}</p>}
                <p className="text-[11px] text-muted-foreground">字母、数字、<code>_</code>、<code>-</code></p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="displayName">显示名</Label>
                <Input
                  id="displayName"
                  name="displayName"
                  maxLength={32}
                  placeholder={`${currentUsername} 的 GPT`}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="description">
                描述 <span className="font-normal text-muted-foreground">（可选）</span>
              </Label>
              <Input id="description" name="description" maxLength={120} placeholder="用来做什么，比如「自动归类新反馈」" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>角色</Label>
                <Select name="roleId" aria-label="角色" defaultValue={String(memberRole?.id ?? "")} options={roles.map((r) => ({ value: String(r.id), label: r.name }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">
                  密码 <span className="font-normal text-muted-foreground">（可留空）</span>
                </Label>
                <Input id="password" name="password" autoComplete="new-password" maxLength={72} placeholder="自动生成" />
              </div>
            </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
            <span className="text-[13px] font-medium leading-none text-foreground">头像</span>
            <span className="text-[11px] text-muted-foreground">选一个图标作为 AI 账号的头像</span>
          </div>
          <AvatarPicker value={avatar} onChange={setAvatar} options={BOT_AVATARS as readonly string[]} />
          <input type="hidden" name="avatarIcon" value={avatar} />
        </div>

        {state?.error && (
          <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300" role="alert">
            {state.error === "exists" ? "这个账号已经存在了" : state.error === "username" ? "账号只能是 2–32 位字母、数字或下划线" : "出错了"}
          </p>
        )}

        <Button
          type="submit"
          disabled={pending}
          onClick={(e) => {
            // 账号只允许英文/数字/_/-，给明确提示，不用浏览器 pattern 拦整个表单
            if (!/^[A-Za-z0-9_-]{2,32}$/.test(username)) {
              e.preventDefault();
              setUsernameError("账号只能是 2–32 位字母、数字、_ 或 -");
            }
          }}
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
          创建 AI 账号
        </Button>
      </form>

      <Dialog open={!!created} onOpenChange={(v) => !v && window.location.reload()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>AI 账号创建好了</DialogTitle>
            <DialogDescription>密码只显示这一次。AI 账号不需要登录网页，密码可以留着备查或直接丢弃。</DialogDescription>
          </DialogHeader>
          {created && (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-lg border bg-muted/40 px-3.5 py-3 text-[13px]">
                <span className="text-muted-foreground">账号</span>
                <span className="break-all font-mono text-foreground">{created.username}</span>
                <span className="text-muted-foreground">密码</span>
                <span className="break-all font-mono text-foreground">{created.password}</span>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={() => copy(`账号：${created.username}\n密码：${created.password}`)}>
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? "已复制" : "复制"}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => window.location.reload()}>
                  下一步：生成 Token
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
