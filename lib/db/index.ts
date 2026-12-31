import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { hashPassword } from "@/lib/password";
import { SYSTEM_ROLES, serializePermissions } from "@/lib/permissions";

export function dataDir(): string {
  return process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), "data");
}

export function uploadsDir(): string {
  return path.join(dataDir(), "uploads");
}

type DbBundle = {
  sqlite: InstanceType<typeof Database>;
  db: BetterSQLite3Database<typeof schema>;
};

const globalForDb = globalThis as unknown as { __harkboardDb?: DbBundle };

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  permissions TEXT NOT NULL DEFAULT '[]',
  is_system INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT,
  email TEXT,
  avatar_upload_id TEXT,
  kind TEXT NOT NULL DEFAULT 'human' CHECK (kind IN ('human','bot')),
  avatar_icon TEXT,
  description TEXT,
  role_id INTEGER NOT NULL REFERENCES roles(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  last_login_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS issues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  link TEXT,
  author_id INTEGER NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','waiting','done','closed')),
  category TEXT NOT NULL DEFAULT 'bug' CHECK (category IN ('bug','feature','ui','other')),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  assignee_id INTEGER REFERENCES users(id),
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_issues_status ON issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_author ON issues(author_id);
CREATE TABLE IF NOT EXISTS comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  internal INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_issue ON comments(issue_id);
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('created','status','assign','priority','category','pin')),
  from_value TEXT,
  to_value TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_issue ON events(issue_id);
CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  mime TEXT NOT NULL,
  size INTEGER NOT NULL,
  sha256 TEXT NOT NULL DEFAULT '',
  uploader_id INTEGER NOT NULL REFERENCES users(id),
  issue_id INTEGER REFERENCES issues(id) ON DELETE CASCADE,
  comment_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
  original_name TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_uploads_issue ON uploads(issue_id);
CREATE TABLE IF NOT EXISTS invite_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  max_uses INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0,
  role_id INTEGER NOT NULL DEFAULT 1 REFERENCES roles(id),
  note TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS translations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  locale TEXT NOT NULL,
  ns TEXT NOT NULL DEFAULT 'common',
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tr_unique ON translations(locale, ns, key);
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  target TEXT,
  meta TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
