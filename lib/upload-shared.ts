// 附件相关的纯常量和纯函数。
// 客户端组件可以 import 这个文件（里面不能碰数据库和 node 模块）。

export type UploadKind = "image" | "video" | "audio" | "file";

// 一条附件记录对外长什么样（页面和 API 都用这个形状）
export type AttachmentMeta = { id: string; mime: string; size: number; name: string | null };

// 文件选择框的 accept：按扩展名列。Windows 上 .log / .json 这些没有注册 MIME，按类型列会选不到。
export const UPLOAD_ACCEPT = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".bmp",
  ".avif",
  ".mp4",
  ".webm",
  ".mov",
  ".m4a",
  ".mp3",
  ".wav",
  ".ogg",
  ".flac",
  ".pdf",
  ".zip",
  ".jar",
  ".docx",
  ".xlsx",
  ".pptx",
  ".gz",
  ".tgz",
  ".7z",
  ".rar",
  ".txt",
  ".log",
  ".json",
  ".csv",
  ".md",
  ".yaml",
  ".yml",
  ".toml",
  ".ini",
  ".xml",
].join(",");

export const MAX_ATTACH_NAME = 120;

export function kindOfMime(mime: string): UploadKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  return "file";
}

// 浏览器能直接显示 / 播放 / 当文本读的类型，这些 inline 返回；其他一律当下载。
export function isInlineMime(mime: string): boolean {
  return mime === "text/plain" || kindOfMime(mime) !== "file";
}

// 没有原始文件名时给一个显示名
export function attachmentLabel(name: string | null | undefined, id: string, mime: string): string {
  const trimmed = (name ?? "").trim();
  if (trimmed) return trimmed;
  const ext = (mime.split(";")[0].split("/")[1] || "bin").replace("jpeg", "jpg").replace("quicktime", "mov");
  return `attachment-${id.slice(0, 8)}.${ext}`;
}

// 文件名去危险字符、限长。只用于显示和下载时的名字，磁盘上的文件名永远是 uuid.ext。
export function sanitizeName(name: string): string {
  const cleaned = name
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "_")
    .trim();
  return (cleaned || "").slice(0, MAX_ATTACH_NAME);
}
