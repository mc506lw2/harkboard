"use client";

import { useMemo, useRef, useState } from "react";
import type { CSSProperties, ElementType, KeyboardEvent } from "react";
import { Bot as BotIcon, Check, MessageCircle, Search, SearchX, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

// 按需导入 BOT_AVATARS 涉及的品牌，避免把 363 个图标全打进来。
// default export 就是官方头像里用的那个字形（多数是单色，Gemini / 豆包 / Kimi / Hugging Face / Google 是彩色）。
import OpenAI from "@lobehub/icons/es/OpenAI";
import Anthropic from "@lobehub/icons/es/Anthropic";
import Gemini from "@lobehub/icons/es/Gemini";
import Grok from "@lobehub/icons/es/Grok";
import DeepSeek from "@lobehub/icons/es/DeepSeek";
import Qwen from "@lobehub/icons/es/Qwen";
import Doubao from "@lobehub/icons/es/Doubao";
import Kimi from "@lobehub/icons/es/Kimi";
import Moonshot from "@lobehub/icons/es/Moonshot";
import Zhipu from "@lobehub/icons/es/Zhipu";
import Mistral from "@lobehub/icons/es/Mistral";
import Gemma from "@lobehub/icons/es/Gemma";
import Ollama from "@lobehub/icons/es/Ollama";
import HuggingFace from "@lobehub/icons/es/HuggingFace";
import Microsoft from "@lobehub/icons/es/Microsoft";
import Google from "@lobehub/icons/es/Google";
import Meta from "@lobehub/icons/es/Meta";
import Cohere from "@lobehub/icons/es/Cohere";
import Perplexity from "@lobehub/icons/es/Perplexity";
import Midjourney from "@lobehub/icons/es/Midjourney";
import Stability from "@lobehub/icons/es/Stability";
import Cursor from "@lobehub/icons/es/Cursor";
import Windsurf from "@lobehub/icons/es/Windsurf";
import Cline from "@lobehub/icons/es/Cline";

import * as openaiStyle from "@lobehub/icons/es/OpenAI/style";
import * as anthropicStyle from "@lobehub/icons/es/Anthropic/style";
import * as geminiStyle from "@lobehub/icons/es/Gemini/style";
import * as grokStyle from "@lobehub/icons/es/Grok/style";
import * as deepseekStyle from "@lobehub/icons/es/DeepSeek/style";
import * as qwenStyle from "@lobehub/icons/es/Qwen/style";
import * as doubaoStyle from "@lobehub/icons/es/Doubao/style";
import * as kimiStyle from "@lobehub/icons/es/Kimi/style";
import * as moonshotStyle from "@lobehub/icons/es/Moonshot/style";
import * as zhipuStyle from "@lobehub/icons/es/Zhipu/style";
import * as mistralStyle from "@lobehub/icons/es/Mistral/style";
import * as gemmaStyle from "@lobehub/icons/es/Gemma/style";
import * as ollamaStyle from "@lobehub/icons/es/Ollama/style";
import * as huggingfaceStyle from "@lobehub/icons/es/HuggingFace/style";
import * as microsoftStyle from "@lobehub/icons/es/Microsoft/style";
import * as googleStyle from "@lobehub/icons/es/Google/style";
import * as metaStyle from "@lobehub/icons/es/Meta/style";
import * as cohereStyle from "@lobehub/icons/es/Cohere/style";
import * as perplexityStyle from "@lobehub/icons/es/Perplexity/style";
import * as midjourneyStyle from "@lobehub/icons/es/Midjourney/style";
import * as stabilityStyle from "@lobehub/icons/es/Stability/style";
import * as cursorStyle from "@lobehub/icons/es/Cursor/style";
import * as windsurfStyle from "@lobehub/icons/es/Windsurf/style";
import * as clineStyle from "@lobehub/icons/es/Cline/style";

type Glyph = ElementType<{ size?: string | number; className?: string; style?: CSSProperties }>;

type IconSpec = {
  label: string;
  glyph: Glyph;
  background: string;
  color: string;
  scale: number;
  // 搜索用的别名 / 中文名（label 与 key 会自动参与搜索）
  keywords: string;
  // 同一个图标在旧数据里可能存了别的 key（例如 Anthropic / ChatGLM）
  aliasOf?: string;
};

function colorGlyph(icon: unknown): Glyph {
  return (icon as { Color: Glyph }).Color;
}

// 和 actions/tokens.ts 里的 BOT_AVATARS 对应；没有独立图标的用别名或通用图标。
// 颜色 / 字形比例取自 @lobehub/icons 官方头像定义，但外框由 LobeAvatar 自己渲染：
// 这样不依赖 @lobehub/ui 的 ThemeProvider（暗色下头像阴影不再忽明忽暗），也方便统一尺寸。
const REGISTRY: Record<string, IconSpec> = {
  OpenAI: {
    label: "OpenAI",
    glyph: OpenAI as unknown as Glyph,
    background: openaiStyle.AVATAR_BACKGROUND,
    color: openaiStyle.AVATAR_COLOR,
    scale: openaiStyle.AVATAR_ICON_MULTIPLE,
    keywords: "gpt chatgpt ai",
  },
  Claude: {
    label: "Claude",
    glyph: Anthropic as unknown as Glyph,
    background: anthropicStyle.AVATAR_BACKGROUND,
    color: anthropicStyle.AVATAR_COLOR,
    scale: anthropicStyle.AVATAR_ICON_MULTIPLE,
    keywords: "anthropic 克劳德",
  },
  // Claude 与 Anthropic 是同一个图标，选择器里只展示 Claude；旧数据里的 Anthropic 仍能渲染
  Anthropic: {
    label: "Anthropic",
    glyph: Anthropic as unknown as Glyph,
    background: anthropicStyle.AVATAR_BACKGROUND,
    color: anthropicStyle.AVATAR_COLOR,
    scale: anthropicStyle.AVATAR_ICON_MULTIPLE,
    keywords: "claude 克劳德",
    aliasOf: "Claude",
  },
  Gemini: {
    label: "Gemini",
    glyph: colorGlyph(Gemini),
    background: geminiStyle.AVATAR_BACKGROUND,
    color: geminiStyle.AVATAR_COLOR,
    scale: geminiStyle.AVATAR_ICON_MULTIPLE,
    keywords: "google 谷歌 双子座",
  },
  Grok: {
    label: "Grok",
    glyph: Grok as unknown as Glyph,
    background: grokStyle.AVATAR_BACKGROUND,
    color: grokStyle.AVATAR_COLOR,
    scale: grokStyle.AVATAR_ICON_MULTIPLE,
    keywords: "xai",
  },
  DeepSeek: {
    label: "DeepSeek",
    glyph: DeepSeek as unknown as Glyph,
    background: deepseekStyle.AVATAR_BACKGROUND,
    color: deepseekStyle.AVATAR_COLOR,
    scale: deepseekStyle.AVATAR_ICON_MULTIPLE,
    keywords: "深度求索",
  },
  Qwen: {
    label: "Qwen",
    glyph: Qwen as unknown as Glyph,
    background: qwenStyle.AVATAR_BACKGROUND,
    color: qwenStyle.AVATAR_COLOR,
    scale: qwenStyle.AVATAR_ICON_MULTIPLE,
    keywords: "通义千问 通义 千问 阿里",
  },
  Doubao: {
    label: "豆包",
    glyph: colorGlyph(Doubao),
    background: doubaoStyle.AVATAR_BACKGROUND,
    color: doubaoStyle.AVATAR_COLOR,
    scale: doubaoStyle.AVATAR_ICON_MULTIPLE,
    keywords: "doubao 字节",
  },
  Kimi: {
    label: "Kimi",
    glyph: colorGlyph(Kimi),
    background: kimiStyle.AVATAR_BACKGROUND,
    color: kimiStyle.AVATAR_COLOR,
    scale: kimiStyle.AVATAR_ICON_MULTIPLE,
    keywords: "moonshot 月之暗面",
  },
  Moonshot: {
    label: "Moonshot",
    glyph: Moonshot as unknown as Glyph,
    background: moonshotStyle.AVATAR_BACKGROUND,
    color: moonshotStyle.AVATAR_COLOR,
    scale: moonshotStyle.AVATAR_ICON_MULTIPLE,
    keywords: "月之暗面 kimi",
  },
  GLM: {
    label: "GLM",
    glyph: Zhipu as unknown as Glyph,
    background: zhipuStyle.AVATAR_BACKGROUND,
    color: zhipuStyle.AVATAR_COLOR,
    scale: zhipuStyle.AVATAR_ICON_MULTIPLE,
    keywords: "智谱 zhipu chatglm 清言",
  },
  // GLM 与 ChatGLM 是同一个图标，选择器里只展示 GLM；旧数据里的 ChatGLM 仍能渲染
  ChatGLM: {
    label: "ChatGLM",
    glyph: Zhipu as unknown as Glyph,
    background: zhipuStyle.AVATAR_BACKGROUND,
    color: zhipuStyle.AVATAR_COLOR,
    scale: zhipuStyle.AVATAR_ICON_MULTIPLE,
    keywords: "glm 智谱 清言",
    aliasOf: "GLM",
  },
  Mistral: {
    label: "Mistral",
    glyph: Mistral as unknown as Glyph,
    background: mistralStyle.AVATAR_BACKGROUND,
    color: mistralStyle.AVATAR_COLOR,
    scale: mistralStyle.AVATAR_ICON_MULTIPLE,
    keywords: "mam 法国",
  },
  Gemma: {
    label: "Gemma",
    glyph: Gemma as unknown as Glyph,
    background: gemmaStyle.AVATAR_BACKGROUND,
    color: gemmaStyle.AVATAR_COLOR,
    scale: gemmaStyle.AVATAR_ICON_MULTIPLE,
    keywords: "google 谷歌",
  },
  Ollama: {
    label: "Ollama",
    glyph: Ollama as unknown as Glyph,
    background: ollamaStyle.AVATAR_BACKGROUND,
    color: ollamaStyle.AVATAR_COLOR,
    scale: ollamaStyle.AVATAR_ICON_MULTIPLE,
    keywords: "本地 模型 llama",
  },
  HuggingFace: {
    label: "HuggingFace",
    glyph: colorGlyph(HuggingFace),
    background: huggingfaceStyle.AVATAR_BACKGROUND,
    color: huggingfaceStyle.AVATAR_COLOR,
    scale: huggingfaceStyle.AVATAR_ICON_MULTIPLE,
    keywords: "huggingface hf 抱抱脸",
  },
  Microsoft: {
    label: "Microsoft",
    glyph: Microsoft as unknown as Glyph,
    background: microsoftStyle.AVATAR_BACKGROUND,
    color: microsoftStyle.AVATAR_COLOR,
    scale: microsoftStyle.AVATAR_ICON_MULTIPLE,
    keywords: "微软 azure",
  },
  Google: {
    label: "Google",
    glyph: colorGlyph(Google),
    background: googleStyle.AVATAR_BACKGROUND,
    color: googleStyle.AVATAR_COLOR,
    scale: googleStyle.AVATAR_ICON_MULTIPLE,
    keywords: "谷歌 gemini",
  },
  Meta: {
    label: "Meta",
    glyph: Meta as unknown as Glyph,
    background: metaStyle.AVATAR_BACKGROUND,
    color: metaStyle.AVATAR_COLOR,
    scale: metaStyle.AVATAR_ICON_MULTIPLE,
    keywords: "llama 脸书",
  },
  Cohere: {
    label: "Cohere",
    glyph: Cohere as unknown as Glyph,
    background: cohereStyle.AVATAR_BACKGROUND,
    color: cohereStyle.AVATAR_COLOR,
    scale: cohereStyle.AVATAR_ICON_MULTIPLE,
    keywords: "command",
  },
  Perplexity: {
    label: "Perplexity",
    glyph: Perplexity as unknown as Glyph,
    background: perplexityStyle.AVATAR_BACKGROUND,
    color: perplexityStyle.AVATAR_COLOR,
    scale: perplexityStyle.AVATAR_ICON_MULTIPLE,
    keywords: "pplx 搜索",
  },
  Midjourney: {
    label: "Midjourney",
    glyph: Midjourney as unknown as Glyph,
    background: midjourneyStyle.AVATAR_BACKGROUND,
    color: midjourneyStyle.AVATAR_COLOR,
    scale: midjourneyStyle.AVATAR_ICON_MULTIPLE,
    keywords: "mj 绘画",
  },
  StabilityAI: {
    label: "Stability AI",
    glyph: Stability as unknown as Glyph,
    background: stabilityStyle.AVATAR_BACKGROUND,
    color: stabilityStyle.AVATAR_COLOR,
    scale: stabilityStyle.AVATAR_ICON_MULTIPLE,
    keywords: "stability stable diffusion sd 绘画",
  },
  Cursor: {
    label: "Cursor",
    glyph: Cursor as unknown as Glyph,
    background: cursorStyle.AVATAR_BACKGROUND,
    color: cursorStyle.AVATAR_COLOR,
    scale: cursorStyle.AVATAR_ICON_MULTIPLE,
    keywords: "编辑器 ide",
  },
  Windsurf: {
    label: "Windsurf",
    glyph: Windsurf as unknown as Glyph,
    background: windsurfStyle.AVATAR_BACKGROUND,
    color: windsurfStyle.AVATAR_COLOR,
    scale: windsurfStyle.AVATAR_ICON_MULTIPLE,
    keywords: "codeium ide",
  },
  Cline: {
    label: "Cline",
    glyph: Cline as unknown as Glyph,
    background: clineStyle.AVATAR_BACKGROUND,
    color: clineStyle.AVATAR_COLOR,
    scale: clineStyle.AVATAR_ICON_MULTIPLE,
    keywords: "claude dev ide",
  },
  // 通用头像：不再复用 OpenAI 的 logo，三个 key 各自有可分辨的图标
  Agent: {
    label: "通用助手",
    glyph: Sparkles as unknown as Glyph,
    background: "linear-gradient(135deg, #52525b, #18181b)",
    color: "#ffffff",
    scale: 0.55,
    keywords: "agent assistant 助手 ai",
  },
  Robot: {
    label: "机器人",
    glyph: BotIcon as unknown as Glyph,
    background: "#e4e4e7",
    color: "#18181b",
    scale: 0.58,
    keywords: "robot 机器",
  },
  Bot: {
    label: "聊天机器人",
    glyph: MessageCircle as unknown as Glyph,
    background: "#0f766e",
    color: "#ffffff",
    scale: 0.58,
    keywords: "bot chat 聊天 对话",
  },
};

// 判断 className 里是否已经显式给了宽 / 高（如 h-8 w-8、size-6），有的话就不再写 inline 尺寸，
// 否则列表里 `className="h-5 w-5"` 的小头像会被 size 默认值撑大，和文字、首字母头像对不齐。
const HAS_WIDTH = /(?:^|\s)(?:[\w-]+:)*(?:w|size)-/;
const HAS_HEIGHT = /(?:^|\s)(?:[\w-]+:)*(?:h|size)-/;

export function LobeAvatar({ icon, size = 28, className }: { icon: string | null; size?: number; className?: string }) {
  const spec = icon ? REGISTRY[icon] : undefined;
  const hasWidth = !!className && HAS_WIDTH.test(className);
  const hasHeight = !!className && HAS_HEIGHT.test(className);

  if (!spec) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full bg-muted align-middle font-mono text-[10px] leading-none text-muted-foreground",
          className,
        )}
        style={{
          ...(hasWidth ? null : { width: size }),
          ...(hasHeight ? null : { height: size }),
        }}
      >
        AI
      </span>
    );
  }

  const Glyph = spec.glyph;
  return (
    <span
      role="img"
      aria-label={spec.label}
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle", className)}
      style={{
        background: spec.background,
        color: spec.color,
        ...(hasWidth ? null : { width: size }),
        ...(hasHeight ? null : { height: size }),
        // 细内描边：白色底的图标（Ollama / Midjourney / Windsurf 等）在浅色卡片上也看得出边界
        boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--foreground) 10%, transparent)",
      }}
    >
      <Glyph size="100%" style={{ transform: `scale(${spec.scale})` }} />
    </span>
  );
}

