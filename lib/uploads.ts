import fs from "node:fs";
import path from "node:path";
import { and, asc, eq, inArray, isNull, lt, notExists, sql } from "drizzle-orm";
import { db, uploadsDir } from "@/lib/db";
import { settings, uploads, users } from "@/lib/db/schema";
import type { AttachmentMeta } from "@/lib/upload-shared";

export type AttachmentTarget = { issueId: number } | { commentId: number };
export type AttachmentRow = AttachmentMeta;

const ATTACH_SELECT = { id: uploads.id, mime: uploads.mime, size: uploads.size, name: uploads.originalName };

export function toAttachment(r: { id: string; mime: string; size: number; name: string | null }): AttachmentRow {
  return { id: r.id, mime: r.mime, size: r.size, name: r.name };
}

// 把一批上传记录挂到反馈或评论上。
// 只认「这个人自己传的、还没挂到任何地方」的记录，防止拿别人的 id 或者重复挂。
export function attachOwnedUploads(ids: string[], userId: number, target: AttachmentTarget, limit: number): number {
  const unique = [...new Set(ids.map((v) => v.trim()).filter(Boolean))].slice(0, Math.max(0, limit));
  if (!unique.length) return 0;

  const owned = db
    .select({ id: uploads.id })
    .from(uploads)
    .where(and(inArray(uploads.id, unique), eq(uploads.uploaderId, userId), isNull(uploads.issueId), isNull(uploads.commentId)))
    .all();
  const ownedSet = new Set(owned.map((r) => r.id));

  let attached = 0;
  for (const id of unique) {
    if (!ownedSet.has(id)) continue;
    db.update(uploads).set(target).where(eq(uploads.id, id)).run();
    attached += 1;
  }
  return attached;
}

export function attachmentsForIssues(issueIds: number[]): Map<number, AttachmentRow[]> {
  const clean = cleanIds(issueIds);
  if (!clean.length) return new Map();
  const rows = db
    .select({ ...ATTACH_SELECT, parentId: uploads.issueId })
    .from(uploads)
    .where(inArray(uploads.issueId, clean))
    .orderBy(asc(uploads.createdAt), asc(uploads.id))
    .all();
  return groupBy(rows);
}

export function attachmentsForComments(commentIds: number[]): Map<number, AttachmentRow[]> {
  const clean = cleanIds(commentIds);
  if (!clean.length) return new Map();
  const rows = db
    .select({ ...ATTACH_SELECT, parentId: uploads.commentId })
    .from(uploads)
    .where(inArray(uploads.commentId, clean))
    .orderBy(asc(uploads.createdAt), asc(uploads.id))
    .all();
  return groupBy(rows);
}

const cleanIds = (ids: number[]) => [...new Set(ids.filter((v) => Number.isInteger(v) && v > 0))];

function groupBy(rows: { id: string; mime: string; size: number; name: string | null; parentId: number | null }[]) {
  const map = new Map<number, AttachmentRow[]>();
  for (const r of rows) {
    if (r.parentId === null) continue;
    const list = map.get(r.parentId) ?? [];
    list.push(toAttachment(r));
    map.set(r.parentId, list);
  }
  return map;
}

// ---------- 清理没用的上传 ----------
// 传了但一直没挂到反馈/评论上的文件（关页面、放弃提交），24 小时后删掉，免得硬盘被塞满。
// 头像和站点 Logo 也是"没挂载"的上传记录，要排除。

let lastSweepAt = 0;

// 删反馈后，把它名下的附件文件也从磁盘删掉。
// 去重复用文件时多条记录指向同一个文件，还有别的记录在用就不删文件。
export function removeUploadFiles(rows: { id: string; filename: string }[]): number {
  let removed = 0;
  for (const row of rows) {
    const stillUsed = db
      .select({ id: uploads.id })
      .from(uploads)
      .where(and(eq(uploads.filename, row.filename), sql`${uploads.id} <> ${row.id}`))
      .get();
    if (stillUsed) continue;
    try {
      fs.unlinkSync(path.join(uploadsDir(), row.filename));
      removed += 1;
    } catch {
      // 文件已经不在了
    }
  }
  return removed;
}

export function sweepOrphanUploads(maxAgeMs = 24 * 60 * 60 * 1000): number {
  const now = Date.now();
  if (now - lastSweepAt < 60 * 60 * 1000) return 0; // 最多每小时跑一次
  lastSweepAt = now;

  const cutoff = new Date(now - maxAgeMs).toISOString();
  const orphans = db
    .select({ id: uploads.id, filename: uploads.filename })
    .from(uploads)
    .where(
      and(
        isNull(uploads.issueId),
        isNull(uploads.commentId),
        lt(uploads.createdAt, cutoff),
        notExists(sql`(select 1 from ${users} where ${users.avatarUploadId} = ${uploads.id})`),
        notExists(sql`(select 1 from ${settings} where ${settings.value} = ${uploads.id})`),
      ),
    )
    .all();
  if (!orphans.length) return 0;

  let removed = 0;
  for (const o of orphans) {
    db.delete(uploads).where(eq(uploads.id, o.id)).run();
  }
  return removeUploadFiles(orphans);
}
