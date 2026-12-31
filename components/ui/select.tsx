"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

// 自己实现的 Select，不用 Radix。
//
// 为什么不用 Radix Select：
// Radix 的 DismissableLayer 在 document capture 阶段监听 pointerdown。点第二个 trigger 时，
// 第一个先收到 dismiss 把自己关了，第二个的打开逻辑被吞掉——在 Chromium 上能稳定复现。
//
// 实现要点：
// - 菜单用 portal + fixed 定位，永远在最上层（z-80）
// - 菜单打开时，给同一容器内其他 Select 的 trigger 位置盖一层透明热区（z-81），
//   这样即使菜单盖住了 trigger，用户也能直接点过去切换
// - 点外面关：mousedown 在 capture 阶段，但忽略热区（让热区的 click 来处理切换）

export type SelectOption = { value: string; label: React.ReactNode; disabled?: boolean };

type Props = {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  "aria-label"?: string;
  size?: "sm" | "md";
};

export function Select({
  value,
  defaultValue,
  onValueChange,
  options,
  placeholder,
  className,
  disabled,
  name,
  id,
  "aria-label": ariaLabel,
  size = "md",
}: Props) {
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue ?? "");
  const current = isControlled ? value : internal;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const [siblingTriggers, setSiblingTriggers] = useState<{ el: HTMLElement; top: number; left: number; width: number; height: number }[]>([]);
  const btnRef = useRef<HTMLButtonElement>(null);

  // 菜单用 portal + fixed 定位，永远在最上层
  useLayoutEffect(() => {
    if (!open || !btnRef.current) {
      setPos(null);
      return;
    }
    const update = () => {
      const r = btnRef.current!.getBoundingClientRect();
      const menuH = Math.min(256, options.length * 32 + 8);
      const spaceBelow = window.innerHeight - r.bottom;
      const openUp = spaceBelow < menuH && r.top > menuH;
      setPos({
        top: openUp ? r.top - menuH - 4 : r.bottom + 4,
        left: r.left,
        width: r.width,
      });
    };
    update();
    // 收集同一容器内其他 Select 的 trigger 位置，放透明热区让它们能被直接点到
    const collectSiblings = () => {
      const container = btnRef.current?.closest("form, aside, [data-select-group]") ?? document;
      const all = Array.from(container.querySelectorAll<HTMLElement>('[role=combobox]'));
      setSiblingTriggers(
        all
          .filter((el) => el !== btnRef.current)
          .map((el) => {
            const r = el.getBoundingClientRect();
            return { el, top: r.top, left: r.left, width: r.width, height: r.height };
          }),
      );
    };
    collectSiblings();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
      setSiblingTriggers([]);
    };
  }, [open, options.length]);

  const selected = options.find((o) => o.value === current);

  const commit = (v: string) => {
    if (!isControlled) setInternal(v);
    onValueChange?.(v);
    setOpen(false);
  };

  // 点外面关。用 mousedown 在 capture 阶段，但如果目标在 root 内就不关
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (rootRef.current?.contains(t)) return;
      if (listRef.current?.contains(t)) return;
      // 点在热区上：不关，让热区的 click 来处理切换
      if ((t as Element).classList?.contains("select-hotzone")) return;
      setOpen(false);
    };
    // 延迟到下一帧，避免本次打开的点击立刻把自己关掉
    const id = requestAnimationFrame(() => {
      document.addEventListener("mousedown", onDown, true);
    });
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("mousedown", onDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActive(options.findIndex((o) => o.value === current));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((a) => (a + 1) % options.length);
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => (a - 1 + options.length) % options.length);
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const o = options[active];
        if (o && !o.disabled) commit(o.value);
      }
      if (e.key === "Tab") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, active, options, current]);

  useEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        id={id ?? (listId ? `${listId}-trigger` : undefined)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border border-input bg-card text-left text-foreground transition-colors",
          "hover:border-muted-foreground/40 focus:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50",
          open && "border-ring ring-2 ring-ring/30",
          !selected && "text-muted-foreground",
          size === "sm" ? "h-8 px-2.5 text-xs" : "h-9 px-3 text-[13px]",
        )}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown className={cn("shrink-0 text-muted-foreground transition-transform duration-150", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4", open && "rotate-180")} />
      </button>

      {open && pos &&
        createPortal(
          <>
          {/* 其他 Select trigger 上的透明热区：让"直接切换"能工作 */}
          {siblingTriggers.map((t, i) => (
            <div
              className="select-hotzone"
              key={i}
              style={{
                position: "fixed",
                top: t.top,
                left: t.left,
                width: t.width,
                height: t.height,
                zIndex: 81,
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                // 直接触发目标 trigger 的 click，让它自己处理打开
                t.el.click();
                setOpen(false);
              }}
            />
          ))}
          <ul
          ref={listRef}
          id={listId}
          role="listbox"
          style={{ position: "fixed", top: pos.top, left: pos.left, width: pos.width, zIndex: 80 }}
          className={cn(
            "animate-popover-in max-h-64 overflow-y-auto rounded-lg border bg-card p-1 text-foreground shadow-lg",
            className,
          )}
        >
          {options.map((o, i) => {
            const isSelected = o.value === current;
            const isActive = i === active;
            return (
              <li
                key={o.value}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => !o.disabled && commit(o.value)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 transition-colors",
                  size === "sm" ? "text-xs" : "text-sm",
                  isActive && !o.disabled && "bg-muted",
                  o.disabled && "cursor-not-allowed opacity-50",
                  !o.disabled && !isActive && "hover:bg-muted/60",
                )}
              >
                <span className="truncate">{o.label}</span>
                {isSelected && <Check className={cn("shrink-0", size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />}
              </li>
            );
          })}
        </ul>
          </>,
          document.body,
        )}
    </div>
  );
}
