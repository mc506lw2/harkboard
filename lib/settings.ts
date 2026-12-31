import { eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";

// ---------- 设置定义 ----------

export type SettingDef<T = string> = {
  key: string;
  label: string;
  group: "site" | "home" | "auth" | "oauth" | "issue" | "brand";
  type: "text" | "textarea" | "boolean" | "number" | "select" | "color" | "json";
  default: T;
  options?: { value: string; label: string }[];
  help?: string;
  placeholder?: string;
};

export const SETTING_DEFS: SettingDef<any>[] = [
  // 站点
  { key: "site.name", label: "站点名称", group: "site", type: "text", default: "Harkboard" },
  { key: "site.tagline", label: "一句话简介", group: "site", type: "text", default: "提交问题，跟进进度，一起把产品做好", help: "显示在首页和浏览器标签" },
  { key: "site.logo", label: "Logo（图片 ID 或 URL）", group: "site", type: "text", default: "/logo.svg", placeholder: "留空则显示默认图标" },
  { key: "site.locale", label: "默认语言", group: "site", type: "select", default: "zh", options: [{ value: "zh", label: "简体中文" }, { value: "en", label: "English" }] },
  { key: "site.footer", label: "页脚文字", group: "site", type: "textarea", default: "© Harkboard", help: "支持纯文本" },
  { key: "site.public", label: "未登录可浏览", group: "site", type: "boolean", default: "false", help: "打开后，访客不用登录就能看反馈列表和详情" },
  { key: "brand.color", label: "主题色", group: "brand", type: "color", default: "#1c1c1a" },
  { key: "brand.radius", label: "圆角", group: "brand", type: "select", default: "md", options: [{ value: "sm", label: "小" }, { value: "md", label: "中" }, { value: "lg", label: "大" }] },

  // 首页
  { key: "home.hero.title", label: "Hero 标题", group: "home", type: "text", default: "把你发现的问题，变成我们下一步的改进" },
  { key: "home.hero.subtitle", label: "Hero 副标题", group: "home", type: "textarea", default: "提交 Bug、提新想法，或者补充信息——每一条反馈，我们都会认真看。" },
  { key: "home.hero.cta", label: "主按钮文字", group: "home", type: "text", default: "提交反馈" },
  { key: "home.hero.secondary", label: "次按钮文字", group: "home", type: "text", default: "查看已有反馈" },
  { key: "home.features", label: "特性区块（JSON）", group: "home", type: "json", default: JSON.stringify([
    { icon: "zap", title: "快速提交", desc: "一句话标题，下面写说明，支持贴链接和截图。" },
    { icon: "eye", title: "进度透明", desc: "每个反馈都有状态：未处理、处理中、等待反馈、完成、关闭。" },
    { icon: "shield", title: "权限可控", desc: "角色和权限由你定义，谁能看、谁能改，一目了然。" },
  ]), help: "数组，每项 { icon, title, desc }。icon 可选：zap / eye / shield / globe / sparkles / chat" },
  { key: "home.showStats", label: "显示统计", group: "home", type: "boolean", default: "true", help: "显示反馈总数、已完成数、参与人数" },

  // 注册与登录
  { key: "auth.register", label: "开放注册", group: "auth", type: "boolean", default: "true", help: "关闭后注册页隐藏，只能由管理员建账号" },
  { key: "auth.register.mode", label: "注册方式", group: "auth", type: "select", default: "invite", options: [{ value: "open", label: "自由注册" }, { value: "invite", label: "需要密令" }] },
  { key: "auth.password.min", label: "密码最少位数", group: "auth", type: "number", default: "6" },
  { key: "auth.login.maxFail", label: "连续失败锁定次数", group: "auth", type: "number", default: "8" },
  { key: "auth.login.lockMinutes", label: "锁定时长（分钟）", group: "auth", type: "number", default: "10" },
  { key: "auth.notice", label: "登录页提示文字", group: "auth", type: "text", default: "仅限受邀成员使用" },
  { key: "auth.mode", label: "登录方式", group: "auth", type: "select", default: "password",
    options: [{ value: "password", label: "仅账号密码" }, { value: "both", label: "账号密码 + OAuth2" }, { value: "oauth2", label: "仅 OAuth2" }],
    help: "立即生效。「仅 OAuth2」时登录页只显示 OAuth2 按钮，密码登录接口也会被拒绝" },

  // OAuth2 登录（授权码 + PKCE）
  { key: "auth.oauth.label", label: "按钮文字", group: "oauth", type: "text", default: "使用 OAuth2 账号登录" },
  { key: "auth.oauth.authorizeUrl", label: "授权地址", group: "oauth", type: "text", default: "", placeholder: "https://id.example.com/oauth2/authorize" },
  { key: "auth.oauth.tokenUrl", label: "Token 地址", group: "oauth", type: "text", default: "", placeholder: "https://id.example.com/oauth2/token" },
  { key: "auth.oauth.userinfoUrl", label: "UserInfo 地址", group: "oauth", type: "text", default: "", placeholder: "https://id.example.com/oauth2/userinfo" },
  { key: "auth.oauth.clientId", label: "Client ID", group: "oauth", type: "text", default: "" },
  { key: "auth.oauth.clientSecret", label: "Client Secret", group: "oauth", type: "text", default: "" },
  { key: "auth.oauth.scope", label: "Scope", group: "oauth", type: "text", default: "profile:read", help: "空格分隔，例如 profile:read email:read" },
  { key: "auth.oauth.redirectUri", label: "回调地址", group: "oauth", type: "text", default: "", placeholder: "留空自动用当前域名", help: "必须和 OAuth2 应用里登记的完全一致。留空自动生成 {当前域名}/api/auth/oauth/callback" },
  { key: "auth.oauth.idField", label: "身份 ID 字段", group: "oauth", type: "text", default: "sub", help: "UserInfo 里唯一标识用户的字段，支持 a.b 嵌套" },
  { key: "auth.oauth.usernameField", label: "用户名字段", group: "oauth", type: "text", default: "preferred_username" },
  { key: "auth.oauth.nameField", label: "显示名字段", group: "oauth", type: "text", default: "name" },
  { key: "auth.oauth.emailField", label: "邮箱字段", group: "oauth", type: "text", default: "email" },
  { key: "auth.oauth.avatarField", label: "头像字段", group: "oauth", type: "text", default: "picture" },
  { key: "auth.oauth.linkByUsername", label: "按用户名绑定已有账号", group: "oauth", type: "boolean", default: "true", help: "OAuth2 用户没有绑定时，若返回的用户名和本站已有账号一致，就自动绑上（该账号必须还没绑过）" },
  { key: "auth.oauth.autoCreate", label: "自动创建新账号", group: "oauth", type: "boolean", default: "true", help: "OAuth2 登录时本地没有对应账号就自动建一个普通成员账号" },

  // 反馈
  { key: "issue.titleMax", label: "标题最长", group: "issue", type: "number", default: "120" },
  { key: "issue.bodyMax", label: "说明最长", group: "issue", type: "number", default: "5000" },
  // key 沿用旧的 maxImages / imageMaxMB，线上的设置值不用迁
  { key: "issue.maxImages", label: "每条最多附件（反馈和每条评论各算一次）", group: "issue", type: "number", default: "6" },
  { key: "issue.imageMaxMB", label: "单张图片上限（MB）", group: "issue", type: "number", default: "20", help: "JPG / PNG / WebP / GIF / BMP / AVIF" },
  { key: "issue.fileMaxMB", label: "单个视频或文件上限（MB）", group: "issue", type: "number", default: "100", help: "MP4 / WebM / MOV、音频、PDF、ZIP / JAR、TXT / LOG 等文本" },
  { key: "issue.listRows", label: "列表最多显示条数", group: "issue", type: "number", default: "300" },
];

export const SETTING_GROUPS: Record<SettingDef["group"], string> = {
  site: "站点",
  home: "首页",
  auth: "注册与登录",
  oauth: "OAuth2 登录",
  issue: "反馈",
  brand: "外观",
};

// ---------- 类型化读取 ----------

export type SiteSettings = {
  siteName: string;
  tagline: string;
  logo: string;
  footer: string;
  locale: "zh" | "en";
  isPublic: boolean;
  brandColor: string;
  radius: "sm" | "md" | "lg";
  heroTitle: string;
  heroSubtitle: string;
  heroCta: string;
  heroSecondary: string;
  features: { icon: string; title: string; desc: string }[];
  showStats: boolean;
  registerOpen: boolean;
  registerMode: "open" | "invite";
  passwordMin: number;
  loginMaxFail: number;
  loginLockMinutes: number;
  loginNotice: string;
  loginMode: "password" | "both" | "oauth2";
  oauthLabel: string;
  oauthAuthorizeUrl: string;
  oauthTokenUrl: string;
  oauthUserinfoUrl: string;
  oauthClientId: string;
  oauthClientSecret: string;
  oauthScope: string;
  oauthRedirectUri: string;
  oauthIdField: string;
  oauthUsernameField: string;
  oauthNameField: string;
  oauthEmailField: string;
  oauthAvatarField: string;
  oauthAutoCreate: boolean;
  oauthLinkByUsername: boolean;
  titleMax: number;
  bodyMax: number;
  maxImages: number;
  imageMaxMB: number;
  fileMaxMB: number;
  listRows: number;
};

const DEFAULTS = Object.fromEntries(SETTING_DEFS.map((d) => [d.key, String(d.default)])) as Record<string, string>;

export function invalidateSettingsCache(): void {
  // 不做跨请求缓存，这里留空保持调用方不变
}

export function getRawSettings(): Record<string, string> {
  const rows = db.select().from(settings).all();
  const values = { ...DEFAULTS };
  for (const r of rows) values[r.key] = r.value;
  return values;
}

export function getSettings(): SiteSettings {
  const v = getRawSettings();
  const num = (k: string, fallback: number) => {
    const n = Number.parseInt(v[k], 10);
    return Number.isFinite(n) ? n : fallback;
  };
  const bool = (k: string) => v[k] === "true";

  let features: SiteSettings["features"] = [];
  try {
    const parsed = JSON.parse(v["home.features"]);
    if (Array.isArray(parsed)) {
      features = parsed
        .filter((f) => f && typeof f.title === "string")
        .map((f) => ({ icon: String(f.icon || "sparkles"), title: String(f.title), desc: String(f.desc || "") }));
    }
  } catch {
    features = [];
  }

  return {
    siteName: v["site.name"],
    tagline: v["site.tagline"],
    logo: v["site.logo"],
    footer: v["site.footer"],
    locale: v["site.locale"] === "en" ? "en" : "zh",
    isPublic: bool("site.public"),
    brandColor: v["brand.color"],
    radius: (["sm", "md", "lg"].includes(v["brand.radius"]) ? v["brand.radius"] : "md") as SiteSettings["radius"],
    heroTitle: v["home.hero.title"],
    heroSubtitle: v["home.hero.subtitle"],
    heroCta: v["home.hero.cta"],
    heroSecondary: v["home.hero.secondary"],
    features,
    showStats: bool("home.showStats"),
    registerOpen: bool("auth.register"),
    registerMode: v["auth.register.mode"] === "open" ? "open" : "invite",
    passwordMin: num("auth.password.min", 6),
    loginMaxFail: num("auth.login.maxFail", 8),
    loginLockMinutes: num("auth.login.lockMinutes", 10),
    loginNotice: v["auth.notice"],
    loginMode: v["auth.mode"] === "both" || v["auth.mode"] === "oauth2" ? v["auth.mode"] : "password",
    oauthLabel: v["auth.oauth.label"] || "OAuth2 登录",
    oauthAuthorizeUrl: v["auth.oauth.authorizeUrl"],
    oauthTokenUrl: v["auth.oauth.tokenUrl"],
    oauthUserinfoUrl: v["auth.oauth.userinfoUrl"],
    oauthClientId: v["auth.oauth.clientId"],
    oauthClientSecret: v["auth.oauth.clientSecret"],
    oauthScope: v["auth.oauth.scope"],
    oauthRedirectUri: v["auth.oauth.redirectUri"],
    oauthIdField: v["auth.oauth.idField"] || "sub",
    oauthUsernameField: v["auth.oauth.usernameField"] || "preferred_username",
    oauthNameField: v["auth.oauth.nameField"] || "name",
    oauthEmailField: v["auth.oauth.emailField"] || "email",
    oauthAvatarField: v["auth.oauth.avatarField"] || "picture",
    oauthAutoCreate: bool("auth.oauth.autoCreate"),
    oauthLinkByUsername: bool("auth.oauth.linkByUsername"),
    titleMax: num("issue.titleMax", 120),
    bodyMax: num("issue.bodyMax", 5000),
    maxImages: num("issue.maxImages", 6),
    imageMaxMB: num("issue.imageMaxMB", 20),
    fileMaxMB: num("issue.fileMaxMB", 100),
    listRows: num("issue.listRows", 300),
  };
}

export function updateSettings(patch: Record<string, string>): void {
  const now = new Date().toISOString();
  for (const [key, value] of Object.entries(patch)) {
    db.insert(settings)
      .values({ key, value, updatedAt: now })
      .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } })
      .run();
  }
  invalidateSettingsCache();
}

// 站点 Logo 的地址：支持 http(s) 链接、站内路径，或者直接填上传文件的 ID
export function logoUrl(logo: string): string | null {
  const v = logo.trim();
  if (!v) return null;
  if (/^https?:\/\//i.test(v) || v.startsWith("/")) return v;
  return `/api/uploads/${encodeURIComponent(v)}`;
}

export function resetSettings(keys?: string[]): void {
  if (keys?.length) db.delete(settings).where(inArray(settings.key, keys)).run();
  else db.delete(settings).run();
  invalidateSettingsCache();
}
