import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { comments, users } from "@/lib/db/schema";
import { homeStats, listIssues, statusCounts, type IssueListRow } from "@/lib/issues";

// 首页需要的数据：汇总数字和最近反馈。
// 这里只读公开评论；内部备注永远不会出现在首页。

export type HomeLastComment = {
  body: string;
  createdAt: string;
  authorName: string;
  authorDisplayName: string | null;
};

export type HomeIssue = IssueListRow & { lastComment: HomeLastComment | null };

export type HomeOverview = {
  stats: {
    total: number;
    done: number;
    active: number;
    comments: number;
    people: number;
  };
  recent: HomeIssue[];
};

const RECENT_ROWS = 6;

export function getHomeOverview(): HomeOverview {
  const base = homeStats();
  const counts = statusCounts();
  const commentTotal =
    db
      .select({ n: sql<number>`count(*)`.mapWith(Number) })
      .from(comments)
      .where(eq(comments.internal, false))
      .get()?.n ?? 0;

  const recent = listIssues({ limit: RECENT_ROWS });
  const ids = recent.map((r) => r.id);
  const latestByIssue = new Map<number, HomeLastComment>();
  if (ids.length) {
    const rows = db
      .select({
        issueId: comments.issueId,
        body: comments.body,
        createdAt: comments.createdAt,
        authorName: users.username,
        authorDisplayName: users.displayName,
      })
      .from(comments)
      .innerJoin(users, eq(comments.authorId, users.id))
      .where(and(eq(comments.internal, false), inArray(comments.issueId, ids)))
      .orderBy(desc(comments.createdAt), desc(comments.id))
      .all();
    for (const row of rows) {
      if (!row.body.trim() || latestByIssue.has(row.issueId)) continue;
      latestByIssue.set(row.issueId, {
        body: row.body.trim(),
        createdAt: row.createdAt,
        authorName: row.authorName,
        authorDisplayName: row.authorDisplayName,
      });
    }
  }

  const withLatest = (row: IssueListRow): HomeIssue => ({
    ...row,
    lastComment: latestByIssue.get(row.id) ?? null,
  });

  return {
    stats: {
      total: base.total,
      done: base.done,
      active: counts.open + counts.in_progress + counts.waiting,
      comments: commentTotal,
      people: base.people,
    },
    recent: recent.map(withLatest),
  };
}
