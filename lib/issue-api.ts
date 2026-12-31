import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, events, issues, uploads, users } from "@/lib/db/schema";
import { attachmentsForComments } from "@/lib/uploads";

// API 和 Webhook 共用的「反馈快照」读取。
// 列表要让人一眼看到最新评论，详情和推送要把评论线程一起带上，不能再让 AI 只看正文。

export type ApiAttachment = { id: string; url: string; mime: string; size: number; name: string | null };

export type ApiAuthor = { id: number; username: string; displayName: string | null; kind: "human" | "bot" };

export type ApiComment = {
  id: number;
  body: string;
  internal: boolean;
  createdAt: string;
  author: ApiAuthor;
  attachments: ApiAttachment[];
};

// 列表里的「最新评论」预览：够 AI 看出有新追加，又不至于把列表撑爆
export type LastCommentPreview = {
  id: number;
  body: string;
  bodyTruncated: boolean;
  internal: boolean;
  createdAt: string;
  author: { id: number; username: string; displayName: string | null };
  attachmentCount: number;
};

export type IssuePayload = {
  id: number;
  number: number;
  title: string;
  body: string;
  link: string | null;
  status: string;
  category: string;
  priority: string;
  pinned: boolean;
  author: ApiAuthor;
  assignee: { id: number; username: string } | null;
  images: ApiAttachment[];
  attachments: ApiAttachment[];
  comments: ApiComment[];
  timeline: { type: string; from: string | null; to: string | null; at: string; actor: string }[];
  commentCount: number;
  createdAt: string;
  updatedAt: string;
};

const toAttachmentOut = (a: { id: string; mime: string; size: number; name: string | null }): ApiAttachment => ({
  id: a.id,
  url: `/api/uploads/${a.id}`,
  mime: a.mime,
  size: a.size,
  name: a.name,
});

// 按反馈 id 批量取评论（含评论附件）。includeInternal 为 false 时不返回内部备注。
export function loadComments(issueIds: number[], includeInternal: boolean): Map<number, ApiComment[]> {
  const ids = [...new Set(issueIds.filter((v) => Number.isInteger(v) && v > 0))];
  const out = new Map<number, ApiComment[]>();
  if (!ids.length) return out;

  const where = includeInternal
    ? inArray(comments.issueId, ids)
    : and(inArray(comments.issueId, ids), eq(comments.internal, false));

  const rows = db
    .select({
      id: comments.id,
      issueId: comments.issueId,
      body: comments.body,
      internal: comments.internal,
      createdAt: comments.createdAt,
      authorId: comments.authorId,
      authorName: users.username,
      authorDisplayName: users.displayName,
      authorKind: users.kind,
    })
    .from(comments)
    .innerJoin(users, eq(comments.authorId, users.id))
    .where(where)
    .orderBy(asc(comments.id))
    .all();

  const attachments = attachmentsForComments(rows.map((r) => r.id));
  for (const c of rows) {
    const list = out.get(c.issueId) ?? [];
    list.push({
      id: c.id,
      body: c.body,
      internal: !!c.internal,
      createdAt: c.createdAt,
      author: { id: c.authorId, username: c.authorName, displayName: c.authorDisplayName, kind: c.authorKind },
      attachments: (attachments.get(c.id) ?? []).map(toAttachmentOut),
    });
    out.set(c.issueId, list);
  }
  return out;
}

export function lastCommentPreview(c: ApiComment, maxLen = 300): LastCommentPreview {
  const truncated = c.body.length > maxLen;
  return {
    id: c.id,
    body: truncated ? `${c.body.slice(0, maxLen)}…` : c.body,
    bodyTruncated: truncated,
    internal: c.internal,
    createdAt: c.createdAt,
    author: { id: c.author.id, username: c.author.username, displayName: c.author.displayName },
    attachmentCount: c.attachments.length,
  };
}

// 单条反馈的完整快照（正文 + 附件 + 评论 + 时间线）。
export function getIssuePayload(issueId: number, opts: { includeInternal: boolean }): IssuePayload | null {
  const r = db
    .select({
      id: issues.id,
      title: issues.title,
      body: issues.body,
      link: issues.link,
      status: issues.status,
      category: issues.category,
      priority: issues.priority,
      pinned: issues.pinned,
      createdAt: issues.createdAt,
      updatedAt: issues.updatedAt,
      authorId: issues.authorId,
      authorName: users.username,
      authorDisplayName: users.displayName,
      authorKind: users.kind,
      assigneeId: issues.assigneeId,
      assigneeName: sql<string | null>`(select a.username from users a where a.id = issues.assignee_id)`,
    })
    .from(issues)
    .innerJoin(users, eq(issues.authorId, users.id))
    .where(eq(issues.id, issueId))
    .get();
  if (!r) return null;

  const images = db
    .select({ id: uploads.id, mime: uploads.mime, size: uploads.size, name: uploads.originalName })
    .from(uploads)
    .where(eq(uploads.issueId, issueId))
    .orderBy(asc(uploads.createdAt), asc(uploads.id))
    .all()
    .map(toAttachmentOut);

  const cs = loadComments([issueId], opts.includeInternal).get(issueId) ?? [];

  const evs = db
    .select({
      type: events.type,
      fromValue: events.fromValue,
      toValue: events.toValue,
      createdAt: events.createdAt,
      actorName: users.username,
    })
    .from(events)
    .innerJoin(users, eq(events.actorId, users.id))
    .where(eq(events.issueId, issueId))
    .orderBy(asc(events.id))
    .all();

  return {
    id: r.id,
    number: r.id,
    title: r.title,
    body: r.body,
    link: r.link,
    status: r.status,
    category: r.category,
    priority: r.priority,
    pinned: !!r.pinned,
    author: { id: r.authorId, username: r.authorName, displayName: r.authorDisplayName, kind: r.authorKind },
    assignee: r.assigneeId ? { id: r.assigneeId, username: r.assigneeName ?? `#${r.assigneeId}` } : null,
    images,
    attachments: images,
    comments: cs,
    timeline: evs.map((e) => ({ type: e.type, from: e.fromValue, to: e.toValue, at: e.createdAt, actor: e.actorName })),
    commentCount: cs.length,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

// 把用户 id 换成人能看懂的用户名（推送里的负责人变更用）
export function usernameById(id: number | null | undefined): string | null {
  if (id == null) return null;
  return db.select({ username: users.username }).from(users).where(eq(users.id, id)).get()?.username ?? `#${id}`;
}
