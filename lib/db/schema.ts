import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

// ---------- 用户与角色 ----------

export const roles = sqliteTable("roles", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  key: text("key").notNull().unique(), // owner / admin / member / guest
  name: text("name").notNull(),
  description: text("description"),
  // JSON 数组：权限点 key 列表
  permissions: text("permissions").notNull().default("[]"),
  isSystem: integer("is_system", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
});

export const users = sqliteTable(
  "users",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    displayName: text("display_name"),
    email: text("email"),
    avatarUploadId: text("avatar_upload_id"),
    // 账号类型：human 真人 / bot AI 账号
    kind: text("kind", { enum: ["human", "bot"] }).notNull().default("human"),
    // AI 账号的头像，存 Lobe 图标 key（如 "OpenAI"）；真人也可以用
    avatarIcon: text("avatar_icon"),
    // AI 账号的描述，比如"团队助手"
    description: text("description"),
    // OAuth2 身份标识（授权服务返回的 sub / id）。没绑过就是 null
    oauthSubject: text("oauth_subject"),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id),
    // 账号状态：active 正常 / suspended 停用
    status: text("status", { enum: ["active", "suspended"] }).notNull().default("active"),
    lastLoginAt: text("last_login_at"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_users_role").on(t.roleId)],
);

// ---------- 反馈 ----------

export const issues = sqliteTable(
  "issues",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id),
    status: text("status", {
      enum: ["open", "in_progress", "waiting", "done", "closed"],
    })
      .notNull()
      .default("open"),
    // 分类：bug / feature / ui / other
    category: text("category", { enum: ["bug", "feature", "ui", "other"] })
      .notNull()
      .default("bug"),
    // 优先级：low / normal / high / urgent
    priority: text("priority", { enum: ["low", "normal", "high", "urgent"] })
      .notNull()
      .default("normal"),
    // 指派给谁处理
    assigneeId: integer("assignee_id").references(() => users.id),
    pinned: integer("pinned", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [
    index("idx_issues_status").on(t.status),
    index("idx_issues_author").on(t.authorId),
    index("idx_issues_pinned").on(t.pinned),
  ],
);

export const comments = sqliteTable(
  "comments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    issueId: integer("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    // 内部备注只有有权限的人能看到
    internal: integer("internal", { mode: "boolean" }).notNull().default(false),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_comments_issue").on(t.issueId)],
);

export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    issueId: integer("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    actorId: integer("actor_id")
      .notNull()
      .references(() => users.id),
    type: text("type", { enum: ["created", "status", "assign", "priority", "category", "pin"] }).notNull(),
    fromValue: text("from_value"),
    toValue: text("to_value"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_events_issue").on(t.issueId)],
);

// ---------- 上传 ----------

export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    filename: text("filename").notNull(),
    mime: text("mime").notNull(),
    size: integer("size").notNull(),
    sha256: text("sha256").notNull(),
    uploaderId: integer("uploader_id")
      .notNull()
      .references(() => users.id),
    issueId: integer("issue_id").references(() => issues.id, { onDelete: "cascade" }),
    // 讨论区附件：挂在哪条评论上
    commentId: integer("comment_id").references(() => comments.id, { onDelete: "cascade" }),
    // 用户上传时的文件名，只用于显示和下载
    originalName: text("original_name"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_uploads_issue").on(t.issueId), index("idx_uploads_hash").on(t.sha256), index("idx_uploads_comment").on(t.commentId)],
);

// ---------- 注册密令 ----------

export const inviteCodes = sqliteTable("invite_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  // 用这个密令注册的人自动获得的角色
  roleId: integer("role_id")
    .notNull()
    .references(() => roles.id),
  note: text("note"),
  createdBy: integer("created_by")
    .notNull()
    .references(() => users.id),
  createdAt: text("created_at").notNull(),
});

// ---------- 站点设置 ----------

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// ---------- i18n ----------

export const translations = sqliteTable(
  "translations",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    locale: text("locale").notNull(),
    ns: text("ns").notNull().default("common"),
    key: text("key").notNull(),
    value: text("value").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (t) => [index("idx_tr_unique").on(t.locale, t.ns, t.key)],
);

// ---------- 审计日志 ----------

// ---------- API Token ----------
// 给 AI 账号（或真人）用的 Bearer Token。只存 sha256，明文只在创建时返回一次。
export const apiTokens = sqliteTable(
  "api_tokens",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    // 明文形如 nxs_xxxxxxxx...，这里存 sha256
    tokenHash: text("token_hash").notNull().unique(),
    // 前 8 位，方便在后台辨认
    prefix: text("prefix").notNull(),
    name: text("name").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // 权限范围，JSON 数组：["issue:read","issue:write","comment:write"]
    scopes: text("scopes").notNull().default('["issue:read","issue:write","comment:write"]'),
    expiresAt: text("expires_at"),
    lastUsedAt: text("last_used_at"),
    createdAt: text("created_at").notNull(),
    revokedAt: text("revoked_at"),
  },
  (t) => [index("idx_tokens_user").on(t.userId), index("idx_tokens_hash").on(t.tokenHash)],
);

// ---------- Webhook 推送 ----------
// 反馈有新动态（新建、字段变更、评论、内部备注）时，POST 到配置的地址。
export const webhooks = sqliteTable("webhooks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  secret: text("secret").notNull(),
  // JSON 数组：订阅的事件名
  events: text("events").notNull().default("[]"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdBy: integer("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

// 每次投递一条记录。失败按退避重试（next_attempt_at 是下次可以发送的时间）。
export const webhookDeliveries = sqliteTable(
  "webhook_deliveries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    webhookId: integer("webhook_id")
      .notNull()
      .references(() => webhooks.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    payload: text("payload").notNull(),
    status: text("status", { enum: ["pending", "success", "failed"] }).notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    responseStatus: integer("response_status"),
    error: text("error"),
    nextAttemptAt: text("next_attempt_at"),
    lastAttemptAt: text("last_attempt_at"),
    deliveredAt: text("delivered_at"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [
    index("idx_webhook_deliveries_webhook").on(t.webhookId, t.createdAt),
    index("idx_webhook_deliveries_due").on(t.status, t.nextAttemptAt),
  ],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    actorId: integer("actor_id").references(() => users.id),
    action: text("action").notNull(),
    target: text("target"),
    meta: text("meta"),
    ip: text("ip"),
    createdAt: text("created_at").notNull(),
  },
  (t) => [index("idx_audit_created").on(t.createdAt)],
);
