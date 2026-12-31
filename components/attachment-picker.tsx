"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, FileArchive, FileText, Film, ImagePlus, Loader2, Music, RotateCcw, X } from "lucide-react";
import { useI18n } from "@/components/i18n-provider";
import { cn, formatBytes } from "@/lib/utils";
import { UPLOAD_ACCEPT, kindOfMime, type UploadKind } from "@/lib/upload-shared";

type Status = "uploading" | "done" | "error";

type Item = {
  key: string;
  file: File;
  name: string;
  size: number;
  kind: UploadKind; // 上传前按浏览器给的类型猜，上传完以服务端为准
  status: Status;
  progress: number;
  previewUrl?: string;
  id?: string;
  url?: string;
  mime?: string;
  error?: string;
};

type UploadOk = { id: string; url: string; mime: string; size: number; kind?: UploadKind };
type UploadFail = { error: string; maxMB?: number; kind?: string };
type Translate = (key: string, vars?: Record<string, string | number>) => string;

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

// 从剪贴板把文件捞出来：截图、在资源管理器里复制的文件都算。
// 必须在 paste 事件里同步调用，事件结束后剪贴板数据就读不到了。
export function filesFromClipboard(e: ClipboardEvent): File[] {
  const out: File[] = [];
  let i = 0;
  for (const item of Array.from(e.clipboardData?.items ?? [])) {
    if (item.kind !== "file") continue;
    const file = item.getAsFile();
    if (!file) continue;
    i += 1;
    // 截图一般叫 image.png，重个名，后面看着知道是粘贴进来的
    if (file.name && !/^image\.\w+$/i.test(file.name)) {
      out.push(file);
      continue;
    }
    const ext = file.type === "image/jpeg" ? "jpg" : (file.type.split("/")[1] || "png").replace("jpeg", "jpg");
    out.push(new File([file], `粘贴图片-${stamp()}-${i}.${ext}`, { type: file.type }));
  }
  return out;
}

// 用 XHR 而不是 fetch：只有 XHR 能拿到上传进度
function xhrUpload(file: File, csrf: string, onProgress: (pct: number) => void): Promise<UploadOk> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    // 30 秒起步，每 MB 再给 15 秒，网慢也不至于传一半被掐
    xhr.timeout = 30_000 + Math.ceil(file.size / 1024 / 1024) * 15_000;
    xhr.setRequestHeader("x-csrf-token", csrf);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    const failWith = (message: string, data?: UploadFail) => reject(Object.assign(new Error(message), { data }));
    xhr.onerror = () => failWith("network");
    xhr.ontimeout = () => failWith("timeout");
    xhr.onabort = () => failWith("network");
    xhr.onload = () => {
      let data: (UploadOk & UploadFail) | null = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.id) {
        resolve(data);
        return;
      }
      const code =
        xhr.status === 401 ? "unauthorized" : xhr.status === 403 ? "forbidden" : xhr.status === 413 ? "size" : (data?.error ?? "http");
      failWith(code, { error: code, maxMB: data?.maxMB, kind: data?.kind });
    };
    const form = new FormData();
    form.append("file", file, file.name);
    form.append("name", file.name);
    xhr.send(form);
  });
}

function describeError(err: unknown, name: string, t: Translate, imageMaxMB: number, fileMaxMB: number): string {
  const e = err as { message?: string; data?: UploadFail };
  const code = e.data?.error ?? e.message ?? "";
  switch (code) {
    case "size": {
      const mb = e.data?.maxMB ?? (e.data?.kind === "image" ? imageMaxMB : fileMaxMB);
      return t("issue.errorFileSize", { name, mb });
    }
    case "heic":
      return t("issue.errorHeic");
    case "type":
      return t("issue.errorFileType", { name });
    case "empty":
      return t("issue.errorFileEmpty", { name });
    case "network":
      return t("issue.errorNetwork");
    case "timeout":
      return t("issue.errorTimeout");
    case "unauthorized":
      return t("issue.errorLogin");
    case "forbidden":
    case "csrf":
      return t("common.forbidden");
    default:
      return t("common.error");
  }
}

