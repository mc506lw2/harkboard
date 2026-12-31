import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db, uploadsDir } from "@/lib/db";
import { uploads } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { attachmentLabel, isInlineMime } from "@/lib/upload-shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// GET /api/uploads/{id}
// 图片 / 视频 / 音频 / 文本直接看（支持 Range，视频才能拖进度条），其他类型当下载，用原始文件名。
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const row = db.select().from(uploads).where(eq(uploads.id, id)).get();
  if (!row) return new NextResponse("not found", { status: 404 });

  // 公开模式下未登录可看；否则必须登录
  const cfg = getSettings();
  if (!cfg.isPublic) {
    const user = await getCurrentUser();
    if (!user) return new NextResponse("unauthorized", { status: 401 });
  }

  const file = path.join(uploadsDir(), row.filename);
  let size: number;
  try {
    size = fs.statSync(file).size;
  } catch {
    return new NextResponse("not found", { status: 404 });
  }

  const inline = isInlineMime(row.mime);
  const downloadName = attachmentLabel(row.originalName, row.id, row.mime);
  const asciiName = downloadName.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "_") || "download";
  const disposition = inline
    ? "inline"
    : `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`;

  const headers: Record<string, string> = {
    "Content-Type": row.mime,
    "Accept-Ranges": "bytes",
    // id 是 uuid，内容永远不会变，可以让浏览器放心缓存
    "Cache-Control": "private, max-age=86400, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "Content-Disposition": disposition,
  };

  const range = req.headers.get("range");
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range.trim()) : null;
  if (m) {
    let start = m[1] ? Number.parseInt(m[1], 10) : Number.NaN;
    let end = m[2] ? Number.parseInt(m[2], 10) : Number.NaN;
    if (Number.isNaN(start)) {
      // bytes=-500：最后 500 字节
      start = Math.max(0, size - end);
      end = size - 1;
    } else if (Number.isNaN(end) || end >= size) {
      end = size - 1;
    }
    if (start > end || start >= size) {
      return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream;
    return new NextResponse(stream, {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
    });
  }

  const stream = Readable.toWeb(fs.createReadStream(file)) as ReadableStream;
  return new NextResponse(stream, { status: 200, headers: { ...headers, "Content-Length": String(size) } });
}
