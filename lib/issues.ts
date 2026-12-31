import { and, asc, desc, eq, like, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, events, inviteCodes, issues, roles, uploads, users } from "@/lib/db/schema";
import { attachmentsForComments, type AttachmentRow } from "@/lib/uploads";
import type { IssueCategory, IssuePriority, IssueStatus } from "@/lib/status";

const commentCount = sql<number>`(select count(*) from ${comments} where ${comments.issueId} = ${issues.id} and ${comments.internal} = 0)`.mapWith(Number);
const imageCount = sql<number>`(select count(*) from ${uploads} where ${uploads.issueId} = ${issues.id})`.mapWith(Number);
const issueCount = sql<number>`(select count(*) from issues where issues.author_id = users.id)`.mapWith(Number);

export type IssueListRow = {
  id: number;
  title: string;
  body: string;
  link: string | null;
  status: IssueStatus;
  category: IssueCategory;
  priority: IssuePriority;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  authorId: number;
  authorName: string;
  authorDisplayName: string | null;
  authorAvatarIcon: string | null;
  assigneeId: number | null;
  assigneeName: string | null;
  commentCount: number;
  imageCount: number;
};

export function listIssues(opts: {
  status?: IssueStatus;
  category?: IssueCategory;
  priority?: IssuePriority;
  authorId?: number;
  assigneeId?: number;
  q?: string;
  limit?: number;
}): IssueListRow[] {
  const conds = [];
  if (opts.status) conds.push(eq(issues.status, opts.status));
  if (opts.category) conds.push(eq(issues.category, opts.category));
  if (opts.priority) conds.push(eq(issues.priority, opts.priority));
  if (opts.authorId) conds.push(eq(issues.authorId, opts.authorId));
  if (opts.assigneeId) conds.push(eq(issues.assigneeId, opts.assigneeId));
  if (opts.q) {
    const pat = `%${opts.q.replace(/[%_]/g, "\\$&")}%`;
    conds.push(or(like(issues.title, pat), like(issues.body, pat)));
  }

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
      authorAvatarIcon: users.avatarIcon,
      assigneeId: issues.assigneeId,
      assigneeName: sql<string | null>`(select coalesce(a.display_name, a.username) from users a where a.id = issues.assignee_id)`,
      commentCount,
      imageCount,
    })
    .from(issues)
    .innerJoin(users, eq(issues.authorId, users.id))
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(issues.pinned), desc(issues.createdAt), desc(issues.id))
    .limit(opts.limit ?? 300)
    .all();

  return rows as IssueListRow[];
}

export type StatusCounts = Record<IssueStatus | "all", number>;

export function statusCounts(): StatusCounts {
  const rows = db
    .select({ status: issues.status, n: sql<number>`count(*)`.mapWith(Number) })
    .from(issues)
    .groupBy(issues.status)
    .all();
  const out: StatusCounts = { all: 0, open: 0, in_progress: 0, waiting: 0, done: 0, closed: 0 };
  for (const r of rows) {
    out[r.status] = r.n;
    out.all += r.n;
  }
  return out;
}

export function homeStats() {
  const total = db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(issues).get()?.n ?? 0;
  const done = db.select({ n: sql<number>`count(*)`.mapWith(Number) }).from(issues).where(eq(issues.status, "done")).get()?.n ?? 0;
  const people = db
    .select({ n: sql<number>`count(distinct author_id)`.mapWith(Number) })
    .from(issues)
    .get()?.n ?? 0;
  return { total, done, people };
}

export type IssueDetail = {
  issue: {
    id: number;
    title: string;
    body: string;
    link: string | null;
    status: IssueStatus;
    category: IssueCategory;
    priority: IssuePriority;
    pinned: boolean;
    createdAt: string;
    updatedAt: string;
    authorId: number;
    authorName: string;
    authorDisplayName: string | null;
    authorAvatarIcon: string | null;
    authorRoleId: number;
    assigneeId: number | null;
    assigneeName: string | null;
    assigneeDisplayName: string | null;
  };
  images: { id: string; filename: string; mime: string; size: number; name: string | null }[];
  comments: {
    id: number;
    body: string;
    internal: boolean;
    createdAt: string;
    authorId: number;
    authorName: string;
    authorDisplayName: string | null;
    authorAvatarIcon: string | null;
    authorRoleId: number;
    attachments: AttachmentRow[];
  }[];
  events: {
    id: number;
    type: "created" | "status" | "assign" | "priority" | "category" | "pin";
    fromValue: string | null;
    toValue: string | null;
    createdAt: string;
    actorName: string;
  }[];
};