export function AttachmentPicker({
  name,
  maxCount,
  imageMaxMB,
  fileMaxMB,
  compact = false,
  onBusyChange,
}: {
  // 提交时用哪个字段名带 id：反馈用 imageIds，评论用 attachmentIds
  name: string;
  maxCount: number;
  imageMaxMB: number;
  fileMaxMB: number;
  compact?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { t } = useI18n();
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<Item[]>([]);
  const pending = useRef<string[]>([]);
  const pumping = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      for (const it of itemsRef.current) if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
    };
  }, []);

  // 改列表都走这里：更新 state 的同时同步更新 itemsRef。
  // 这样加完文件立刻开始的上传能马上找到它，不用等 React 重新渲染。
  const commit = useCallback((fn: (prev: Item[]) => Item[]) => {
    if (!mounted.current) return;
    setItems((prev) => {
      const next = fn(prev);
      itemsRef.current = next;
      return next;
    });
  }, []);

  const update = useCallback(
    (key: string, patch: Partial<Item>) => {
      commit((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)));
    },
    [commit],
  );

  const busy = items.some((it) => it.status === "uploading");
  const lastBusy = useRef(false);
  useEffect(() => {
    if (busy !== lastBusy.current) {
      lastBusy.current = busy;
      onBusyChange?.(busy);
    }
  }, [busy, onBusyChange]);

  // 一次只传一个，排队。循环每次都会重新看队列，所以上传途中又加进来的也会被处理。
  const pump = useCallback(async () => {
    if (pumping.current) return;
    pumping.current = true;
    try {
      let csrf = "";
      try {
        const r = await fetch("/api/csrf");
        csrf = ((await r.json().catch(() => ({}))) as { token?: string }).token ?? "";
      } catch {
        csrf = "";
      }

      while (pending.current.length) {
        const key = pending.current.shift()!;
        const it = itemsRef.current.find((x) => x.key === key);
        // 已经被删掉了
        if (!it) continue;
        update(key, { status: "uploading", progress: 0, error: undefined });
        try {
          const res = await xhrUpload(it.file, csrf, (pct) => update(key, { progress: pct }));
          update(key, { status: "done", progress: 100, id: res.id, url: res.url, mime: res.mime, kind: res.kind ?? kindOfMime(res.mime) });
        } catch (err) {
          update(key, { status: "error", error: describeError(err, it.name, t, imageMaxMB, fileMaxMB) });
        }
      }
    } finally {
      pumping.current = false;
    }
  }, [update, t, imageMaxMB, fileMaxMB]);

  const addFiles = useCallback(
    (files: File[]) => {
      if (!files.length) return;
      const room = maxCount - itemsRef.current.length;
      if (room <= 0) {
        setNotice(t("issue.errorFileCount", { n: maxCount }));
        return;
      }
      setNotice(files.length > room ? t("issue.errorFileCount", { n: maxCount }) : null);

      const limitMb = (kind: UploadKind) => (kind === "image" ? imageMaxMB : fileMaxMB);
      const queued: string[] = [];
      const fresh: Item[] = files.slice(0, room).map((file) => {
        const kind = kindOfMime(file.type || "application/octet-stream");
        const name = file.name || "file";
        // 太大的直接标红，不白传一遍
        const tooBig = file.size > limitMb(kind) * 1024 * 1024;
        return {
          key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          file,
          name,
          size: file.size,
          kind,
          status: tooBig ? "error" : "uploading",
          progress: 0,
          error: tooBig ? t("issue.errorFileSize", { name, mb: limitMb(kind) }) : undefined,
          previewUrl: kind === "image" || kind === "video" ? URL.createObjectURL(file) : undefined,
        };
      });
      fresh.forEach((f) => {
        if (f.status === "uploading") queued.push(f.key);
      });
      pending.current.push(...queued);
      commit((prev) => [...prev, ...fresh]);
      void pump();
    },
    [maxCount, t, commit, pump],
  );

  const retry = useCallback(
    (key: string) => {
      pending.current.push(key);
      void pump();
    },
    [pump],
  );

  const remove = useCallback(
    (key: string) => {
      const it = itemsRef.current.find((x) => x.key === key);
      if (it?.previewUrl) URL.revokeObjectURL(it.previewUrl);
      pending.current = pending.current.filter((k) => k !== key);
      commit((prev) => prev.filter((x) => x.key !== key));
    },
    [commit],
  );

  // ---- 粘贴：在页面任何地方按 Ctrl/⌘+V 都行 ----
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = filesFromClipboard(e);
      if (!files.length) return;
      // 光标在文本框里、而且剪贴板里同时有文字：按用户的意思粘文字，不拦。
      // 注意只看 kind === "string" 的项：从资源管理器复制的 .log/.txt 是 kind === "file"，类型也是 text/plain。
      const el = document.activeElement;
      const inField =
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLInputElement && !["file", "checkbox", "radio", "button", "submit"].includes(el.type));
      const hasText = Array.from(e.clipboardData?.items ?? []).some((i) => i.kind === "string" && i.type === "text/plain");
      if (inField && hasText) return;
      e.preventDefault();
      addFiles(files);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [addFiles]);

  // ---- 拖拽：拖到页面任何地方都能放。不拦的话浏览器会直接打开这个文件，写了一半的内容就没了 ----
  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const onOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      setDragging(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      // 拖出窗口才算离开；在页面里的子元素之间移动会不停触发 dragleave
      if (e.relatedTarget === null) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      setDragging(false);
      addFiles(Array.from(e.dataTransfer?.files ?? []));
    };
    const onEnd = () => setDragging(false);
    document.addEventListener("dragover", onOver);
    document.addEventListener("dragleave", onLeave);
    document.addEventListener("drop", onDrop);
    window.addEventListener("dragend", onEnd);
    return () => {
      document.removeEventListener("dragover", onOver);
      document.removeEventListener("dragleave", onLeave);
      document.removeEventListener("drop", onDrop);
      window.removeEventListener("dragend", onEnd);
    };
  }, [addFiles]);

  const doneItems = items.filter((it) => it.status === "done" && it.id);

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        {items.map((it) => (
          <Tile key={it.key} it={it} compact={compact} onRemove={() => remove(it.key)} onRetry={() => retry(it.key)} />
        ))}
        {items.length < maxCount && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input text-xs text-muted-foreground transition-colors hover:border-muted-foreground/40 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              compact ? "h-20 w-20" : "h-24 w-24",
            )}
          >
            <ImagePlus className="h-5 w-5" />
            <span className="px-1">{t("issue.addAttachment")}</span>
          </button>
        )}
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        {t("issue.attachmentsHelp", { n: maxCount, mb: imageMaxMB, fmb: fileMaxMB })}
        <span className="block sm:inline">　{t("issue.attachHint")}</span>
      </p>
      {notice && (
        <p className="mt-1 text-[13px] text-red-600 dark:text-red-400" role="alert">
          {notice}
        </p>
      )}

      {doneItems.map((it) => (
        <input key={it.key} type="hidden" name={name} value={it.id} />
      ))}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={UPLOAD_ACCEPT}
        className="hidden"
        onChange={(e) => {
          addFiles(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-[90] flex items-center justify-center bg-black/40">
          <div className="animate-fade-in rounded-xl border border-dashed border-ring bg-card px-8 py-6 text-sm font-medium text-foreground shadow-lg">
            {t("issue.dropHint")}
          </div>
        </div>
      )}
    </div>
  );
}

