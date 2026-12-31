// Webhook 事件清单。这个文件不依赖服务端代码，客户端表单也能引用。
export const WEBHOOK_EVENTS = {
  "issue.created": "新反馈",
  "issue.updated": "反馈变更（状态 / 优先级 / 分类 / 负责人 / 置顶 / 编辑）",
  "issue.deleted": "反馈被删除",
  "comment.created": "新评论（公开）",
  "comment.internal": "新的内部备注",
} as const;

export type WebhookEvent = keyof typeof WEBHOOK_EVENTS;

export const WEBHOOK_EVENT_KEYS = Object.keys(WEBHOOK_EVENTS) as WebhookEvent[];

// 投递记录里的 event 还可能是测试用的 ping
export type WebhookDeliveryEvent = WebhookEvent | "ping";

export function parseWebhookEvents(json: string): WebhookEvent[] {
  try {
    const arr = JSON.parse(json);
    if (!Array.isArray(arr)) return [];
    return arr.filter((v): v is WebhookEvent => typeof v === "string" && v in WEBHOOK_EVENTS);
  } catch {
    return [];
  }
}