// ---------- 选择器 ----------

type PickerItem = { key: string; label: string; search: string };

function canonicalIconKey(key: string): string {
  return REGISTRY[key]?.aliasOf ?? key;
}

function buildPickerItems(options: readonly string[]): PickerItem[] {
  const items: PickerItem[] = [];
  const seen = new Set<string>();
  for (const raw of options) {
    const rawSpec = REGISTRY[raw];
    // 别名和主图标长得一样：主图标也在选项里时只保留主图标，避免看到两个一模一样的图标
    if (rawSpec?.aliasOf && options.includes(rawSpec.aliasOf)) continue;
    const key = rawSpec?.aliasOf ?? raw;
    if (seen.has(key)) continue;
    seen.add(key);
    const spec = REGISTRY[key];
    items.push({
      key,
      label: spec?.label ?? key,
      search: `${key} ${spec?.label ?? ""} ${spec?.keywords ?? ""}`.toLowerCase(),
    });
  }
  return items;
}

export function AvatarPicker({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: readonly string[] }) {
  const [query, setQuery] = useState("");
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => buildPickerItems(options), [options]);
  const tokens = useMemo(() => query.trim().toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const filtered = useMemo(
    () => (tokens.length ? items.filter((item) => tokens.every((t) => item.search.includes(t))) : items),
    [items, tokens],
  );

  const selectedKey = value ? canonicalIconKey(value) : "";
  const selectedSpec = value ? REGISTRY[value] : undefined;
  const selectedLabel = selectedSpec?.label ?? items.find((item) => item.key === selectedKey)?.label ?? value;
  const selectedVisible = filtered.some((item) => item.key === selectedKey);
  // 网格只保留一个 Tab 停靠点：优先当前选中项，其次第一个可见项
  const rovingKey =
    focusKey && filtered.some((item) => item.key === focusKey)
      ? focusKey
      : selectedVisible
        ? selectedKey
        : (filtered[0]?.key ?? null);

  const clearSearch = () => {
    setQuery("");
    searchRef.current?.focus();
  };

  const onSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 搜索框在表单里，回车绝不能误触发「创建 AI 账号」
    if (e.key !== "Enter") return;
    e.preventDefault();
    if (filtered.length === 1) onChange(filtered[0].key);
  };

  const onGridKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const grid = gridRef.current;
    if (!grid) return;
    const buttons = Array.from(grid.querySelectorAll<HTMLButtonElement>("button[data-icon-key]"));
    const currentIndex = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (currentIndex < 0) return;
    e.preventDefault();
    const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length || 1;
    let next = currentIndex;
    if (e.key === "ArrowRight") next = Math.min(buttons.length - 1, currentIndex + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, currentIndex - 1);
    else if (e.key === "ArrowDown") next = Math.min(buttons.length - 1, currentIndex + columns);
    else if (e.key === "ArrowUp") next = Math.max(0, currentIndex - columns);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = buttons.length - 1;
    buttons[next]?.focus();
  };

  return (
    <div className="rounded-lg border bg-muted/20" data-icon-picker>
      <div className="flex flex-col gap-2 border-b px-2.5 py-2.5 sm:flex-row sm:items-center sm:gap-3 sm:px-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            ref={searchRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="搜索图标名称"
            aria-label="搜索头像图标"
            autoComplete="off"
            spellCheck={false}
            className="h-8 pr-8 pl-8 text-xs"
            data-icon-search
          />
          {query && (
            <button
              type="button"
              onClick={clearSearch}
              aria-label="清除搜索"
              className="absolute right-1.5 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        {value && (
          <div className="flex min-w-0 shrink-0 items-center gap-2" aria-live="polite" data-icon-selected-label>
            <LobeAvatar icon={value} size={24} />
            <span className="flex min-w-0 items-baseline gap-1 truncate text-xs">
              <span className="shrink-0 text-muted-foreground">已选</span>
              <span className="truncate font-medium text-foreground">{selectedLabel}</span>
            </span>
          </div>
        )}
      </div>

      {filtered.length > 0 ? (
        <div
          ref={gridRef}
          role="group"
          aria-label="头像图标"
          onKeyDown={onGridKeyDown}
          className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-1.5 p-2.5"
        >
          {filtered.map((item) => {
            const active = item.key === canonicalIconKey(value);
            return (
              <button
                key={item.key}
                type="button"
                data-icon-key={item.key}
                data-selected={active ? "true" : undefined}
                aria-pressed={active}
                aria-label={`${item.label}（${item.key}）${active ? "，已选择" : ""}`}
                title={item.label}
                tabIndex={item.key === rovingKey ? 0 : -1}
                onClick={() => onChange(item.key)}
                onFocus={() => setFocusKey(item.key)}
                className={cn(
                  "group relative flex min-w-0 flex-col items-center gap-1 rounded-lg border px-0 pb-1.5 pt-2 outline-none transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  active
                    ? "border-primary/50 bg-card shadow-sm"
                    : "border-transparent hover:border-border hover:bg-card/80",
                )}
              >
                <LobeAvatar icon={item.key} size={30} />
                <span
                  className={cn(
                    "block max-w-full truncate text-[10px] leading-4 tracking-[-0.01em]",
                    active ? "font-medium text-foreground" : "text-muted-foreground group-hover:text-foreground",
                  )}
                >
                  {item.label}
                </span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-primary text-primary-foreground"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-8 text-center" role="status">
          <p className="text-[13px] font-medium text-foreground">暂无可选头像</p>
          <p className="text-xs leading-relaxed text-muted-foreground">图标列表是空的，请检查账号头像配置。</p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-7 text-center" role="status" data-icon-empty>
          <SearchX className="h-5 w-5 text-muted-foreground/70" aria-hidden="true" />
          <p className="max-w-full break-words text-[13px] font-medium text-foreground">没有找到「{query.trim()}」</p>
          <p className="text-xs leading-relaxed text-muted-foreground">换个名称试试，比如 OpenAI、Claude 或豆包。</p>
          <Button type="button" variant="outline" size="sm" onClick={clearSearch} className="mt-1">
            清除搜索
          </Button>
        </div>
      )}
    </div>
  );
}
