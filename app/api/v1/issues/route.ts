import { NextRequest } from "next/server";
import { ok, requireApiUser, validation } from "@/lib/api";
import { db } from "@/lib/db";
import { events, issues, users } from "@/lib/db/schema";
import { eq, desc, sql, like, or, and, gte } from "drizzle-orm";
import { isIssueStatus, isIssueCategory, isIssuePriority, STATUSES, CATEGORIES, PRIORITIES } from "@/lib/status";
import { normalizeLink } from "@/lib/validation";
import { logAudit, clientIp } from "@/lib/audit";
import { attachOwnedUploads } from "@/lib/uploads";
import { getSettings } from "@/lib/settings";
import { can } from "@/lib/auth";
import { loadComments, lastCommentPreview, type ApiComment, type LastCommentPreview } from "@/lib/issue-api";
import { emitIssueCreated } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

type IssueOut = {
  id: number;
  number: number;
  title: string;
  body: string;
  link: string | null;
  status: string;
  category: string;
  priority: string;
  pinned: boolean;
  author: { id: number; username: string; displayName: string | null };
  assignee: { id: number; username: string } | null;
  commentCount: number;
  imageCount: number;
  // 最新一条（当前 Token 能看到的）评论预览，没评论时是 null。
  // 这是为了提醒调用方：这条反馈底下还有讨论，别只看正文。
  lastComment: LastCommentPreview | null;
  // 只有带 include=comments 时才返回完整评论线程
  comments?: ApiComment[];
  createdAt: string;
  updatedAt: string;
};

function toOut(r: any, commentCount: number, lastComment: LastCommentPreview | null): IssueOut {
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
    author: { id: r.authorId, username: r.authorName, displayName: r.authorDisplayName },
    assignee: r.assigneeId ? { id: r.assigneeId, username: r.assigneeName } : null,
    commentCount,
    imageCount: Number(r.imageCount ?? 0),
    lastComment,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

// GET /api/v1/issues?status=open&category=bug&priority=high&q=xxx&author=me&limit=20&cursor=0
//   &updatedSince=2026-12-29T00:00:00.000Z   （只返回这个时间之后有更新的，含边界）
//   &include=comments                         （每条带上完整评论线程）
export async function GET(req: NextRequest) {
  const { user, error } = await requireApiUser("issue:view");
  if (error) return error;

  const sp = req.nextUrl.searchParams;
  const status = isIssueStatus(sp.get("status")) ? sp.get("status")! : undefined;
  const category = isIssueCategory(sp.get("category")) ? sp.get("category")! : undefined;
  const priority = isIssuePriority(sp.get("priority")) ? sp.get("priority")! : undefined;
  const q = sp.get("q")?.trim().slice(0, 100) || undefined;
  const author = sp.get("author") === "me" ? user.id : sp.get("author") ? Number(sp.get("author")) : undefined;
  const limit = Math.min(Math.max(Number(sp.get("limit")) || 20, 1), 100);
  const cursor = Math.max(Number(sp.get("cursor")) || 0, 0);
  const includeComments = (sp.get("include") ?? "").split(",").map((v) => v.trim()).includes("comments");

  let updatedSince: string | undefined;
  const updatedSinceRaw = sp.get("updatedSince")?.trim();
  if (updatedSinceRaw) {
    const d = new Date(updatedSinceRaw);
    if (Number.isNaN(d.getTime())) {
      return validation("`updatedSince` must be an ISO 8601 timestamp, e.g. 2026-12-29T00:00:00.000Z.");
    }
    updatedSince = d.toISOString();
  }

  const conds = [];
  if (status) conds.push(eq(issues.status, status as any));
  if (category) conds.push(eq(issues.category, category as any));
  if (priority) conds.push(eq(issues.priority, priority as any));
  if (author) conds.push(eq(issues.authorId, author));
  if (cursor) conds.push(sql`${issues.id} < ${cursor}`);
  if (updatedSince) conds.push(gte(issues.updatedAt, updatedSince));
  if (q) {
    const pat = `%${q.replace(/[%_]/g, "\\$&")}%`;
    conds.push(or(like(issues.title, pat), like(issues.body, pat)));
  }

  const imageCount = sql<number>`(select count(*) from uploads where uploads.issue_id = issues.id)`.mapWith(Number);

  const rows = db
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
      assigneeId: issues.assigneeId,
      assigneeName: sql<string | null>`(select a.username from users a where a.id = issues.assignee_id)`,
      imageCount,
    })
    .from(issues)
    .innerJoin(users, eq(issues.authorId, users.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(issues.pinned), desc(issues.id))
    .limit(limit + 1)
    .all();

  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit);

  // 评论一次查出来：既算数量、取最新一条做预览，include=comments 时直接带上完整线程
  const showInternal = can(user, "issue:comment.internal");
  const commentsByIssue = loadComments(page.map((r) => r.id), showInternal);
  const items = page.map((r) => {
    const list = commentsByIssue.get(r.id) ?? [];
    const last = list[list.length - 1];
    const out = toOut(r, list.length, last ? lastCommentPreview(last) : null);
    if (includeComments) out.comments = list;
    return out;
  });

  return ok({
    items,
    nextCursor: hasMore ? page[page.length - 1]?.id ?? null : null,
    hasMore,
  });
}

