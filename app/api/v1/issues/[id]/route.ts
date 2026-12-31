import { NextRequest } from "next/server";
import { ok, requireApiUser, validation, fail } from "@/lib/api";
import { db } from "@/lib/db";
import { events, issues, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { isIssueStatus, isIssueCategory, isIssuePriority } from "@/lib/status";
import { can } from "@/lib/auth";
import { logAudit, clientIp } from "@/lib/audit";
import { getIssuePayload, usernameById } from "@/lib/issue-api";
import { emitIssueUpdated, type IssueChange } from "@/lib/webhooks";

export const dynamic = "force-dynamic";

// GET /api/v1/issues/{id}
export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireApiUser("issue:view");
  if (error) return error;

  const id = Number.parseInt((await ctx.params).id, 10);
  if (!Number.isInteger(id) || id <= 0) return fail("not_found");
  const payload = getIssuePayload(id, { includeInternal: can(user, "issue:comment.internal") });
  if (!payload) return fail("not_found");
  return ok(payload);
}

// PATCH /api/v1/issues/{id}
// body: { status?, priority?, category?, assigneeId? }
// 每个字段单独鉴权
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { user, error } = await requireApiUser("issue:view");
  if (error) return error;

  const id = Number.parseInt((await ctx.params).id, 10);
  if (!Number.isInteger(id) || id <= 0) return fail("not_found");

  let json: any;
  try {
    json = await req.json();
  } catch {
    return validation("Body must be JSON.");
  }

  const issue = db.select().from(issues).where(eq(issues.id, id)).get();
  if (!issue) return fail("not_found");

  const patch: Partial<typeof issues.$inferInsert> = {};
  const evs: { type: "status" | "priority" | "category" | "assign"; from: string | null; to: string | null }[] = [];
  const changes: IssueChange[] = [];

  if (json.status !== undefined) {
    if (!can(user, "issue:set.status")) return fail("forbidden", "Missing permission: issue:set.status");
    if (!isIssueStatus(json.status)) return validation("`status` must be one of: open, in_progress, waiting, done, closed");
    if (json.status !== issue.status) {
      evs.push({ type: "status", from: issue.status, to: json.status });
      changes.push({ field: "status", from: issue.status, to: json.status });
      patch.status = json.status;
    }
  }
  if (json.priority !== undefined) {
    if (!can(user, "issue:set.priority")) return fail("forbidden", "Missing permission: issue:set.priority");
    if (!isIssuePriority(json.priority)) return validation("`priority` must be one of: low, normal, high, urgent");
    if (json.priority !== issue.priority) {
      evs.push({ type: "priority", from: issue.priority, to: json.priority });
      changes.push({ field: "priority", from: issue.priority, to: json.priority });
      patch.priority = json.priority;
    }
  }
  if (json.category !== undefined) {
    if (!can(user, "issue:set.category")) return fail("forbidden", "Missing permission: issue:set.category");
    if (!isIssueCategory(json.category)) return validation("`category` must be one of: bug, feature, ui, other");
    if (json.category !== issue.category) {
      evs.push({ type: "category", from: issue.category, to: json.category });
      changes.push({ field: "category", from: issue.category, to: json.category });
      patch.category = json.category;
    }
  }
  if (json.assigneeId !== undefined) {
    if (!can(user, "issue:assign")) return fail("forbidden", "Missing permission: issue:assign");
    const v = json.assigneeId === null || json.assigneeId === 0 ? null : Number(json.assigneeId);
    if (v !== null && (!Number.isInteger(v) || !db.select({ id: users.id }).from(users).where(eq(users.id, v)).get())) {
      return validation("`assigneeId` must be a valid user id or null");
    }
    if (v !== issue.assigneeId) {
      evs.push({ type: "assign", from: issue.assigneeId ? String(issue.assigneeId) : null, to: v ? String(v) : null });
      changes.push({ field: "assignee", from: usernameById(issue.assigneeId), to: usernameById(v) });
      patch.assigneeId = v;
    }
  }

  if (Object.keys(patch).length === 0) {
    return ok({ id, changed: [] });
  }

  const now = new Date().toISOString();
  db.update(issues).set({ ...patch, updatedAt: now }).where(eq(issues.id, id)).run();
  for (const e of evs) {
    db.insert(events).values({ issueId: id, actorId: user.id, type: e.type, fromValue: e.from, toValue: e.to, createdAt: now }).run();
  }
  logAudit({ actorId: user.id, action: "issue.update", target: `issue:${id}`, meta: { via: "api", patch: Object.keys(patch) }, ip: await clientIp() });
  emitIssueUpdated(id, changes);

  return ok({ id, changed: Object.keys(patch) });
}
