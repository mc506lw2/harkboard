"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, inArray, or } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, events, issues, uploads } from "@/lib/db/schema";
import { can, getCurrentUser, requireUser } from "@/lib/auth";
import { isIssueCategory, isIssuePriority, isIssueStatus } from "@/lib/status";
import { normalizeLink, toText } from "@/lib/validation";
import { getSettings } from "@/lib/settings";
import { logAudit, clientIp } from "@/lib/audit";
import { attachOwnedUploads, removeUploadFiles } from "@/lib/uploads";
import { getIssuePayload, usernameById } from "@/lib/issue-api";
import { emitCommentCreated, emitIssueCreated, emitIssueDeleted, emitIssueUpdated, type IssueChange } from "@/lib/webhooks";

export type ActionState = { error?: string; ok?: boolean };
export type FieldErrors = { content?: string; link?: string };

const splitContent = (raw: string) => {
  const normalized = raw.replace(/\r\n/g, "\n").trim();
  const idx = normalized.indexOf("\n");
  const title = (idx === -1 ? normalized : normalized.slice(0, idx)).trim();
  const body = idx === -1 ? "" : normalized.slice(idx + 1).trim();
  return { title, body };
};

function canTouch(user: Awaited<ReturnType<typeof getCurrentUser>>, issue: { authorId: number }) {
  if (!user) return false;
  if (can(user, "issue:edit.any") || can(user, "issue:delete.any")) return true;
  return issue.authorId === user.id;
}

// ---------- 新建 ----------

export async function createIssueAction(_prev: ActionState | undefined, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  if (!can(user, "issue:create")) return { error: "forbidden" };

  const cfg = getSettings();
  const { title, body } = splitContent(toText(formData.get("content")));
  const linkResult = normalizeLink(toText(formData.get("link")));
  if (!linkResult.ok) return { error: "link" };

  const category = toText(formData.get("category"));
  const priority = toText(formData.get("priority"));

  if (title.length < 2) return { error: "title" };
  if (title.length > cfg.titleMax) return { error: "titleLong" };
  if (body.length > cfg.bodyMax) return { error: "bodyLong" };

  const imageIds = formData
    .getAll("imageIds")
    .map((v) => toText(v).trim())
    .filter(Boolean)
    .slice(0, cfg.maxImages);

  const now = new Date().toISOString();
  const inserted = db
    .insert(issues)
    .values({
      title,
      body: body || "（没有补充说明）",
      link: linkResult.value,
      authorId: user.id,
      status: "open",
      category: isIssueCategory(category) ? category : "other",
      priority: isIssuePriority(priority) ? priority : "normal",
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: issues.id })
    .get();
  const issueId = inserted.id;

  db.insert(events).values({ issueId, actorId: user.id, type: "created", createdAt: now }).run();

  if (imageIds.length) attachOwnedUploads(imageIds, user.id, { issueId }, cfg.maxImages);
  emitIssueCreated(issueId);

  revalidatePath("/issues");
  redirect(`/issues/${issueId}`);
}

// ---------- 编辑 ----------

