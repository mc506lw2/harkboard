// 只看文件头判断类型，不信浏览器或用户声称的类型。
// 纯函数，不碰数据库。服务端专用（用到 Buffer）。

import type { UploadKind } from "./upload-shared";

export type Detected = { mime: string; ext: string; kind: UploadKind };
export type DetectResult = { ok: true; type: Detected } | { ok: false; reason: "type" | "heic" };

// 这些扩展名的内容是纯文本，存的时候保留原扩展名，方便下载后直接用
const TEXT_EXTS = new Set([
  "txt",
  "log",
  "json",
  "csv",
  "md",
  "markdown",
  "yaml",
  "yml",
  "toml",
  "ini",
  "cfg",
  "conf",
  "properties",
  "xml",
  "sh",
  "bat",
  "ps1",
]);

// zip 容器：按原始扩展名保留，下载后还是 .jar / .docx
const ZIP_EXTS = new Set(["jar", "docx", "xlsx", "pptx", "apk", "zip"]);

function extOf(name: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name || "");
  return m ? m[1].toLowerCase() : "";
}

const ok = (mime: string, ext: string, kind: UploadKind): DetectResult => ({ ok: true, type: { mime, ext, kind } });

export function detectUpload(b: Buffer, name = ""): DetectResult {
  const n = b.length;
  const at = (offset: number, sig: string) => n >= offset + sig.length && b.toString("latin1", offset, offset + sig.length) === sig;
  const ext = extOf(name);

  // ---- 图片 ----
  if (at(0, "\xff\xd8\xff")) return ok("image/jpeg", "jpg", "image");
  if (at(0, "\x89PNG\r\n\x1a\n")) return ok("image/png", "png", "image");
  if (at(0, "GIF87a") || at(0, "GIF89a")) return ok("image/gif", "gif", "image");
  if (at(0, "RIFF") && at(8, "WEBP")) return ok("image/webp", "webp", "image");
  if (at(0, "BM") && n > 14) return ok("image/bmp", "bmp", "image");

  // ---- ISO BMFF 容器：avif / heic / mp4 / mov / m4a ----
  if (at(4, "ftyp")) {
    const brand = b.toString("latin1", 8, Math.min(12, n));
    if (/avi[fs]/.test(brand)) return ok("image/avif", "avif", "image");
    if (/hei[cvx]|mif1|msf1/.test(brand)) return { ok: false, reason: "heic" };
    if (/^M4A[ 0-9]/.test(brand)) return ok("audio/mp4", "m4a", "audio");
    if (/qt/.test(brand)) return ok("video/quicktime", "mov", "video");
    return ok("video/mp4", "mp4", "video");
  }

  // ---- 音视频 ----
  if (at(0, "\x1a\x45\xdf\xa3")) return ok("video/webm", "webm", "video");
  if (at(0, "OggS")) return ok("audio/ogg", "ogg", "audio");
  if (at(0, "ID3") || (n >= 3 && b[0] === 0xff && (b[1] === 0xfb || b[1] === 0xf3 || b[1] === 0xf2))) {
    return ok("audio/mpeg", "mp3", "audio");
  }
  if (at(0, "RIFF") && at(8, "WAVE")) return ok("audio/wav", "wav", "audio");
  if (at(0, "fLaC")) return ok("audio/flac", "flac", "audio");

  // ---- 文档 / 压缩包 ----
  if (at(0, "%PDF")) return ok("application/pdf", "pdf", "file");
  if (at(0, "PK\x03\x04") || at(0, "PK\x05\x06")) return ok("application/zip", ZIP_EXTS.has(ext) ? ext : "zip", "file");
  if (at(0, "\x1f\x8b")) return ok("application/gzip", ext === "tgz" ? "tgz" : "gz", "file");
  if (at(0, "7z\xbc\xaf\x27\x1c")) return ok("application/x-7z-compressed", "7z", "file");
  if (at(0, "Rar!\x1a\x07")) return ok("application/vnd.rar", "rar", "file");

  // ---- 纯文本（日志、配置、崩溃报告）----
  // 前 8KB 没有一个 NUL 字节就当文本。UTF-16 文本每个字符都带 NUL，会被排掉，这是有意的。
  const probe = b.subarray(0, Math.min(n, 8192));
  if (n > 0 && !probe.includes(0)) return ok("text/plain", TEXT_EXTS.has(ext) ? ext : "txt", "file");

  return { ok: false, reason: "type" };
}