// POST /api/v1/issues
// body: { title, body, link?, category?, priority?, imageIds?: string[] }
// 也支持 { content }（第一行标题，其余说明），和网页表单一致
// imageIds 是先 POST /api/uploads 拿到的 id
export async function POST(req: NextRequest) {
  const { user, error } = await requireApiUser("issue:create");
  if (error) return error;

  let json: any;
  try {
    json = await req.json();
  } catch {
    return validation("Body must be JSON.");
  }

  let title = typeof json.title === "string" ? json.title.trim() : "";
  let body = typeof json.body === "string" ? json.body.trim() : "";
  if (!title && typeof json.content === "string") {
    const normalized = json.content.replace(/\r\n/g, "\n").trim();
    const idx = normalized.indexOf("\n");
    title = (idx === -1 ? normalized : normalized.slice(0, idx)).trim();
    body = idx === -1 ? "" : normalized.slice(idx + 1).trim();
  }

  if (title.length < 2) return validation("`title` must be at least 2 characters.");
  if (title.length > 120) return validation("`title` must be at most 120 characters.");
  if (body.length > 5000) return validation("`body` must be at most 5000 characters.");

  let link: string | null = null;
  if (json.link) {
    if (typeof json.link !== "string") return validation("`link` must be a string.");
    const r = normalizeLink(json.link);
    if (!r.ok) return validation(r.error);
    link = r.value;
  }

  const category = isIssueCategory(json.category) ? json.category : "other";
  const priority = isIssuePriority(json.priority) ? json.priority : "normal";
  const imageIds = Array.isArray(json.imageIds)
    ? json.imageIds.filter((v: unknown): v is string => typeof v === "string" && v.length > 0)
    : [];

  const now = new Date().toISOString();
  const inserted = db
    .insert(issues)
    .values({
      title,
      body: body || "（没有补充说明）",
      link,
      authorId: user.id,
      status: "open",
      category,
      priority,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: issues.id })
    .get();

  db.insert(events).values({ issueId: inserted.id, actorId: user.id, type: "created", createdAt: now }).run();
  const attached = imageIds.length ? attachOwnedUploads(imageIds, user.id, { issueId: inserted.id }, getSettings().maxImages) : 0;
  logAudit({ actorId: user.id, action: "issue.create", target: `issue:${inserted.id}`, meta: { via: "api", attachments: attached }, ip: await clientIp() });
  emitIssueCreated(inserted.id);

  return ok({ id: inserted.id, number: inserted.id, url: `/issues/${inserted.id}`, attachments: attached }, { status: 201 });
}