function Tile({
  it,
  compact,
  onRemove,
  onRetry,
}: {
  it: Item;
  compact: boolean;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  const isMedia = !!it.previewUrl;
  const box = compact ? "h-20 w-20" : "h-24 w-24";
  const wide = compact ? "h-20 w-36" : "h-24 w-40";

  return (
    <div className={cn("relative overflow-hidden rounded-md border bg-muted", isMedia ? box : wide)}>
      {it.previewUrl && it.kind === "image" && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={it.previewUrl} alt="" className="h-full w-full object-cover" />
      )}
      {it.previewUrl && it.kind === "video" && (
        <video src={it.previewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
      )}
      {!isMedia && (
        <div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center text-muted-foreground">
          {it.kind === "audio" ? <Music className="h-5 w-5 shrink-0" /> : <TypeIcon name={it.name} />}
          <span className="w-full truncate text-[11px] text-foreground" title={it.name}>
            {it.name}
          </span>
        </div>
      )}

      {/* 上传中：遮罩 + 转圈 + 百分比 */}
      {it.status === "uploading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/60 text-white">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-[11px] tabular-nums">{it.progress < 100 ? `${it.progress}%` : "…"}</span>
          <span className="absolute bottom-0 left-0 h-0.5 bg-primary transition-all" style={{ width: `${Math.max(4, it.progress)}%` }} />
        </div>
      )}

      {/* 失败：红遮罩，写原因，能重试 */}
      {it.status === "error" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-950/85 px-1 text-center text-white">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-300" />
          <span className="line-clamp-3 text-[10px] leading-tight">{it.error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="mt-0.5 inline-flex items-center gap-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] hover:bg-white/25"
          >
            <RotateCcw className="h-3 w-3" />
            {t("issue.retry")}
          </button>
        </div>
      )}

      {it.status !== "error" && (
        <span className="absolute bottom-0 left-0 right-0 truncate bg-black/50 px-1 text-[10px] text-white">{formatBytes(it.size)}</span>
      )}

      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
        aria-label={t("issue.remove")}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

function TypeIcon({ name }: { name: string }) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["zip", "jar", "7z", "rar", "gz", "tgz", "docx", "xlsx", "pptx"].includes(ext)) return <FileArchive className="h-5 w-5 shrink-0" />;
  if (["mp4", "webm", "mov"].includes(ext)) return <Film className="h-5 w-5 shrink-0" />;
  return <FileText className="h-5 w-5 shrink-0" />;
}