export async function editIssueAction(
  issueId: number,
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const issue = db
    .select({ id: issues.id, authorId: issues.authorId, title: issues.title, body: issues.body, link: issues.link })
    .from(issues)
    .where(eq(issues.id, issueId))
    .get();
  if (!issue) return { error: "notfound" };

  const editable = can(user, "issue:edit.any") || (can(user, "issue:edit.own") && issue.authorId === user.id);
  if (!editable) return { error: "forbidden" };

  const cfg = getSettings();
  const { title, body } = splitContent(toText(formData.get("content")));
  const linkResult = normalizeLink(toText(formData.get("link")));
  if (!linkResult.ok) return { error: "link" };
  if (title.length < 2) return { error: "title" };
  if (title.length > cfg.titleMax) return { error: "titleLong" };
  if (body.length > cfg.bodyMax) return { error: "bodyLong" };

  const nextBody = body || "（没有补充说明）";
  const changes: IssueChange[] = [];
  if (title !== issue.title) changes.push({ field: "title", from: issue.title, to: title });
  if (nextBody !== issue.body) changes.push({ field: "body", from: issue.body, to: nextBody });
  if (linkResult.value !== issue.link) changes.push({ field: "link", from: issue.link, to: linkResult.value });

  db.update(issues)
    .set({
      title,
      body: nextBody,
      link: linkResult.value,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(issues.id, issueId))
    .run();
  emitIssueUpdated(issueId, changes);

  revalidatePath(`/issues/${issueId}`);
  revalidatePath("/issues");
  return { ok: true };
}

// ---------- 评论 ----------

export async function addCommentAction(
  issueId: number,
  _prev: ActionState | undefined,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  if (!can(user, "issue:comment")) return { error: "forbidden" };

  const cfg = getSettings();
  const body = toText(formData.get("body")).trim();
  const attachmentIds = formData
    .getAll("attachmentIds")
    .map((v) => toText(v).trim())
    .filter(Boolean)
    .slice(0, cfg.maxImages);
  if (!body && !attachmentIds.length) return { error: "empty" };
  if (body.length > 2000) return { error: "long" };

  const internal = formData.get("internal") === "1";
  if (internal && !can(user, "issue:comment.internal")) return { error: "forbidden" };

  const issue = db.select({ id: issues.id }).from(issues).where(eq(issues.id, issueId)).get();
  if (!issue) return { error: "notfound" };

  const now = new Date().toISOString();
  const inserted = db
    .insert(comments)
    .values({ issueId, authorId: user.id, body, internal, createdAt: now })
    .returning({ id: comments.id })
    .get();
  if (attachmentIds.length) attachOwnedUploads(attachmentIds, user.id, { commentId: inserted.id }, cfg.maxImages);
  db.update(issues).set({ updatedAt: now }).where(eq(issues.id, issueId)).run();
  emitCommentCreated(issueId, inserted.id, internal);

  revalidatePath(`/issues/${issueId}`);
  revalidatePath("/issues");
  return { ok: true };
}

// ---------- 字段更新（状态/优先级/分类/指派/置顶） ----------

export type UpdateFieldState = { error?: string; ok?: boolean };

export async function setFieldAction(
  issueId: number,
  field: "status" | "priority" | "category" | "assigneeId" | "pinned",
  _prev: UpdateFieldState | undefined,
  formData: FormData,
): Promise<UpdateFieldState> {
  const user = await getCurrentUser();
  if (!user) return { error: "forbidden" };

  const permMap = {
    status: "issue:set.status",
    priority: "issue:set.priority",
    category: "issue:set.category",
    assigneeId: "issue:assign",
    pinned: "issue:pin",
  } as const;
  if (!can(user, permMap[field])) return { error: "forbidden" };

  const issue = db
    .select({
      id: issues.id,
      status: issues.status,
      priority: issues.priority,
      category: issues.category,
      assigneeId: issues.assigneeId,
      pinned: issues.pinned,
    })
    .from(issues)
    .where(eq(issues.id, issueId))
    .get();
  if (!issue) return { error: "notfound" };

  const now = new Date().toISOString();
  const eventType = { status: "status", priority: "priority", category: "category", assigneeId: "assign", pinned: "pin" } as const;

  let fromValue: string | null = null;
  let toValue: string | null = null;
  const patch: Partial<typeof issues.$inferInsert> = {};
  const changes: IssueChange[] = [];

  if (field === "status") {
    const v = toText(formData.get("status"));
    if (!isIssueStatus(v) || v === issue.status) return { ok: true };
    fromValue = issue.status;
    toValue = v;
    patch.status = v;
    changes.push({ field: "status", from: fromValue, to: toValue });
  } else if (field === "priority") {
    const v = toText(formData.get("priority"));
    if (!isIssuePriority(v) || v === issue.priority) return { ok: true };
    fromValue = issue.priority;
    toValue = v;
    patch.priority = v;
    changes.push({ field: "priority", from: fromValue, to: toValue });
  } else if (field === "category") {
    const v = toText(formData.get("category"));
    if (!isIssueCategory(v) || v === issue.category) return { ok: true };
    fromValue = issue.category;
    toValue = v;
    patch.category = v;
    changes.push({ field: "category", from: fromValue, to: toValue });
  } else if (field === "assigneeId") {
    const raw = toText(formData.get("assigneeId"));
    const v = raw ? Number.parseInt(raw, 10) : null;
    if (v !== null && !Number.isInteger(v)) return { error: "invalid" };
    if (v === issue.assigneeId) return { ok: true };
    fromValue = issue.assigneeId ? String(issue.assigneeId) : null;
    toValue = v ? String(v) : null;
    patch.assigneeId = v;
    changes.push({ field: "assignee", from: usernameById(issue.assigneeId), to: usernameById(v) });
  } else {
    const v = formData.get("pinned") === "1";
    if (v === issue.pinned) return { ok: true };
    fromValue = issue.pinned ? "1" : "0";
    toValue = v ? "1" : "0";
    patch.pinned = v;
    changes.push({ field: "pinned", from: issue.pinned, to: v });
    logAudit({ actorId: user.id, action: "issue.pin", target: `#${issueId}`, meta: { pinned: v } });
  }

  db.update(issues).set({ ...patch, updatedAt: now }).where(eq(issues.id, issueId)).run();
  db.insert(events)
    .values({
      issueId,
      actorId: user.id,
      type: eventType[field],
      fromValue,
      toValue,
      createdAt: now,
    })
    .run();
  emitIssueUpdated(issueId, changes);

  revalidatePath(`/issues/${issueId}`);
  revalidatePath("/issues");
  return { ok: true };
}

// ---------- 删除 ----------

export async function deleteIssueAction(issueId: number): Promise<ActionState> {
  const user = await requireUser();
  const issue = db
    .select({ id: issues.id, authorId: issues.authorId, title: issues.title })
    .from(issues)
    .where(eq(issues.id, issueId))
    .get();
  if (!issue) return { error: "notfound" };

  const allowed = can(user, "issue:delete.any") || (can(user, "issue:delete.own") && issue.authorId === user.id);
  if (!allowed) return { error: "forbidden" };
  const snapshot = getIssuePayload(issueId, { includeInternal: false });

  // 先记下它名下的附件文件，删完记录再把文件清掉（记录是级联删的，删完就查不到了）
  const ownedFiles = db
    .select({ id: uploads.id, filename: uploads.filename })
    .from(uploads)
    .where(
      or(
        eq(uploads.issueId, issueId),
        inArray(
          uploads.commentId,
          db.select({ id: comments.id }).from(comments).where(eq(comments.issueId, issueId)),
        ),
      ),
    )
    .all();

  db.delete(issues).where(eq(issues.id, issueId)).run();
  removeUploadFiles(ownedFiles);
  if (snapshot) emitIssueDeleted(snapshot);
  logAudit({ actorId: user.id, action: "issue.delete", target: `#${issueId}`, meta: { title: issue.title }, ip: await clientIp() });
  revalidatePath("/issues");
  redirect("/issues");
}
