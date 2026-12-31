"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useI18n } from "@/components/i18n-provider";
import { canFromClient, type ClientUser } from "@/lib/client-perms";
import { cn } from "@/lib/utils";

type Item = {
  id: string;
  label: string;
  hint?: string;
  group: string;
  keywords?: string;
  run: () => void;
};

export function CommandPalette({ user, issues }: { user: ClientUser | null; issues: { id: number; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const router = useRouter();
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("nexus:open-command", onOpen);
    return () => window.removeEventListener("nexus:open-command", onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    setTimeout(() => inputRef.current?.focus(), 10);
  }, [open]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  const items = useMemo<Item[]>(() => {
    const list: Item[] = [
      { id: "home", label: t("nav.home"), group: t("cmdk.group.nav"), run: () => go("/") },
      { id: "issues", label: t("nav.issues"), group: t("cmdk.group.nav"), run: () => go("/issues") },
    ];
    if (user && canFromClient(user, "issue:create")) {
      list.push({ id: "new", label: t("issues.new"), group: t("cmdk.group.nav"), keywords: t("cmdk.keyword.new"), run: () => go("/issues/new") });
    }
    if (user && canFromClient(user, "issue:view")) {
      list.push({ id: "mine", label: t("issues.mine"), group: t("cmdk.group.nav"), run: () => go("/issues?mine=1") });
    }
    if (user && canFromClient(user, "user:view")) {
      list.push({ id: "admin", label: t("admin.overview"), group: t("cmdk.group.admin"), run: () => go("/admin") });
      list.push({ id: "admin-users", label: t("admin.users"), group: t("cmdk.group.admin"), run: () => go("/admin/users") });
    }
    if (user && canFromClient(user, "role:view")) {
      list.push({ id: "admin-roles", label: t("admin.roles"), group: t("cmdk.group.admin"), run: () => go("/admin/roles") });
    }
    if (user && canFromClient(user, "settings:view")) {
      list.push({ id: "admin-settings", label: t("admin.settings"), group: t("cmdk.group.admin"), run: () => go("/admin/settings") });
      list.push({ id: "admin-i18n", label: t("admin.i18n"), group: t("cmdk.group.admin"), run: () => go("/admin/i18n") });
    }
    if (user && canFromClient(user, "audit:view")) {
      list.push({ id: "admin-audit", label: t("admin.audit"), group: t("cmdk.group.admin"), run: () => go("/admin/audit") });
    }
    if (user) {
      for (const i of issues.slice(0, 8)) {
        list.push({
          id: `issue-${i.id}`,
          label: i.title,
          hint: `#${i.id}`,
          group: t("cmdk.group.issues"),
          run: () => go(`/issues/${i.id}`),
        });
      }
    }
    return list;
  }, [user, issues, t]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return items;
    return items.filter((i) => {
      const hay = `${i.label} ${i.keywords ?? ""} ${i.group} ${i.hint ?? ""}`.toLowerCase();
      return s.split(/\s+/).every((w) => hay.includes(w));
    });
  }, [items, q]);

  useEffect(() => setActive(0), [q]);

  if (!user) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[14%] max-w-xl -translate-y-0 overflow-hidden p-0">
          <DialogTitle className="sr-only">{t("nav.cmdk")}</DialogTitle>
          <div className="flex items-center gap-2.5 border-b px-4">
            <Command className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, filtered.length - 1));
                }
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                }
                if (e.key === "Enter" && filtered[active]) {
                  e.preventDefault();
                  filtered[active].run();
                }
              }}
              placeholder={t("nav.cmdk")}
              className="h-12 w-full bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-muted-foreground"
            />
            <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">ESC</kbd>
          </div>
          <div className="max-h-80 overflow-y-auto p-1.5">
            {filtered.length === 0 && (
              <p className="px-3 py-8 text-center text-[13px] text-muted-foreground">{t("issues.emptySearch")}</p>
            )}
            {groupify(filtered).map(([group, list]) => (
              <div key={group}>
                <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">{group}</p>
                {list.map((item) => {
                  const idx = filtered.indexOf(item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActive(idx)}
                      onClick={item.run}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[13px] text-foreground transition-colors",
                        idx === active ? "bg-muted" : "hover:bg-muted/60",
                      )}
                    >
                      <span className="truncate">{item.label}</span>
                      {item.hint && (
                        <span className="ml-2 font-mono text-xs text-muted-foreground">
                          {item.hint}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function groupify(list: Item[]): [string, Item[]][] {
  const map = new Map<string, Item[]>();
  for (const i of list) {
    const arr = map.get(i.group) ?? [];
    arr.push(i);
    map.set(i.group, arr);
  }
  return Array.from(map.entries());
}
