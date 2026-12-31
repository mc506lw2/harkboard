"use client";

import { useActionState } from "react";
import { Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createRoleAction, type EditUserState } from "@/actions/users";

export function NewRoleForm() {
  const [state, formAction, pending] = useActionState<EditUserState | undefined, FormData>(createRoleAction, undefined);

  return (
    <form action={formAction} className="grid gap-3 rounded-lg border bg-card p-4 shadow-sm sm:grid-cols-[1fr_1fr_2fr_auto] sm:items-end">
      <div className="space-y-1.5">
        <label htmlFor="new-role-name" className="text-xs font-medium text-muted-foreground">名称</label>
        <Input id="new-role-name" name="name" placeholder="例如 客服" maxLength={32} required />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="new-role-key" className="text-xs font-medium text-muted-foreground">标识</label>
        <Input id="new-role-key" name="key" placeholder="support" maxLength={32} className="font-mono" required />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="new-role-desc" className="text-xs font-medium text-muted-foreground">说明</label>
        <Input id="new-role-desc" name="description" placeholder="可选" maxLength={120} />
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        创建
      </Button>
      {state?.error === "exists" && <p className="text-xs text-red-600 sm:col-span-4 dark:text-red-400">标识已存在</p>}
    </form>
  );
}
