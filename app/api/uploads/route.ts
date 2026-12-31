import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { can, getCurrentUser } from "@/lib/auth";
import { verifyCsrf } from "@/lib/csrf";
import { db, uploadsDir } from "@/lib/db";
import { uploads } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { detectUpload } from "@/lib/upload-sniff";
import { sanitizeName } from "@/lib/upload-shared";
import { sweepOrphanUploads } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// POST /api/uploads  (multipart/form-data: file, name?)
// 网页：cookie 会话 + x-csrf-token。AI：Authorization: Bearer nxs_...
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(user, "issue:create") && !can(user, "issue:comment")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  // Bearer Token 不是 cookie，天然没有 CSRF 的问题，不用再校验
  if (!user.viaToken && !(await verifyCsrf(req.headers.get("x-csrf-token")))) {
    return NextResponse.json({ error: "csrf" }, { status: 403 });
  }

  const cfg = getSettings();
  const imageMax = cfg.imageMaxMB * 1024 * 1024;
  const fileMax = Math.max(imageMax, cfg.fileMaxMB) * 1024 * 1024;

  // 先看声明的大小，太大就不往内存里读了
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > fileMax + 1024 * 1024) {
    return NextResponse.json({ error: "size", maxMB: cfg.fileMaxMB, kind: "file" }, { status: 413 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "nofile" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "nofile" }, { status: 400 });
  if (file.size === 0) return NextResponse.json({ error: "empty" }, { status: 400 });
  if (file.size > fileMax) {
    return NextResponse.json({ error: "size", maxMB: cfg.fileMaxMB, kind: "file" }, { status: 413 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const nameField = form.get("name");
  const originalName = sanitizeName(typeof nameField === "string" ? nameField : file.name) || sanitizeName(file.name);
  const detected = detectUpload(bytes, originalName || file.name);
  if (!detected.ok) return NextResponse.json({ error: detected.reason }, { status: 415 });
  const { mime, ext, kind } = detected.type;

  const limit = kind === "image" ? imageMax : fileMax;
  if (bytes.length > limit) {
    return NextResponse.json({ error: "size", maxMB: kind === "image" ? cfg.imageMaxMB : cfg.fileMaxMB, kind }, { status: 413 });
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");

  // 同一个人传过一模一样的文件，而且那条记录还没挂载：直接复用。
  const reusable = db
    .select({ id: uploads.id, filename: uploads.filename, size: uploads.size })
    .from(uploads)
    .where(and(eq(uploads.sha256, sha256), eq(uploads.uploaderId, user.id), isNull(uploads.issueId), isNull(uploads.commentId)))
    .get();
  if (reusable) {
    // 把原始名字更新成这次的（可能是同一个图换了名字）
    if (originalName) db.update(uploads).set({ originalName }).where(eq(uploads.id, reusable.id)).run();
    sweepOrphanUploads();
    return NextResponse.json({ id: reusable.id, mime, size: reusable.size, name: originalName || null, kind, url: `/api/uploads/${reusable.id}`, dedupe: true });
  }

  // 传过一样的文件，但已经挂在别的反馈/评论上了：文件复用，记录新建一条。
  // 不然把旧记录改挂到新地方，原来那条反馈的图就没了。
  const sameFile = db
    .select({ filename: uploads.filename })
    .from(uploads)
    .where(and(eq(uploads.sha256, sha256), eq(uploads.uploaderId, user.id)))
    .get();

  const id = randomUUID();
  const filename = sameFile?.filename ?? `${id}.${ext}`;
  if (!sameFile) fs.writeFileSync(path.join(uploadsDir(), filename), bytes);

  db.insert(uploads)
    .values({
      id,
      filename,
      mime,
      size: bytes.length,
      sha256,
      uploaderId: user.id,
      originalName: originalName || null,
      createdAt: new Date().toISOString(),
    })
    .run();

  sweepOrphanUploads();
  return NextResponse.json({ id, mime, size: bytes.length, name: originalName || null, kind, url: `/api/uploads/${id}` });
}
