// Token scope 定义。纯常量，客户端组件也可以 import。
export const TOKEN_SCOPES = {
  "issue:read": "读取反馈（列表、详情、评论）",
  "issue:write": "创建反馈",
  "comment:write": "发表评论",
  "user:read": "读取用户列表（用于 @ 或指派时查人）",
} as const;

export type TokenScope = keyof typeof TOKEN_SCOPES;
export const TOKEN_SCOPE_KEYS = Object.keys(TOKEN_SCOPES) as TokenScope[];
export const DEFAULT_TOKEN_SCOPES: TokenScope[] = ["issue:read", "issue:write", "comment:write"];

// AI 账号可选的头像（Lobe 图标库的 key）
export const BOT_AVATARS = [
  "OpenAI",
  "Claude",
  "Gemini",
  "Grok",
  "DeepSeek",
  "Qwen",
  "Doubao",
  "Kimi",
  "Moonshot",
  "GLM",
  "ChatGLM",
  "Mistral",
  "Gemma",
  "Ollama",
  "HuggingFace",
  "Anthropic",
  "Microsoft",
  "Google",
  "Meta",
  "Cohere",
  "Perplexity",
  "Midjourney",
  "StabilityAI",
  "Cursor",
  "Windsurf",
  "Cline",
  "Agent",
  "Robot",
  "Bot",
] as const;
