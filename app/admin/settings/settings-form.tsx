"use client";

import {
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Globe,
  Home,
  KeyRound,
  Loader2,
  Maximize2,
  MessageSquare,
  Minimize2,
  Palette,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { saveSettingsAction, resetSettingsAction, type SettingsState } from "@/actions/admin";
import type { SettingDef } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { useI18n } from "@/components/i18n-provider";
import { useToast } from "@/components/toast";

type Group = { key: string; label: string; defs: FieldDef[] };
type FieldDef = SettingDef & { current: unknown };

// 设置页自己的展示分组：把 6 个设置组按「基础 / 内容 / 访问与认证」归类，宽屏时更短更好找。
// 只影响这一页的导航与顺序，lib/settings.ts 里的字段定义、key、默认值都不动。
const NAV_SECTIONS: { label: string; keys: string[] }[] = [
  { label: "基础", keys: ["site", "brand"] },
  { label: "内容", keys: ["home", "issue"] },
  { label: "访问与认证", keys: ["auth", "oauth"] },
];
const KNOWN_ORDER = new Set(NAV_SECTIONS.flatMap((s) => s.keys));

const GROUP_META: Record<string, { icon: LucideIcon; hint: string }> = {
  site: { icon: Globe, hint: "站点名称、Logo、默认语言和页脚文字。" },
  brand: { icon: Palette, hint: "主题色和界面圆角。" },
  home: { icon: Home, hint: "首页 Hero 文案、特性区块和统计。" },
  issue: { icon: MessageSquare, hint: "反馈标题、正文长度，以及附件和列表限制。" },
  auth: { icon: KeyRound, hint: "注册开关、密码策略和登录方式。" },
  oauth: { icon: ShieldCheck, hint: "接入外部 OAuth2 身份提供方（授权码 + PKCE）。" },
};

// OAuth2 里不常改的字段收进「用户字段映射（高级）」，默认收起但始终在表单里，照常提交。
const ADVANCED_KEYS = new Set([
  "auth.oauth.idField",
  "auth.oauth.usernameField",
  "auth.oauth.nameField",
  "auth.oauth.emailField",
  "auth.oauth.avatarField",
]);

function buildLayout(groups: Group[]) {
  const byKey = new Map(groups.map((g) => [g.key, g]));
  const ordered: Group[] = [];
  const nav: { label: string; groups: Group[] }[] = [];
  for (const section of NAV_SECTIONS) {
    const list = section.keys.map((key) => byKey.get(key)).filter((g): g is Group => !!g);
    if (!list.length) continue;
    nav.push({ label: section.label, groups: list });
    ordered.push(...list);
  }
  // 以后 lib/settings.ts 新增分组时，也不会从页面上消失
  const rest = groups.filter((g) => !KNOWN_ORDER.has(g.key));
  if (rest.length) {
    nav.push({ label: "其他", groups: rest });
    ordered.push(...rest);
  }
  return { ordered, nav };
}

// 把表单当前值序列化成稳定字符串，用来判断是否真的有未保存修改
function formSnapshot(form: HTMLFormElement): string {
  const data = new FormData(form);
  return JSON.stringify(
    Array.from(data.entries())
      .map(([key, value]) => [key, typeof value === "string" ? value : ""])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  );
}

export function SettingsForm({ groups, canEdit }: { groups: Group[]; canEdit: boolean }) {
  const [state, formAction, pending] = useActionState<SettingsState | undefined, FormData>(saveSettingsAction, undefined);
  const { t } = useI18n();
  const { toast } = useToast();

  const { ordered, nav } = useMemo(() => buildLayout(groups), [groups]);
  const [activeGroup, setActiveGroup] = useState(() => ordered[0]?.key ?? "");
  const [dirty, setDirty] = useState(false);
  // 点「撤销更改」时 +1，让所有字段按服务端当前值重新挂载（含开关、取色器这类受控组件）
  const [revision, setRevision] = useState(0);
  const [dismissedError, setDismissedError] = useState<SettingsState | undefined>(undefined);
  const formRef = useRef<HTMLFormElement>(null);
  const savedSnapshot = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  // 记录「上次加载 / 保存时」的值；DOM 内容才是用户实际看到并会提交的值
  useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    savedSnapshot.current = formSnapshot(form);
    setDirty(false);
  }, [revision, groups]);

  const syncDirty = useCallback(() => {
    const form = formRef.current;
    if (!form || savedSnapshot.current === null) return;
    setDirty(formSnapshot(form) !== savedSnapshot.current);
    // 出错后用户又改了字段：先收起错误提示，等下次保存再判断
    if (stateRef.current?.error) setDismissedError(stateRef.current);
  }, []);

  useEffect(() => {
    if (state?.ok) {
      const form = formRef.current;
      if (form) savedSnapshot.current = formSnapshot(form);
      setDirty(false);
      toast(t("admin.settingsSaved"));
    } else if (state?.error) {
      toast(t("common.error"), "error");
    }
  }, [state, t, toast]);

  // 有未保存修改时，关闭 / 刷新页面前让浏览器确认一下
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // 锚点高亮：按各分组当前在视口里的位置算，比 IntersectionObserver 的窄条带更不容易漏
  useEffect(() => {
    if (!ordered.length) return;
    const ids = ordered.map((g) => `g-${g.key}`);
    let frame = 0;
    const compute = () => {
      frame = 0;
      const sections = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
      if (!sections.length) return;
      const line = 100; // 顶栏 56px + 分组标题留白
      let current = sections[0].id;
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= line) current = section.id;
        else break;
      }
      // 滚到页面底部时，最后几组可能永远到不了顶部，直接高亮最后一组
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        current = sections[sections.length - 1].id;
      }
      setActiveGroup(current.slice(2));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [ordered]);

  const jumpTo = (key: string) => (e: ReactMouseEvent<HTMLAnchorElement>) => {
    // 保留 Ctrl/Cmd/中键在新标签页打开的原生行为
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const section = document.getElementById(`g-${key}`);
    if (!section) return;
    e.preventDefault();
    setActiveGroup(key);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    section.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    section.focus({ preventScroll: true });
    window.history.replaceState(null, "", `#g-${key}`);
  };

  const discardChanges = () => {
    setRevision((r) => r + 1);
    setDirty(false);
  };

  const showError = !!state?.error && dismissedError !== state;

  return (
    <form ref={formRef} action={formAction} onChange={syncDirty} aria-busy={pending} className="mt-6">
      {!canEdit && (
        <div role="status" className="mb-4 rounded-md border bg-muted/40 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          当前账号只有查看权限，不能修改设置。
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[188px_minmax(0,1fr)] lg:gap-8">
        {/* 左侧分组导航：桌面端吸顶；小屏变成可横向滑动的标签条，不撑宽页面 */}
        <nav aria-label="设置分组" className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden" data-settings-nav>
            {ordered.map((g) => {
              const Icon = GROUP_META[g.key]?.icon ?? SlidersHorizontal;
              const active = g.key === activeGroup;
              return (
                <a
                  key={g.key}
                  href={`#g-${g.key}`}
                  onClick={jumpTo(g.key)}
                  aria-current={active ? "location" : undefined}
                  className={cn(
                    "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    active
                      ? "border-border bg-card font-medium text-foreground shadow-sm"
                      : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon className={cn("h-3.5 w-3.5 shrink-0", active ? "text-foreground" : "text-muted-foreground")} aria-hidden="true" />
                  {g.label}
                </a>
              );
            })}
          </div>

          <div className="hidden space-y-5 lg:block">
            {nav.map((section) => (
              <div key={section.label}>
                <p className="px-2.5 pb-1.5 text-[11px] font-medium text-muted-foreground/80">{section.label}</p>
                <ul className="space-y-0.5">
                  {section.groups.map((g) => {
                    const Icon = GROUP_META[g.key]?.icon ?? SlidersHorizontal;
                    const active = g.key === activeGroup;
                    return (
                      <li key={g.key}>
                        <a
                          href={`#g-${g.key}`}
                          onClick={jumpTo(g.key)}
                          aria-current={active ? "location" : undefined}
                          className={cn(
                            "flex h-8 items-center gap-2 rounded-md px-2.5 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "bg-muted font-medium text-foreground"
                              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                          )}
                        >
                          <Icon className={cn("h-4 w-4 shrink-0", active ? "text-foreground" : "text-muted-foreground")} aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate">{g.label}</span>
                          <span className="text-[11px] tabular-nums text-muted-foreground/70">{g.defs.length}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div className="min-w-0 space-y-5">
          {/* 标签页容器：字段按可用宽度自动 1 列 / 2 列，避免宽屏一条行拉太满，也不在侧栏出现时挤成两条 */}
          <div key={revision} className="@container space-y-5">
            {ordered.map((g) => {
              const meta = GROUP_META[g.key];
              const Icon = meta?.icon ?? SlidersHorizontal;
              const advanced = g.key === "oauth" ? g.defs.filter((d) => ADVANCED_KEYS.has(d.key)) : [];
              const primary = advanced.length ? g.defs.filter((d) => !ADVANCED_KEYS.has(d.key)) : g.defs;
              return (
                <section
                  key={g.key}
                  id={`g-${g.key}`}
                  tabIndex={-1}
                  aria-labelledby={`g-${g.key}-title`}
                  className="scroll-mt-24 outline-none"
                >
                  <div className="overflow-hidden rounded-lg border bg-card shadow-sm">
                    <header className="flex items-center gap-3 border-b px-4 py-3.5 sm:px-5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border bg-muted/50 text-muted-foreground" aria-hidden="true">
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 id={`g-${g.key}-title`} className="ui-section-title">
                          {g.label}
                        </h2>
                        {meta?.hint && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{meta.hint}</p>}
                      </div>
                    </header>

                    <div className="grid gap-x-6 gap-y-5 px-4 py-5 @xl:grid-cols-2 sm:px-5">
                      {primary.map((d) => (
                        <Field key={d.key} def={d} disabled={!canEdit} onDirty={syncDirty} />
                      ))}

                      {advanced.length > 0 && (
                        <details className="group rounded-md border bg-muted/20 @xl:col-span-2">
                          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-3 py-2.5 text-[13px] font-medium text-foreground outline-none transition-colors hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                            <ChevronDown
                              className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180"
                              aria-hidden="true"
                            />
                            <span>用户字段映射</span>
                            <span className="ml-auto text-xs font-normal text-muted-foreground">高级 · {advanced.length} 项</span>
                          </summary>
                          <p className="border-t px-3 pb-1 pt-3 text-xs leading-relaxed text-muted-foreground">
                            身份提供方返回的字段名和默认值不同时再改；展开后照常随表单一起保存。
                          </p>
                          <div className="grid gap-x-6 gap-y-5 px-3 pb-4 pt-3 @xl:grid-cols-2">
                            {advanced.map((d) => (
                              <Field key={d.key} def={d} disabled={!canEdit} onDirty={syncDirty} />
                            ))}
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* 贴底保存栏：随时能看到状态与主按钮；始终可点保存（重存一次相同值也允许） */}
          {canEdit && (
            <div className="sticky bottom-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card/95 px-3 py-2.5 shadow-md backdrop-blur supports-[backdrop-filter]:bg-card/85">
              <div
                className="flex w-full min-w-0 items-center gap-2 text-[13px] sm:w-auto sm:flex-1"
                aria-live="polite"
                data-settings-status
              >
                {pending ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
                    <span className="text-muted-foreground">正在保存…</span>
                  </>
                ) : showError ? (
                  <>
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
                    <span className="text-red-600 dark:text-red-400">保存失败，请检查有格式问题的字段</span>
                  </>
                ) : dirty ? (
                  <>
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                    <span className="text-foreground">有未保存的修改</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="text-muted-foreground">{state?.ok ? "已保存，设置已生效" : "所有更改已保存"}</span>
                  </>
                )}
              </div>

              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <Button type="button" variant="outline" size="sm" disabled={!dirty || pending} onClick={discardChanges}>
                  <Undo2 className="h-4 w-4" />
                  撤销更改
                </Button>
                <ResetButton disabled={pending} />
                <Button type="submit" size="sm" disabled={pending}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {t("admin.saveSettings")}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

function Field({ def, disabled, onDirty }: { def: FieldDef; disabled: boolean; onDirty: () => void }) {
  const str = String(def.current ?? def.default);
  const helpId = `${def.key}-help`;
  const hasHelp = !!def.help;

  if (def.type === "boolean") {
    return (
      <div data-setting-key={def.key} className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] font-medium leading-5 text-foreground">{def.label}</p>
          {hasHelp && (
            <p id={helpId} className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {def.help}
            </p>
          )}
        </div>
        <BooleanField def={def} initial={str === "true"} disabled={disabled} onDirty={onDirty} />
      </div>
    );
  }

  const wide = def.type === "textarea" || def.type === "json";
  const describedBy = hasHelp ? helpId : undefined;

  return (
    <div data-setting-key={def.key} className={cn("min-w-0", wide && "@xl:col-span-2")}>
      <label htmlFor={def.key} className="mb-1.5 block text-[13px] font-medium leading-5 text-foreground">
        {def.label}
      </label>

      {def.type === "json" ? (
        <JsonField def={def} initial={str} disabled={disabled} onDirty={onDirty} helpId={describedBy} />
      ) : def.type === "textarea" ? (
        <Textarea
          id={def.key}
          name={def.key}
          defaultValue={str}
          rows={2}
          disabled={disabled}
          placeholder={def.placeholder}
          aria-describedby={describedBy}
          className="min-h-[62px] resize-y"
        />
      ) : def.type === "select" ? (
        <SelectField def={def} disabled={disabled} onDirty={onDirty} />
      ) : def.type === "color" ? (
        <ColorField
          def={def}
          initial={str}
          disabled={disabled}
          onDirty={onDirty}
          help={
            hasHelp ? (
              <p id={helpId} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                {def.help}
              </p>
            ) : null
          }
        />
      ) : (
        <Input
          id={def.key}
          name={def.key}
          type={def.type === "number" ? "number" : "text"}
          defaultValue={str}
          placeholder={def.placeholder}
          min={def.type === "number" ? 0 : undefined}
          disabled={disabled}
          aria-describedby={describedBy}
        />
      )}

      {hasHelp && def.type !== "color" && (
        <p id={helpId} className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {def.help}
        </p>
      )}
    </div>
  );
}

function BooleanField({ def, initial, disabled, onDirty }: { def: FieldDef; initial: boolean; disabled: boolean; onDirty: () => void }) {
  const [on, setOn] = useState(initial);
  // 等 hidden input 的值随渲染更新后再比对，避免拿到上一帧的值
  useEffect(() => {
    onDirty();
  }, [on, onDirty]);
  return (
    <>
      <input type="hidden" name={def.key} value={on ? "true" : "false"} />
      <Switch aria-label={def.label} checked={on} onCheckedChange={setOn} disabled={disabled} className="mt-0.5 shrink-0" />
    </>
  );
}

function SelectField({ def, disabled, onDirty }: { def: FieldDef; disabled: boolean; onDirty: () => void }) {
  const [value, setValue] = useState(String(def.current ?? def.default));
  useEffect(() => {
    onDirty();
  }, [value, onDirty]);
  return (
    <Select
      id={def.key}
      name={def.key}
      value={value}
      onValueChange={setValue}
      disabled={disabled}
      aria-label={def.label}
      options={(def.options ?? []).map((o) => ({ value: o.value, label: o.label }))}
    />
  );
}

// 长 JSON：默认限高 6 行，可展开到 16 行；实时提示格式是否合法
function JsonField({
  def,
  initial,
  disabled,
  onDirty,
  helpId,
}: {
  def: FieldDef;
  initial: string;
  disabled: boolean;
  onDirty: () => void;
  helpId?: string;
}) {
  const [text, setText] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  const valid = useMemo(() => {
    try {
      JSON.parse(text);
      return true;
    } catch {
      return false;
    }
  }, [text]);
  const errorId = `${def.key}-json-error`;

  useEffect(() => {
    onDirty();
  }, [text, onDirty]);

  return (
    <div>
      <Textarea
        id={def.key}
        name={def.key}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={expanded ? 16 : 6}
        disabled={disabled}
        spellCheck={false}
        placeholder={def.placeholder}
        aria-invalid={!valid}
        aria-describedby={!valid ? errorId : helpId}
        className={cn(
          "resize-y font-mono text-xs leading-5",
          expanded ? "max-h-none min-h-[280px]" : "max-h-[190px] min-h-[150px]",
        )}
      />
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span
          id={errorId}
          aria-live="polite"
          className={cn("text-xs leading-relaxed", valid ? "text-muted-foreground" : "text-red-600 dark:text-red-400")}
        >
          {valid ? "格式正确" : "JSON 格式有误，保存前请修正"}
        </span>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          disabled={disabled}
          aria-expanded={expanded}
          aria-controls={def.key}
          className="inline-flex items-center gap-1 rounded px-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
        >
          {expanded ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
          {expanded ? "收起" : "展开编辑"}
        </button>
      </div>
    </div>
  );
}

// 主题色：取色器和 hex 输入框双向绑定。输入非法时不更新取色器，但允许继续打字。
function ColorField({
  def,
  initial,
  disabled,
  help,
  onDirty,
}: {
  def: FieldDef;
  initial: string;
  disabled: boolean;
  help: ReactNode;
  onDirty: () => void;
}) {
  const [text, setText] = useState(initial);
  const [touched, setTouched] = useState(false);
  const normalized = text.trim().replace(/^#?/, "#").toLowerCase();
  const isValid = /^#[0-9a-f]{6}$/.test(normalized);
  const showError = touched && !isValid;

  useEffect(() => {
    onDirty();
  }, [text, onDirty]);

  return (
    <div>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={isValid ? normalized : initial}
          disabled={disabled}
          onChange={(e) => setText(e.target.value)}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-input bg-card p-0.5 disabled:cursor-not-allowed"
          aria-label={`${def.label}（取色器）`}
        />
        <Input
          id={def.key}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setTouched(true)}
          disabled={disabled}
          placeholder="#18181b"
          maxLength={7}
          spellCheck={false}
          className="w-32 font-mono text-xs"
          aria-invalid={showError}
        />
        {/* 提交时用规范化后的合法值；非法就回退到原值 */}
        <input type="hidden" name={def.key} value={isValid ? normalized : initial} />
      </div>
      {showError ? (
        <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">格式：#rrggbb，例如 #1681ff</p>
      ) : (
        help
      )}
    </div>
  );
}

function ResetButton({ disabled }: { disabled?: boolean }) {
  const [pending, startTransition] = useTransition();
  const { t } = useI18n();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending || disabled}
      onClick={() => {
        if (!confirm(t("admin.settingsResetConfirm"))) return;
        startTransition(async () => {
          await resetSettingsAction();
          window.location.reload();
        });
      }}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
      {t("admin.resetToDefault")}
    </Button>
  );
}
