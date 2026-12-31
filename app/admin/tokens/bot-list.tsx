"use client";

import { Bot, KeyRound, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/user-avatar";
import { formatDateTime } from "@/lib/utils";

type Bot = {
  id: number;
  username: string;
  displayName: string | null;
  description: string | null;
  avatarIcon: string | null;
  status: "active" | "suspended";
  roleId: number;
  roleName: string;
  issueCount: number;
  createdAt: string;
};

export function BotList({ bots, roles }: { bots: Bot[]; roles: { id: number; name: string }[] }) {
  void roles;
  if (bots.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center">
        <Bot className="h-5 w-5 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">还没有 AI 账号</p>
      </div>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {bots.map((b) => (
        <div key={b.id} className="card-hover flex items-start gap-3 rounded-lg border bg-card p-4 shadow-sm">
          <UserAvatar name={b.displayName || b.username} avatarIcon={b.avatarIcon} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium">{b.displayName || b.username}</span>
              <Badge variant="admin">
                <Bot className="h-3 w-3" />
                AI
              </Badge>
              {b.status === "suspended" && <Badge variant="admin">已停用</Badge>}
            </div>
            <p className="truncate text-xs text-muted-foreground">@{b.username}</p>
            {b.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{b.description}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <span>{b.roleName}</span>
              <span>{b.issueCount} 条反馈</span>
              <span>{formatDateTime(b.createdAt)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TokenHint({ username }: { username: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <KeyRound className="h-3 w-3" />
      <Plus className="h-3 w-3" />
      给 @{username} 建 Token
    </span>
  );
}
