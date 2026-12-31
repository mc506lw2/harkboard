"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createTimeline, stagger } from "animejs";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Image as ImageIcon,
  LoaderCircle,
  MessageCircle,
  Paperclip,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { HERO_DEMO_COPY } from "./demo-copy";
import type { Locale } from "@/lib/i18n-dict";

type TimelineInstance = ReturnType<typeof createTimeline>;

// 故事板时间（毫秒）。时间的后半段跟着「打字长度」自动顺延。
const T = {
  listEnter: 0,
  cursorIn: 520,
  cursorToRow: 600,
  rowClick: 1500,
  listOut: 2220,
  detailIn: 2340,
  cursorDetailIn: 2660,
  cursorToComposer: 2880,
  typeStart: 3480,
  typeDelay: 52,
  sendMoveGap: 80,
  clickGap: 520,
  commentGap: 760,
  aiGap: 1320,
  aiResultGap: 1080,
  aiChipsGap: 520,
  aiOutGap: 1480,
  toastGap: 520,
  holdAfterToast: 2700,
  fadeOut: 420,
  loopGap: 480,
};

const STEP_KEYS = ["list", "detail", "ai", "done"] as const;

export function HeroDemo({ locale }: { locale: Locale }) {
  const copy = HERO_DEMO_COPY[locale];
  const m = copy.detail;
  const list = copy.list;
  const ai = copy.ai;

  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const windowRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const listSceneRef = useRef<HTMLDivElement>(null);
  const detailSceneRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const rowHlRef = useRef<HTMLSpanElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const rippleRef = useRef<HTMLSpanElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const sendRef = useRef<HTMLSpanElement>(null);
  const placeholderRef = useRef<HTMLSpanElement>(null);
  const typedLiveRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const newCommentRef = useRef<HTMLDivElement>(null);
  const progressStatusRef = useRef<HTMLSpanElement>(null);
  const doneStatusRef = useRef<HTMLSpanElement>(null);
  const aiPanelRef = useRef<HTMLDivElement>(null);
  const aiEventRef = useRef<HTMLDivElement>(null);
  const aiLoadingRef = useRef<HTMLDivElement>(null);
  const aiResultRef = useRef<HTMLDivElement>(null);
  const aiChipRefs = useRef<Array<HTMLElement | null>>([]);
  const aiFootRef = useRef<HTMLDivElement>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  const tlRef = useRef<TimelineInstance | null>(null);
  const inViewRef = useRef(false);
  const userPausedRef = useRef(false);
  const playingRef = useRef(false);

  const setPlayingBoth = useCallback((v: boolean) => {
    playingRef.current = v;
    setPlaying(v);
  }, []);

  const syncPlayback = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (inViewRef.current && !userPausedRef.current) {
      tl.play();
      setPlayingBoth(true);
    } else {
      tl.pause();
      setPlayingBoth(false);
    }
  }, [setPlayingBoth]);

  const togglePlay = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    if (playingRef.current) {
      userPausedRef.current = true;
      tl.pause();
      setPlayingBoth(false);
    } else {
      userPausedRef.current = false;
      if (inViewRef.current) syncPlayback();
    }
  }, [setPlayingBoth, syncPlayback]);

  const replay = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    userPausedRef.current = false;
    tl.restart();
    if (!inViewRef.current) {
      tl.pause();
      setPlayingBoth(false);
    } else {
      setPlayingBoth(true);
    }
  }, [setPlayingBoth]);

  useEffect(() => {
    const win = windowRef.current;
    const stage = stageRef.current;
    const listScene = listSceneRef.current;
    const detailScene = detailSceneRef.current;
    const row = rowRef.current;
    const rowHl = rowHlRef.current;
    const cursor = cursorRef.current;
    const ripple = rippleRef.current;
    const composer = composerRef.current;
    const send = sendRef.current;
    const placeholder = placeholderRef.current;
    const typedLive = typedLiveRef.current;
    const newComment = newCommentRef.current;
    const progressStatus = progressStatusRef.current;
    const doneStatus = doneStatusRef.current;
    const aiPanel = aiPanelRef.current;
    const aiEvent = aiEventRef.current;
    const aiLoading = aiLoadingRef.current;
    const aiResult = aiResultRef.current;
    const aiFoot = aiFootRef.current;
    const toast = toastRef.current;
    const progress = progressRef.current;

    if (
      !win ||
      !stage ||
      !listScene ||
      !detailScene ||
      !row ||
      !rowHl ||
      !cursor ||
      !ripple ||
      !composer ||
      !send ||
      !placeholder ||
      !typedLive ||
      !newComment ||
      !progressStatus ||
      !doneStatus ||
      !aiPanel ||
      !aiEvent ||
      !aiLoading ||
      !aiResult ||
      !aiFoot ||
      !toast ||
      !progress
    ) {
      return;
    }

    const chars = charRefs.current.filter((el): el is HTMLSpanElement => !!el);
    const chips = aiChipRefs.current.filter((el): el is HTMLElement => !!el);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    userPausedRef.current = reduced;

    const centerOf = (el: HTMLElement, stageRect: DOMRect, fx: number, fy: number) => {
      const r = el.getBoundingClientRect();
      return {
        x: r.left - stageRect.left + r.width * fx - 4,
        y: r.top - stageRect.top + r.height * fy - 3,
      };
    };

    const build = () => {
      const tl = createTimeline({ autoplay: false, loop: true, defaults: { ease: "outQuart" } });
      const sr = stage.getBoundingClientRect();
      const isMobile = window.matchMedia("(max-width: 760px)").matches;
      const rowTarget = centerOf(row, sr, 0.42, 0.5);
      const composerTarget = centerOf(composer, sr, 0.56, 0.5);
      const sendTarget = centerOf(send, sr, 0.5, 0.5);

      const typeEnd = T.typeStart + chars.length * T.typeDelay + 150;
      const tSendMove = typeEnd + T.sendMoveGap;
      const tClick = typeEnd + T.clickGap;
      const tCommentIn = typeEnd + T.commentGap;
      const tAiIn = typeEnd + T.aiGap;
      const tAiResult = tAiIn + T.aiResultGap;
      const tAiChips = tAiResult + T.aiChipsGap;
      const tAiOut = tAiResult + T.aiOutGap;
      const tDone = tAiOut + 140;
      const tToast = tDone + T.toastGap;
      const tFadeOut = tToast + T.holdAfterToast;
      const total = tFadeOut + T.fadeOut + T.loopGap;

      tl.set(listScene, { opacity: 1, translateY: 0 }, 0);
      tl.set(detailScene, { opacity: 0, translateY: 14 }, 0);
      tl.set(cursor, { opacity: 0, translateX: sr.width * 0.74, translateY: sr.height * 0.84, scale: 1 }, 0);
      tl.set(ripple, { opacity: 0, scale: 0.2 }, 0);
      tl.set(rowHl, { opacity: 0 }, 0);
      tl.set(placeholder, { opacity: 1 }, 0);
      tl.set(typedLive, { opacity: 0 }, 0);
      tl.set(chars, { opacity: 0 }, 0);
      tl.set(newComment, { opacity: 0, translateY: 10 }, 0);
      tl.set(progressStatus, { opacity: 1, scale: 1 }, 0);
      tl.set(doneStatus, { opacity: 0, scale: 0.9 }, 0);
      tl.set(aiPanel, { opacity: 0, translateX: isMobile ? 0 : 40, translateY: isMobile ? 46 : 0 }, 0);
      tl.set(aiEvent, { opacity: 0, translateY: 6 }, 0);
      tl.set(aiLoading, { opacity: 0 }, 0);
      tl.set(aiResult, { opacity: 0, translateY: 8 }, 0);
      tl.set(chips, { opacity: 0, translateY: 4 }, 0);
      tl.set(aiFoot, { opacity: 0 }, 0);
      tl.set(toast, { opacity: 0, translateY: 14 }, 0);
      tl.set(progress, { scaleX: 0 }, 0);
      tl.add(progress, { scaleX: 1, duration: total, ease: "linear" }, 0);

      tl.call(() => setStep(0), 0);
      tl.call(() => setStep(1), T.detailIn - 20);
      tl.call(() => setStep(2), tAiIn - 20);
      tl.call(() => setStep(3), tDone - 20);

      // 1) 列表：光标移到第一条反馈并点击
      tl.add(cursor, { opacity: 1, duration: 240 }, T.cursorIn);
      tl.add(cursor, { translateX: rowTarget.x, translateY: rowTarget.y, duration: 820, ease: "inOutCubic" }, T.cursorToRow);
      tl.add(rowHl, { opacity: 1, duration: 220 }, T.rowClick - 20);
      tl.add(cursor, { scale: 0.86, duration: 90, ease: "inOutSine" }, T.rowClick + 30);
      tl.add(cursor, { scale: 1, duration: 180, ease: "outBack" }, T.rowClick + 120);
      tl.add(ripple, { opacity: [0.68, 0], scale: [0.2, 2.7], duration: 520, ease: "outCubic" }, T.rowClick);

      tl.add(listScene, { opacity: 0, translateY: -10, duration: 260, ease: "inCubic" }, T.listOut);
      tl.add(cursor, { opacity: 0, duration: 180 }, T.listOut);
      tl.set(detailScene, { opacity: 0, translateY: 14 }, T.detailIn);
      tl.add(detailScene, { opacity: 1, translateY: 0, duration: 440, ease: "outExpo" }, T.detailIn);

      // 2) 详情：移到输入框，逐字打字，点发送，新评论出现
      tl.set(cursor, { opacity: 0, translateX: sr.width * 0.6, translateY: sr.height * 0.82, scale: 1 }, T.detailIn + 80);
      tl.add(cursor, { opacity: 1, duration: 200 }, T.cursorDetailIn);
      tl.add(cursor, { translateX: composerTarget.x, translateY: composerTarget.y, duration: 720, ease: "inOutCubic" }, T.cursorToComposer);
      tl.add(placeholder, { opacity: 0, duration: 140 }, T.typeStart - 80);
      tl.add(typedLive, { opacity: 1, duration: 140 }, T.typeStart - 40);
      tl.add(chars, { opacity: 1, duration: 120, delay: stagger(T.typeDelay), ease: "linear" }, T.typeStart);

      tl.add(cursor, { translateX: sendTarget.x, translateY: sendTarget.y, duration: 420, ease: "inOutCubic" }, tSendMove);
      tl.add(cursor, { scale: 0.86, duration: 90, ease: "inOutSine" }, tClick);
      tl.add(cursor, { scale: 1, duration: 170, ease: "outBack" }, tClick + 90);
      tl.add(ripple, { opacity: [0.68, 0], scale: [0.2, 2.7], duration: 520, ease: "outCubic" }, tClick);
      tl.add(send, { scale: 0.9, duration: 90, ease: "inOutSine" }, tClick + 20);
      tl.add(send, { scale: 1, duration: 230, ease: "outBack" }, tClick + 110);
      tl.add(newComment, { opacity: 1, translateY: 0, duration: 520, ease: "outExpo" }, tCommentIn);
      tl.add(cursor, { opacity: 0, duration: 180 }, tCommentIn + 100);

      // 3) AI 助手滑入，读到最新评论
      tl.add(aiPanel, { opacity: 1, translateX: 0, translateY: 0, duration: 560, ease: "outExpo" }, tAiIn);
      tl.add(aiEvent, { opacity: 1, translateY: 0, duration: 360, ease: "outQuart" }, tAiIn + 230);
      tl.add(aiLoading, { opacity: 1, duration: 200 }, tAiIn + 450);
      tl.add(aiLoading, { opacity: 0, duration: 180 }, tAiIn + T.aiResultGap - 120);
      tl.add(aiResult, { opacity: 1, translateY: 0, duration: 420, ease: "outQuart" }, tAiResult);
      tl.add(chips, { opacity: 1, translateY: 0, duration: 300, delay: stagger(80), ease: "outQuart" }, tAiChips);
      tl.add(aiFoot, { opacity: 1, duration: 260 }, tAiChips + 360);
      tl.add(
        aiPanel,
        { opacity: 0, translateX: isMobile ? 0 : 34, translateY: isMobile ? 34 : 0, duration: 380, ease: "inCubic" },
        tAiOut,
      );

      // 4) 状态更新 + 推送回执
      tl.add(progressStatus, { opacity: 0, duration: 160, ease: "linear" }, tDone);
      tl.add(doneStatus, { opacity: 1, scale: 1, duration: 360, ease: "outBack" }, tDone + 90);
      tl.add(toast, { opacity: 1, translateY: 0, duration: 460, ease: "outExpo" }, tToast);
      tl.add([toast, detailScene], { opacity: 0, duration: T.fadeOut, ease: "inCubic" }, tFadeOut);

      tl.pause();
      tl.seek(0);
      tlRef.current = tl;
      return tl;
    };

    let tl = build();
    let timer = 0;
    // 只在窗口尺寸真的变化时重建，避免动画自身触发布局循环
    let lastSize = `${win.clientWidth}x${win.clientHeight}`;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inViewRef.current = entry.isIntersecting;
          syncPlayback();
        }
      },
      { threshold: 0.22 },
    );
    io.observe(win);

    const sizeObserver = new ResizeObserver(() => {
      const next = `${win.clientWidth}x${win.clientHeight}`;
      if (next === lastSize) return;
      lastSize = next;
      if (!tlRef.current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        const wasPlaying = playingRef.current;
        tlRef.current?.cancel();
        tl = build();
        if (inViewRef.current && wasPlaying) {
          tl.play();
          setPlayingBoth(true);
        } else if (inViewRef.current) {
          syncPlayback();
        }
      }, 180);
    });
    sizeObserver.observe(win);

    if (reduced) {
      tl.pause();
      setPlayingBoth(false);
    }

    return () => {
      window.clearTimeout(timer);
      io.disconnect();
      sizeObserver.disconnect();
      tlRef.current?.cancel();
      tlRef.current = null;
    };
  }, [locale, setPlayingBoth, syncPlayback]);

  const stepKey = STEP_KEYS[step] ?? "list";
  const counts = {
    all: list.rows.length,
    active: list.rows.filter((r) => r.status !== "done").length,
    done: list.rows.filter((r) => r.status === "done").length,
  };

  return (
    <div ref={windowRef} className="home-demo-wrap">
      <div className="home-demo-window">
        <div ref={stageRef} className="home-demo-stage" role="img" aria-label={copy.ariaSummary}>
          {/* 1. 反馈列表 —— 照着真实的 /issues 页面 */}
          <div ref={listSceneRef} className="home-demo-scene home-demo-scene--list">
            <div className="hr-page hr-page--issues">
              <div className="hr-pagehead">
                <div>
                  <h3 className="hr-h1">{list.title}</h3>
                  <p className="hr-lead">{list.subtitle}</p>
                </div>
                <span className="hr-btn hr-btn--dark">
                  <Plus />
                  {list.newIssue}
                </span>
              </div>

              <div className="hr-tabs">
                <span className="hr-tab is-active">
                  {list.filters.all}
                  <em>{list.rows.length}</em>
                </span>
                {(["open", "progress", "waiting", "done", "closed"] as const).map((s) => (
                  <span
                    className={`hr-tab${s === "waiting" || s === "closed" ? " hr-tab--extra" : ""}`}
                    key={s}
                  >
                    {list.statuses[s]}
                    <em>{list.rows.filter((r) => r.status === s).length}</em>
                  </span>
                ))}
                <span className="hr-tab hr-tab--extra">{list.filters.mine}</span>
                <span className="hr-tab hr-tab--extra">{list.filters.assigned}</span>
              </div>

              <div className="hr-toolbar">
                <span className="hr-select">
                  {list.filters.category}
                  <ChevronDown />
                </span>
                <span className="hr-select">
                  {list.filters.priority}
                  <ChevronDown />
                </span>
                <span className="hr-search">
                  <Search />
                  {list.filters.search}
                </span>
                <span className="hr-total">
                  {list.totalPrefix}
                  {list.rows.length}
                  {list.totalSuffix}
                </span>
              </div>

              <div className="hr-list">
                {list.rows.map((row, i) => (
                  <div key={row.id} ref={i === 0 ? rowRef : undefined} className="hr-listrow">
                    {i === 0 && <span ref={rowHlRef} className="home-demo-rowhl" />}
                    <span className="hr-avatar" data-tone={row.tone}>
                      {row.avatar}
                    </span>
                    <div className="hr-listmain">
                      <div className="hr-listtitleline">
                        <strong>{row.title}</strong>
                        <span className="hr-status" data-status={row.status}>
                          <i />
                          {list.statuses[row.status]}
                        </span>
                        {row.priority === "high" && <span className="hr-flag">{list.priorityHigh}</span>}
                        <span className="hr-chip">{row.category}</span>
                      </div>
                      <p className="hr-listbody">{row.body}</p>
                      <div className="hr-listmeta">
                        <span>#{row.id}</span>
                        <span>{row.author}</span>
                        <span>{row.time}</span>
                        <span>
                          <Paperclip />
                          {row.attachments}
                        </span>
                        <span>
                          <MessageCircle />
                          {row.comments}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 2. 反馈详情 —— 照着真实的 /issues/[id] 页面 */}
          <div ref={detailSceneRef} className="home-demo-scene home-demo-scene--detail">
            <div className="hr-page hr-page--detail">
              <div className="hr-detailgrid">
                <div className="hr-detailmain">
                  <span className="hr-back">
                    <ChevronLeft />
                    {m.back}
                  </span>

                  <div className="hr-issuemeta">
                    <span className="hr-issuenum">#102</span>
                    <span className="hr-statusstack">
                      <span ref={progressStatusRef} className="hr-status" data-status="progress">
                        <i />
                        {m.statusProgress}
                      </span>
                      <span ref={doneStatusRef} className="hr-status" data-status="done">
                        <i />
                        {m.statusDone}
                      </span>
                    </span>
                    <span className="hr-chip">{list.rows[0].category}</span>
                  </div>

                  <h3 className="hr-issuetitle">{m.title}</h3>

                  <div className="hr-authorline">
                    <span className="hr-avatar hr-avatar--sm" data-tone="green">
                      M
                    </span>
                    <span>{m.author}</span>
                    <span className="hr-sep">·</span>
                    <span>{m.submitted}</span>
                  </div>

                  <div className="hr-card hr-bodycard">
                    <p>{m.body}</p>
                  </div>

                  <div className="hr-discussionhead">
                    <strong>{m.discussion}</strong>
                    <span className="hr-count">2</span>
                  </div>

                  <div className="hr-thread">
                    <div className="hr-commentrow">
                      <span className="hr-avatar" data-tone="green">
                        M
                      </span>
                      <div className="hr-commentmain">
                        <div className="hr-commentmeta">
                          <strong>{m.comment1Author}</strong>
                          <span>2026-12-27 14:02</span>
                        </div>
                        <div className="hr-commentcard">
                          <p>{m.comment1}</p>
                          <span className="hr-file">
                            <ImageIcon />
                            {m.file}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div ref={newCommentRef} className="hr-commentrow hr-commentrow--new">
                      <span className="hr-avatar" data-tone="green">
                        M
                      </span>
                      <div className="hr-commentmain">
                        <div className="hr-commentmeta">
                          <strong>{m.newCommentAuthor}</strong>
                          <span>{locale === "zh" ? "刚刚" : "just now"}</span>
                        </div>
                        <div className="hr-commentcard">
                          <p>{m.newCommentText}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div ref={composerRef} className="hr-composer">
                    <div className="hr-composertext home-demo-composertext">
                      <span ref={placeholderRef} className="home-demo-placeholder">
                        {m.composerPlaceholder}
                      </span>
                      <span ref={typedLiveRef} className="home-demo-typedlive">
                        {Array.from(m.newCommentText).map((ch, i) => (
                          <span
                            key={i}
                            ref={(el) => {
                              charRefs.current[i] = el;
                            }}
                          >
                            {ch}
                          </span>
                        ))}
                      </span>
                    </div>
                    <div className="hr-composerbar">
                      <span className="hr-attachbtn">
                        <Paperclip />
                        {m.attach}
                      </span>
                      <span className="hr-internal">
                        <i />
                        {m.internal}
                      </span>
                      <span ref={sendRef} className="hr-send home-demo-send">
                        <Send />
                        {m.send}
                      </span>
                    </div>
                  </div>
                </div>

                <aside className="hr-sidecard">
                  <strong>{m.propsTitle}</strong>
                  <div className="hr-sidefield">
                    <span>{m.priorityLabel}</span>
                    <em>
                      {m.priorityValue}
                      <ChevronDown />
                    </em>
                  </div>
                  <div className="hr-sidefield">
                    <span>{m.categoryLabel}</span>
                    <em>
                      {m.categoryValue}
                      <ChevronDown />
                    </em>
                  </div>
                  <div className="hr-sidefield">
                    <span>{m.assigneeLabel}</span>
                    <em>
                      {m.assigneeValue}
                      <ChevronDown />
                    </em>
                  </div>
                  <div className="hr-sideactions">
                    <span className="hr-ghostbtn">
                      <Pin />
                      {m.pin}
                    </span>
                    <span className="hr-dangerbtn">
                      <Trash2 />
                      {m.remove}
                    </span>
                  </div>
                </aside>
              </div>
            </div>

            <div ref={aiPanelRef} className="home-demo-ai">
              <div className="home-demo-ai-head">
                <span className="home-demo-ai-icon">
                  <Sparkles />
                </span>
                <div>
                  <strong>{ai.title}</strong>
                  <span>{ai.via}</span>
                </div>
              </div>

              <div ref={aiEventRef} className="home-demo-ai-event">
                <span className="home-demo-ai-check">
                  <CheckCircle2 />
                </span>
                <code>{ai.event}</code>
                <span className="home-demo-ai-delivered">{ai.delivered}</span>
              </div>

              <div ref={aiLoadingRef} className="home-demo-ai-loading">
                <LoaderCircle className="home-demo-spin" />
                <span>{ai.loading}</span>
              </div>

              <div ref={aiResultRef} className="home-demo-ai-result">
                <strong>{ai.resultTitle}</strong>
                <p>{ai.resultLead}</p>
                <blockquote>
                  <span>{ai.quote}</span>
                </blockquote>
                <div className="home-demo-ai-chips">
                  {ai.chips.map((chip, i) => (
                    <code
                      key={chip}
                      ref={(el) => {
                        aiChipRefs.current[i] = el;
                      }}
                    >
                      {chip}
                    </code>
                  ))}
                </div>
              </div>

              <div ref={aiFootRef} className="home-demo-ai-foot">
                <ShieldCheck />
                {ai.footnote}
              </div>
            </div>

            <div className="home-demo-toastwrap">
              <div ref={toastRef} className="home-demo-toast">
                <span className="home-demo-toast-icon">
                  <CheckCircle2 />
                </span>
                <div>
                  <strong>{copy.push.toastTitle}</strong>
                  <span>{copy.push.toastDesc}</span>
                </div>
                <span className="home-demo-toast-code">{copy.push.toastCode}</span>
              </div>
            </div>
          </div>

          {/* 演示光标 */}
          <div ref={cursorRef} className="home-demo-cursor" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22">
              <path
                d="M5 3.2 19.2 10l-6.1 2.2L10.7 19 5 3.2Z"
                fill="#2563eb"
                stroke="#ffffff"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
            <span ref={rippleRef} className="home-demo-ripple" />
          </div>
        </div>
      </div>

      <div className="home-demo-player">
        <span className="home-demo-live">
          <i aria-hidden="true" />
          {copy.demoTag}
        </span>
        <span className="home-demo-step" aria-live="polite">
          {copy.steps[stepKey]}
        </span>
        <span className="home-demo-playerbar" aria-hidden="true">
          <span ref={progressRef} className="home-demo-progressfill" />
        </span>
        <button
          type="button"
          className="home-demo-control"
          onClick={togglePlay}
          aria-label={playing ? copy.controls.pause : copy.controls.play}
          title={playing ? copy.controls.pause : copy.controls.play}
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <button
          type="button"
          className="home-demo-control"
          onClick={replay}
          aria-label={copy.controls.replay}
          title={copy.controls.replay}
        >
          <RotateCcw aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
