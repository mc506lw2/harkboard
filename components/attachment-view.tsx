"use client";

import { useState } from "react";
import { FileArchive, FileText, Music } from "lucide-react";
import { Lightbox } from "@/components/lightbox";
import { cn, formatBytes } from "@/lib/utils";
import { attachmentLabel, kindOfMime, type AttachmentMeta } from "@/lib/upload-shared";

// 展示一组附件：图片九宫格（点开看大图）、视频播放器、音频、文件下载卡片。
// compact 用在评论里，缩略图小一圈。
export function AttachmentView({ items, compact = false }: { items: AttachmentMeta[]; compact?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!items.length) return null;

  const url = (a: AttachmentMeta) => `/api/uploads/${a.id}`;
  const images = items.filter((a) => kindOfMime(a.mime) === "image");
  const videos = items.filter((a) => kindOfMime(a.mime) === "video");
  const audios = items.filter((a) => kindOfMime(a.mime) === "audio");
  const files = items.filter((a) => kindOfMime(a.mime) === "file");
  // 一张图占一半，两张各一半，三张以上一行三张
  const imageBox = compact
    ? "h-24 w-24 sm:h-28 sm:w-28"
    : images.length === 1
      ? "aspect-video w-full sm:w-[calc(50%-6px)]"
      : "aspect-video w-[calc(50%-6px)] sm:w-[calc(33.333%-8px)]";

  return (
    <div className={cn("space-y-3", compact ? "mt-2" : "mt-4")}>
      {images.length > 0 && (
        <div className={cn("flex flex-wrap gap-2", !compact && "mt-4 gap-3")}>
          {images.map((img, i) => (
            <button
              key={img.id}
              type="button"
              onClick={() => setOpen(i)}
              className={cn(
                "group relative overflow-hidden rounded-md border bg-muted transition-opacity hover:opacity-90",
                imageBox,
              )}
              aria-label={attachmentLabel(img.name, img.id, img.mime)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url(img)}
                alt={attachmentLabel(img.name, img.id, img.mime)}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      )}

      {videos.map((v) => (
        <video
          key={v.id}
          src={url(v)}
          controls
          preload="metadata"
          playsInline
          className={cn("w-full rounded-lg border bg-black", compact ? "max-h-72" : "max-h-[70vh]")}
        >
          {attachmentLabel(v.name, v.id, v.mime)}
        </video>
      ))}

      {audios.map((a) => (
        <audio key={a.id} src={url(a)} controls preload="metadata" className="w-full max-w-md">
          {attachmentLabel(a.name, a.id, a.mime)}
        </audio>
      ))}

      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f) => (
            <li key={f.id}>
              <a
                href={url(f)}
                target="_blank"
                rel="noopener"
                className="inline-flex max-w-[18rem] items-center gap-2 rounded-md border bg-card px-3 py-1.5 text-sm transition-colors hover:bg-muted"
              >
                <FileChipIcon name={f.name ?? ""} />
                <span className="truncate">{attachmentLabel(f.name, f.id, f.mime)}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(f.size)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}

      <Lightbox
        items={images.map((img) => ({ url: url(img), alt: attachmentLabel(img.name, img.id, img.mime) }))}
        index={open}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}

function FileChipIcon({ name }: { name: string }) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["zip", "jar", "7z", "rar", "gz", "tgz", "docx", "xlsx", "pptx", "apk"].includes(ext)) {
    return <FileArchive className="h-4 w-4 shrink-0 text-muted-foreground" />;
  }
  if (["mp3", "wav", "ogg", "flac", "m4a"].includes(ext)) return <Music className="h-4 w-4 shrink-0 text-muted-foreground" />;
  return <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />;
}