CREATE TABLE IF NOT EXISTS api_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL UNIQUE,
  prefix TEXT NOT NULL,
  name TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scopes TEXT NOT NULL DEFAULT '["issue:read","issue:write","comment:write"]',
  expires_at TEXT,
  last_used_at TEXT,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE TABLE IF NOT EXISTS webhooks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  secret TEXT NOT NULL,
  events TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  webhook_id INTEGER NOT NULL REFERENCES webhooks(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','success','failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  response_status INTEGER,
  error TEXT,
  next_attempt_at TEXT,
  last_attempt_at TEXT,
  delivered_at TEXT,
  created_at TEXT NOT NULL
);
`;

// 索引单独建，因为旧库的列要等 migrate() 补上后才能建索引
const INDEX_SQL = `
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_oauth_subject ON users(oauth_subject) WHERE oauth_subject IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_issues_pinned ON issues(pinned);
CREATE INDEX IF NOT EXISTS idx_uploads_hash ON uploads(sha256);
CREATE INDEX IF NOT EXISTS idx_uploads_comment ON uploads(comment_id);
CREATE INDEX IF NOT EXISTS idx_tokens_user ON api_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_tokens_hash ON api_tokens(token_hash);
CREATE INDEX IF NOT EXISTS idx_events_issue ON events(issue_id);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_webhook ON webhook_deliveries(webhook_id, created_at);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_due ON webhook_deliveries(status, next_attempt_at);
`;

function hasColumn(sqlite: InstanceType<typeof Database>, table: string, column: string): boolean {
  const cols = sqlite.pragma(`table_info(${table})`) as { name: string }[];
  return cols.some((c) => c.name === column);
}

function hasTable(sqlite: InstanceType<typeof Database>, table: string): boolean {
  return !!sqlite
    .prepare("select name from sqlite_master where type='table' and name=?")
    .get(table);
}

// 从旧版（v1：users.role 是文本）升级到角色表
function migrate(sqlite: InstanceType<typeof Database>): void {
  const now = new Date().toISOString();

  // 1. 确保系统角色存在
  const insertRole = sqlite.prepare(
    "insert or ignore into roles (key, name, description, permissions, is_system, created_at) values (?, ?, ?, ?, 1, ?)",
  );
  for (const r of Object.values(SYSTEM_ROLES)) {
    insertRole.run(r.key, r.name, r.description, serializePermissions(r.permissions), now);
  }

  const roleIdByKey = (key: string): number =>
    (sqlite.prepare("select id from roles where key=?").get(key) as { id: number }).id;

  // 2. 旧库：users 表有 role 文本列，没有 role_id。直接加列回填，旧列留着不管。
  if (hasTable(sqlite, "users") && !hasColumn(sqlite, "users", "role_id")) {
    sqlite.exec("alter table users add column role_id INTEGER");
    const rows = sqlite.prepare("select id, role from users").all() as { id: number; role: string }[];
    // 旧版的 "admin" 是全权限，对应新版的 owner
    const adminId = roleIdByKey("owner");
    const memberId = roleIdByKey("member");
    const upd = sqlite.prepare("update users set role_id=? where id=?");
    for (const r of rows) upd.run(r.role === "admin" ? adminId : memberId, r.id);
  }

  // 3. 新列补齐
  for (const [table, column, ddl] of [
    ["users", "display_name", "alter table users add column display_name TEXT"],
    ["users", "email", "alter table users add column email TEXT"],
    ["users", "avatar_upload_id", "alter table users add column avatar_upload_id TEXT"],
    ["users", "status", "alter table users add column status TEXT NOT NULL DEFAULT 'active'"],
    ["users", "last_login_at", "alter table users add column last_login_at TEXT"],
    ["users", "kind", "alter table users add column kind TEXT NOT NULL DEFAULT 'human'"],
    ["users", "avatar_icon", "alter table users add column avatar_icon TEXT"],
    ["users", "description", "alter table users add column description TEXT"],
    ["users", "oauth_subject", "alter table users add column oauth_subject TEXT"],
    ["issues", "category", "alter table issues add column category TEXT NOT NULL DEFAULT 'bug'"],
    ["issues", "priority", "alter table issues add column priority TEXT NOT NULL DEFAULT 'normal'"],
    ["issues", "assignee_id", "alter table issues add column assignee_id INTEGER"],
    ["issues", "pinned", "alter table issues add column pinned INTEGER NOT NULL DEFAULT 0"],
    ["comments", "internal", "alter table comments add column internal INTEGER NOT NULL DEFAULT 0"],
    ["uploads", "sha256", "alter table uploads add column sha256 TEXT NOT NULL DEFAULT ''"],
    ["uploads", "comment_id", "alter table uploads add column comment_id INTEGER REFERENCES comments(id) ON DELETE CASCADE"],
    ["uploads", "original_name", "alter table uploads add column original_name TEXT"],
    ["invite_codes", "role_id", "alter table invite_codes add column role_id INTEGER"],
    ["events", "from_value", "alter table events add column from_value TEXT"],
    ["events", "to_value", "alter table events add column to_value TEXT"],
  ] as const) {
    if (hasTable(sqlite, table) && !hasColumn(sqlite, table, column)) {
      sqlite.exec(ddl);
    }
  }

  // 3b. events 旧列 from_status/to_status → from_value/to_value
  if (hasTable(sqlite, "events") && hasColumn(sqlite, "events", "from_status") && hasColumn(sqlite, "events", "from_value")) {
    sqlite.exec("update events set from_value = from_status where from_value is null and from_status is not null");
    sqlite.exec("update events set to_value = to_status where to_value is null and to_status is not null");
  }

  // 3c. 旧库 events 表的 CHECK 约束只允许 created/status，新版本有 assign/priority/category/pin。
  // SQLite 不支持改 CHECK，只能重建表：建新表 → 搬数据 → 删旧表 → 改名。
  if (hasTable(sqlite, "events")) {
    const ddl = (sqlite.prepare("select sql from sqlite_master where type='table' and name='events'").get() as { sql: string })
      .sql;
    if (ddl && !/assign/.test(ddl)) {
      sqlite.exec(`
        CREATE TABLE events_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
          actor_id INTEGER NOT NULL REFERENCES users(id),
          type TEXT NOT NULL CHECK (type IN ('created','status','assign','priority','category','pin')),
          from_value TEXT,
          to_value TEXT,
          created_at TEXT NOT NULL
        );
        INSERT INTO events_new (id, issue_id, actor_id, type, from_value, to_value, created_at)
          SELECT id, issue_id, actor_id, type, from_value, to_value, created_at FROM events;
        DROP TABLE events;
        ALTER TABLE events_new RENAME TO events;
      `);
    }
  }

  // 4. invite_codes.role_id 为空的，指向 member
  if (hasColumn(sqlite, "invite_codes", "role_id")) {
    sqlite.prepare("update invite_codes set role_id=? where role_id is null").run(roleIdByKey("member"));
  }

  // 5. users.role_id 为空的，指向 member
  sqlite.prepare("update users set role_id=? where role_id is null").run(roleIdByKey("member"));
}

function seed(sqlite: InstanceType<typeof Database>): void {
  const now = new Date().toISOString();
  const adminUsername = process.env.ADMIN_USERNAME || "admin";
  const configuredPassword = process.env.ADMIN_PASSWORD;
  const existing = sqlite
    .prepare("select id from users where lower(username)=lower(?)")
    .get(adminUsername) as { id: number } | undefined;
  if (existing) return;

  // 没配初始密码时随机生成并只打印一次，避免所有部署共用同一个默认密码
  const generated = !configuredPassword;
  const adminPassword = configuredPassword || randomBytes(12).toString("base64url");
  const owner = sqlite.prepare("select id from roles where key='owner'").get() as { id: number };
  sqlite
    .prepare(
      "insert into users (username, password_hash, role_id, status, created_at) values (?, ?, ?, 'active', ?)",
    )
    .run(adminUsername, hashPassword(adminPassword), owner.id, now);
  if (generated) {
    console.log(`[harkboard] 已创建管理员账号 "${adminUsername}"，随机初始密码：${adminPassword}`);
    console.log("[harkboard] 请登录后尽快修改密码；也可以在首次启动前用 ADMIN_PASSWORD 指定初始密码。");
  }
}

// 新安装用 harkboard.db；已有部署若只有旧的 nexusmc.db，就继续用旧文件，数据不用迁移
function databaseFile(): string {
  const next = path.join(dataDir(), "harkboard.db");
  const legacy = path.join(dataDir(), "nexusmc.db");
  if (!fs.existsSync(next) && fs.existsSync(legacy)) return legacy;
  return next;
}

function createDb(): DbBundle {
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.mkdirSync(uploadsDir(), { recursive: true });

  const sqlite = new Database(databaseFile());
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(SCHEMA_SQL);
  migrate(sqlite);
  sqlite.exec(INDEX_SQL);
  seed(sqlite);

  return { sqlite, db: drizzle(sqlite, { schema }) };
}

function getBundle(): DbBundle {
  if (!globalForDb.__harkboardDb) {
    globalForDb.__harkboardDb = createDb();
  }
  return globalForDb.__harkboardDb;
}

// 懒加载：模块导入时不开数据库，第一次真正查询时才开
function lazy<T extends object>(pick: (b: DbBundle) => T): T {
  return new Proxy({} as T, {
    get(_target, prop, receiver) {
      const real = pick(getBundle());
      const value = Reflect.get(real, prop, receiver);
      return typeof value === "function" ? value.bind(real) : value;
    },
  });
}

export const sqlite = lazy((b) => b.sqlite);
export const db = lazy((b) => b.db);
