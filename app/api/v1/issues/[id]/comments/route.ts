import { NextRequest } from "next/server";
import { ok, requireApiUser, validation, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { comments, issues, users } from "@/lib/db/schema";
import { eq, asc } from "drizzle-orm";
import { can } from "@/lib/auth";
import { logAudit, clientIp } from "@/lib/audit";
import { attachOwnedUploads, attachmentsForComments } from "@/lib/uploads";
import { getSettings } from "@/lib/settings";
import { emitCommentCreated } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// GET /api/v1/issues/{id}/comments
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireApiUser("issue:view");
  if (error) return error;
  const id = Number.parseInt((await ctx.params).id, 10);
  if (!Number.isInteger(id) || id <= 0) return fail("not_found");
  if (!db.select({ id: issues.id }).from(issues).where(eq(issues.id, id)).get()) return fail("not_found");

  const showInternal = can(user, "issue:comment.internal");
  const rows = db
    .select({
      id: comments.id,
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
    .where(eq(comments.issueId, id))
    .orderBy(asc(comments.id))
    .all()
    .filter((c) => showInternal || !c.internal);
  const attachmentsByComment = attachmentsForComments(rows.map((c) => c.id));

  return ok(
    rows.map((c) => ({
      id: c.id,
      body: c.body,
      internal: !!c.internal,
      createdAt: c.createdAt,
      author: { id: c.authorId, username: c.authorName, displayName: c.authorDisplayName, kind: c.authorKind },
      attachments: (attachmentsByComment.get(c.id) ?? []).map((a) => ({ id: a.id, url: `/api/uploads/${a.id}`, mime: a.mime, size: a.size, name: a.name })),
    })),
  );
}

// POST /api/v1/issues/{id}/comments
// body: { body?, internal?, attachmentIds?: string[] }
// body 和 attachmentIds 至少要有一个。attachmentIds 来自先 POST /api/uploads
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireApiUser("issue:comment");
  if (error) return error;
  const id = Number.parseInt((await ctx.params).id, 10);
  if (!Number.isInteger(id) || id <= 0) return fail("not_found");
  if (!db.select({ id: issues.id }).from(issues).where(eq(issues.id, id)).get()) return fail("not_found");

  let json: any;
  try {
    json = await req.json();
  } catch {
    return validation("Body must be JSON.");
  }
  const body = typeof json.body === "string" ? json.body.trim() : "";
  const attachmentIds = Array.isArray(json.attachmentIds)
    ? json.attachmentIds.filter((v: unknown): v is string => typeof v === "string" && v.length > 0)
    : [];
  if (!body && !attachmentIds.length) return validation("`body` or `attachmentIds` is required.");
  if (body.length > 2000) return validation("`body` must be at most 2000 characters.");

  const internal = json.internal === true;
  if (internal && !can(user, "issue:comment.internal")) return fail("forbidden", "Missing permission: issue:comment.internal");

  const now = new Date().toISOString();
  const inserted = db
    .insert(comments)
    .values({ issueId: id, authorId: user.id, body, internal, createdAt: now })
    .returning({ id: comments.id })
    .get();
  const attached = attachmentIds.length ? attachOwnedUploads(attachmentIds, user.id, { commentId: inserted.id }, getSettings().maxImages) : 0;
  db.update(issues).set({ updatedAt: now }).where(eq(issues.id, id)).run();
  logAudit({ actorId: user.id, action: "comment.create", target: `issue:${id}`, meta: { via: "api", internal, attachments: attached }, ip: await clientIp() });
  emitCommentCreated(id, inserted.id, internal);

  return ok({ id: inserted.id, issueId: id, createdAt: now, attachments: attached }, { status: 201 });
}
