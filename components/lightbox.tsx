"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, ExternalLink, Minus, Plus, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/utils";

type Item = { url: string; alt: string };

const MIN_SCALE = 0.5;
const MAX_SCALE = 5;

export function Lightbox({ items, index, onClose }: { items: Item[]; index: number | null; onClose: () => void }) {
  const [current, setCurrent] = useState(index ?? 0);
  const [mounted, setMounted] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0, ox: 0, oy: 0 });
  const movedRef = useRef(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const { t } = useI18n();

  useEffect(() => setMounted(true), []);

  const resetView = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (index !== null) {
      setCurrent(index);
      resetView();
    }
  }, [index, resetView]);

  const go = useCallback(
    (delta: number) => {
      setCurrent((c) => (c + delta + items.length) % items.length);
      resetView();
    },
    [items.length, resetView],
  );

  const zoomBy = useCallback((factor: number) => {
    setScale((s) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, s * factor)));
  }, []);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "+" || e.key === "=") zoomBy(1.25);
      if (e.key === "-") zoomBy(0.8);
      if (e.key === "0") resetView();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [index, go, onClose, zoomBy, resetView]);

  useEffect(() => {
    if (scale <= 1) setOffset({ x: 0, y: 0 });
  }, [scale]);

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? 1.15 : 0.87);
  };

  const onMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    // 只有按住图片本身才开始拖动；点空白处不应该进入拖拽，而是直接关闭。
    if (e.target !== imgRef.current) return;
    e.preventDefault();
    movedRef.current = false;
    setDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    if (Math.abs(e.clientX - dragStart.current.x) > 3 || Math.abs(e.clientY - dragStart.current.y) > 3) {
      movedRef.current = true;
    }
    setOffset({
      x: dragStart.current.ox + (e.clientX - dragStart.current.x),
      y: dragStart.current.oy + (e.clientY - dragStart.current.y),
    });
  };

  const stopDrag = () => setDragging(false);

  const onStageClick = (e: React.MouseEvent) => {
    // 点图片外面（空白遮罩）= 关闭预览。拖拽结束时浏览器可能把 click 落在遮罩上，要忽略。
    if (e.target !== e.currentTarget) return;
    if (movedRef.current) {
      movedRef.current = false;
      return;
    }
    onClose();
  };

  if (!mounted || index === null || items.length === 0) return null;
  const item = items[current] ?? items[0];
  const canDrag = scale > 1;

  return createPortal(
    <div
      className="animate-overlay-in fixed inset-0 z-[100] flex flex-col items-center justify-center bg-neutral-950/95"
      style={{ position: "fixed", inset: 0, height: "100dvh", width: "100vw" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={item.alt}
    >
      {/* 关闭 */}
      <button
        type="button"
        onClick={onClose}
        className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
        aria-label={t("common.close")}
      >
        <X className="h-5 w-5" />
      </button>

      {/* 计数 */}
      {items.length > 1 && (
        <div className="absolute left-4 top-4 z-10 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white tabular-nums">
          {current + 1} / {items.length}
        </div>
      )}

      {/* 图片舞台：可缩放可拖拽 */}
      <div
        className="flex h-full w-full items-center justify-center overflow-hidden"
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={stopDrag}
        onMouseLeave={stopDrag}
        onClick={onStageClick}
        style={{ cursor: "default" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={imgRef}
          src={item.url}
          alt={item.alt}
          draggable={false}
          className="animate-fade-in max-h-[85vh] max-w-[90vw] rounded-lg object-contain shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_25px_60px_-10px_rgba(0,0,0,0.8)] select-none"
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: dragging ? "none" : "transform 0.15s cubic-bezier(0.16, 1, 0.3, 1)",
            cursor: canDrag ? (dragging ? "grabbing" : "grab") : "zoom-in",
          }}
          onClick={(e) => e.stopPropagation()}
          onDoubleClick={() => (scale > 1 ? resetView() : setScale(2))}
        />
      </div>

      {/* 底部工具栏 */}
      <div
        className="absolute bottom-6 z-10 flex items-center gap-1 rounded-full bg-white/10 p-1 text-white backdrop-blur"
        onClick={(e) => e.stopPropagation()}
      >
        {items.length > 1 && (
          <>
            <ToolBtn onClick={() => go(-1)} label={t("common.prev")}>
              <ChevronLeft className="h-5 w-5" />
            </ToolBtn>
            <ToolBtn onClick={() => go(1)} label={t("common.next")}>
              <ChevronRight className="h-5 w-5" />
            </ToolBtn>
            <Sep />
          </>
        )}
        <ToolBtn onClick={() => zoomBy(0.8)} label={t("lightbox.zoomOut")} disabled={scale <= MIN_SCALE}>
          <Minus className="h-4 w-4" />
        </ToolBtn>
        <span className="min-w-[3rem] text-center text-xs tabular-nums">{Math.round(scale * 100)}%</span>
        <ToolBtn onClick={() => zoomBy(1.25)} label={t("lightbox.zoomIn")} disabled={scale >= MAX_SCALE}>
          <Plus className="h-4 w-4" />
        </ToolBtn>
        <ToolBtn onClick={resetView} label={t("lightbox.reset")} disabled={scale === 1 && offset.x === 0 && offset.y === 0}>
          <RotateCcw className="h-4 w-4" />
        </ToolBtn>
        <Sep />
        <a
          href={item.url}
          target="_blank"
          rel="noopener"
          className="flex h-9 items-center gap-1.5 rounded-full px-3 text-sm transition-colors hover:bg-white/15"
        >
          <ExternalLink className="h-4 w-4" />
          {t("common.openOriginal")}
        </a>
      </div>

      {/* 操作提示：只在第一次显示几秒 */}
      {scale === 1 && <Hint text={t("lightbox.hint")} icon={<ZoomIn className="h-3.5 w-3.5" />} />}
    </div>,
    document.body,
  );
}

function Sep() {
  return <span className="mx-1 h-5 w-px bg-white/20" />;
}

function ToolBtn({
  onClick,
  label,
  disabled,
  children,
}: {
  onClick: () => void;
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
      className={cn(
        "flex h-9 w-9 items-center justify-center rounded-full transition-colors hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent",
      )}
    >
      {children}
    </button>
  );
}

function Hint({ text, icon }: { text: string; icon: React.ReactNode }) {
  const [show, setShow] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setShow(false), 3500);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute bottom-20 z-10 flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs text-white/80 backdrop-blur animate-fade-in">
      {icon}
      {text}
    </div>
  );
}