export function getIssue(id: number): IssueDetail | null {
  const issue = db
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
      authorAvatarIcon: users.avatarIcon,
      authorRoleId: users.roleId,
      assigneeId: issues.assigneeId,
      assigneeName: sql<string | null>`(select a.username from users a where a.id = issues.assignee_id)`,
      assigneeDisplayName: sql<string | null>`(select a.display_name from users a where a.id = issues.assignee_id)`,
    })
    .from(issues)
    .innerJoin(users, eq(issues.authorId, users.id))
    .where(eq(issues.id, id))
    .get();
  if (!issue) return null;

  const images = db
    .select({ id: uploads.id, filename: uploads.filename, mime: uploads.mime, size: uploads.size, name: uploads.originalName })
    .from(uploads)
    .where(eq(uploads.issueId, id))
    .orderBy(asc(uploads.createdAt), asc(uploads.id))
    .all();

  const authorRole = db.select({ key: roles.key }).from(roles).where(eq(roles.id, issue.authorRoleId)).get();
  const isAuthorAdmin = authorRole?.key === "admin" || authorRole?.key === "owner";

  const commentRows = db
    .select({
      id: comments.id,
      body: comments.body,
      internal: comments.internal,
      createdAt: comments.createdAt,
      authorId: comments.authorId,
      authorName: users.username,
      authorDisplayName: users.displayName,
      authorAvatarIcon: users.avatarIcon,
      authorRoleId: users.roleId,
    })
    .from(comments)
    .innerJoin(users, eq(comments.authorId, users.id))
    .where(eq(comments.issueId, id))
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .all();
  const attachmentsByComment = attachmentsForComments(commentRows.map((c) => c.id));

  const eventRows = db
    .select({
      id: events.id,
      type: events.type,
      fromValue: events.fromValue,
      // assign 事件存的是用户 id，这里直接解析成显示名
      toValue: sql<string | null>`case when events.type = 'assign' and events.to_value is not null
        then (select coalesce(u.display_name, u.username) from users u where u.id = cast(events.to_value as integer))
        else events.to_value end`,
      createdAt: events.createdAt,
      actorName: users.username,
    })
    .from(events)
    .innerJoin(users, eq(events.actorId, users.id))
    .where(eq(events.issueId, id))
    .orderBy(asc(events.createdAt), asc(events.id))
    .all();

  return {
    issue: { ...issue, authorName: issue.authorName, authorDisplayName: issue.authorDisplayName, authorRoleId: issue.authorRoleId },
    images,
    comments: commentRows.map((c) => ({ ...c, attachments: (attachmentsByComment.get(c.id) ?? []) as AttachmentRow[] })),
    events: eventRows,
  };
}

// ---------- 用户管理 ----------

export type UserRow = {
  id: number;
  username: string;
  displayName: string | null;
  email: string | null;
  avatarIcon: string | null;
  kind: "human" | "bot";
  description: string | null;
  status: "active" | "suspended";
  lastLoginAt: string | null;
  createdAt: string;
  roleId: number;
  roleKey: string;
  roleName: string;
  issueCount: number;
};

export function listUsers(): UserRow[] {
  return db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      email: users.email,
      avatarIcon: users.avatarIcon,
      kind: users.kind,
      description: users.description,
      status: users.status,
      lastLoginAt: users.lastLoginAt,
      createdAt: users.createdAt,
      roleId: users.roleId,
      roleKey: roles.key,
      roleName: roles.name,
      issueCount,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .orderBy(asc(users.id))
    .all();
}

export function listAssignableUsers(): { id: number; name: string }[] {
  return db
    .select({ id: users.id, name: sql<string>`coalesce(${users.displayName}, ${users.username})` })
    .from(users)
    .where(eq(users.status, "active"))
    .orderBy(asc(users.id))
    .all();
}

// ---------- 角色 ----------

export type RoleRow = {
  id: number;
  key: string;
  name: string;
  description: string | null;
  permissions: string[];
  isSystem: boolean;
  memberCount: number;
};

export function listRoles(): RoleRow[] {
  // 子查询里不用 drizzle 的列插值，直接写原生 SQL，避免别名解析歧义
  const memberCount = sql<number>`(select count(*) from users where users.role_id = roles.id)`.mapWith(Number);
  return db
    .select({
      id: roles.id,
      key: roles.key,
      name: roles.name,
      description: roles.description,
      permissions: roles.permissions,
      isSystem: roles.isSystem,
      memberCount,
    })
    .from(roles)
    .orderBy(asc(roles.id))
    .all()
    .map((r) => {
      let perms: string[] = [];
      try {
        const p = JSON.parse(r.permissions);
        if (Array.isArray(p)) perms = p.filter((x) => typeof x === "string");
      } catch {
        perms = [];
      }
      return { ...r, permissions: perms };
    });
}

// ---------- 密令 ----------

export type InviteCodeRow = {
  id: number;
  code: string;
  maxUses: number | null;
  usedCount: number;
  note: string | null;
  roleName: string;
  creatorName: string;
  createdAt: string;
};

export function listInviteCodes(): InviteCodeRow[] {
  return db
    .select({
      id: inviteCodes.id,
      code: inviteCodes.code,
      maxUses: inviteCodes.maxUses,
      usedCount: inviteCodes.usedCount,
      note: inviteCodes.note,
      roleName: roles.name,
      creatorName: users.username,
      createdAt: inviteCodes.createdAt,
    })
    .from(inviteCodes)
    .innerJoin(roles, eq(inviteCodes.roleId, roles.id))
    .innerJoin(users, eq(inviteCodes.createdBy, users.id))
    .orderBy(desc(inviteCodes.id))
    .all();
}
