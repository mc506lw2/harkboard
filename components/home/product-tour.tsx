"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Link from "next/link";
import { animate, createTimeline, stagger } from "animejs";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  LockKeyhole,
  MessageCircle,
  MessagesSquare,
  Paperclip,
  Send,
  ShieldCheck,
  Sparkles,
  SquarePen,
  Webhook,
} from "lucide-react";
import { HOME_COPY, type HomeMockCopy } from "./copy";
import { HERO_DEMO_COPY, TOUR_MOCK_EXTRA, type HeroDemoCopy, type TourMockExtra } from "./demo-copy";
import type { Locale } from "@/lib/i18n-dict";

type TimelineInstance = ReturnType<typeof createTimeline>;

const TAB_ICONS = [SquarePen, MessagesSquare, Sparkles, Webhook];

export function ProductTour({ locale }: { locale: Locale }) {
  const copy = HOME_COPY[locale];
  const hero = HERO_DEMO_COPY[locale];
  const extra = TOUR_MOCK_EXTRA[locale];
  const tabs = copy.tour.tabs;

  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const panelRefs = useRef<Array<HTMLElement | null>>([]);
  const tabRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const tabsRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const sceneTlsRef = useRef<Array<TimelineInstance | null>>([]);

  const activeRef = useRef(0);
  const prevActiveRef = useRef(0);
  const positionedRef = useRef(false);

  // 左侧导航条：桌面竖向滑动，窄屏横向滑动。用 anime.js 追赶当前段。
  const placeIndicator = (index: number, animated: boolean) => {
    const indicator = indicatorRef.current;
    const wrap = tabsRef.current;
    const tab = tabRefs.current[index];
    if (!indicator || !wrap || !tab) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const horizontal = window.matchMedia("(max-width: 1020px)").matches;

    if (horizontal) {
      indicator.style.left = "0px";
      indicator.style.top = "auto";
      indicator.style.bottom = "0";
      indicator.style.height = "2px";
      if (animated && !reduce) {
        animate(indicator, {
          translateX: tab.offsetLeft,
          translateY: 0,
          width: tab.offsetWidth,
          duration: 360,
          ease: "outQuart",
        });
      } else {
        indicator.style.width = `${tab.offsetWidth}px`;
        indicator.style.transform = `translate(${tab.offsetLeft}px, 0px)`;
      }
    } else {
      indicator.style.left = "0px";
      indicator.style.top = "0px";
      indicator.style.bottom = "auto";
      indicator.style.width = "2px";
      if (animated && !reduce) {
        animate(indicator, {
          translateX: 0,
          translateY: tab.offsetTop,
          height: tab.offsetHeight,
          duration: 360,
          ease: "outQuart",
        });
      } else {
        indicator.style.height = `${tab.offsetHeight}px`;
        indicator.style.transform = `translate(0px, ${tab.offsetTop}px)`;
      }
    }
    indicator.style.opacity = "1";
  };

  // 滚动到哪一段，左边高亮就切到哪一段。
  useEffect(() => {
    let raf = 0;
    const compute = () => {
      raf = 0;
      const line = window.innerHeight * 0.42;
      let next = 0;
      panelRefs.current.forEach((panel, i) => {
        if (panel && panel.getBoundingClientRect().top <= line) next = i;
      });
      if (next !== activeRef.current) {
        activeRef.current = next;
        setActive(next);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(compute);
    };
    compute();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // 每一段进入视口时播一次入场；滚动动画在段落成为当前段时开始。
  useEffect(() => {
    const panels = panelRefs.current.filter((p): p is HTMLElement => !!p);
    if (!("IntersectionObserver" in window)) {
      panels.forEach((p) => p.classList.add("is-revealed"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          io.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    panels.forEach((p) => io.observe(p));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setInView(entry.isIntersecting);
      },
      { threshold: 0.04 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // 四个分镜各自的时间线：只有当前这一段在视口里时才循环播放。
  useEffect(() => {
    if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sceneTlsRef.current = [];
      return;
    }
    const builders: Record<string, (panel: HTMLElement) => TimelineInstance | null> = {
      submit: buildSubmitScene,
      discuss: buildDiscussScene,
      ai: buildAiScene,
      push: buildPushScene,
    };
    const tls = tabs.map((tab, i) => {
      const panel = panelRefs.current[i];
      const builder = builders[tab.key];
      return panel && builder ? builder(panel) : null;
    });
    sceneTlsRef.current = tls;
    return () => {
      tls.forEach((tl) => tl?.cancel());
      sceneTlsRef.current = [];
    };
  }, [locale]);

  useEffect(() => {
    sceneTlsRef.current.forEach((tl, i) => {
      if (!tl) return;
      if (inView && i === active) {
        tl.restart();
        tl.play();
      } else {
        tl.pause();
      }
    });
  }, [active, inView]);

  useEffect(() => {
    placeIndicator(active, positionedRef.current && prevActiveRef.current !== active);
    prevActiveRef.current = active;
    positionedRef.current = true;

    const wrap = tabsRef.current;
    const tab = tabRefs.current[active];
    if (wrap && tab && window.matchMedia("(max-width: 1020px)").matches) {
      const left = tab.offsetLeft;
      const right = left + tab.offsetWidth;
      if (left < wrap.scrollLeft || right > wrap.scrollLeft + wrap.clientWidth) {
        wrap.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
      }
    }
  });

  useEffect(() => {
    const wrap = tabsRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => placeIndicator(activeRef.current, false));
    ro.observe(wrap);
    const onResize = () => placeIndicator(activeRef.current, false);
    window.addEventListener("resize", onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const goTo = (e: MouseEvent<HTMLAnchorElement>, index: number) => {
    e.preventDefault();
    const panel = panelRefs.current[index];
    if (!panel) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    window.history.replaceState(null, "", `#home-tour-${tabs[index].key}`);
    activeRef.current = index;
    setActive(index);
  };

  return (
    <section ref={sectionRef} className="home-band home-band--tour" aria-labelledby="home-tour-title">
      <div className="home-frame">
        <h2 id="home-tour-title" className="home-sr-only">
          {copy.tour.srTitle}
        </h2>

        <div className="home-tour-layout">
          <div className="home-tour-side">
            <div className="home-tour-side-inner">
              <p className="home-tour-side-label">{copy.tour.navLabel}</p>
              <div ref={tabsRef} className="home-tour-tabs">
                <span ref={indicatorRef} className="home-tour-indicator" aria-hidden="true" />
                {tabs.map((t, i) => {
                  const Icon = TAB_ICONS[i] ?? Sparkles;
                  return (
                    <a
                      key={t.key}
                      ref={(el) => {
                        tabRefs.current[i] = el;
                      }}
                      id={`home-tour-tab-${t.key}`}
                      href={`#home-tour-${t.key}`}
                      aria-current={active === i ? "location" : undefined}
                      className="home-tour-tab"
                      onClick={(e) => goTo(e, i)}
                    >
                      <Icon aria-hidden="true" />
                      <span>{t.tab}</span>
                    </a>
                  );
                })}
              </div>
              <Link href="/api/docs" className="home-tour-doclink">
                {copy.tour.docsLink}
                <ArrowUpRight aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="home-tour-main">
            {tabs.map((tab, i) => (
              <section
                key={tab.key}
                ref={(el) => {
                  panelRefs.current[i] = el;
                }}
                id={`home-tour-${tab.key}`}
                className="home-tour-panel"
                aria-labelledby={`home-tour-title-${tab.key}`}
              >
                <div className="home-tour-copy">
                  <p className="home-tour-kicker">
                    {tab.tab}
                    <ChevronRight aria-hidden="true" />
                  </p>
                  <h3 id={`home-tour-title-${tab.key}`} className="home-tour-lede">
                    <strong>{tab.lead}</strong> <span>{tab.rest}</span>
                  </h3>
                </div>

                <div className={`home-scene home-scene--${tab.key}`} aria-hidden="true">
                  {tab.key === "submit" && <SubmitMock m={copy.mock.submit} extra={extra} />}
                  {tab.key === "discuss" && <DiscussMock detail={hero.detail} extra={extra} />}
                  {tab.key === "ai" && <AiMock m={copy.mock.ai} />}
                  {tab.key === "push" && <PushMock m={copy.mock.push} extra={extra} />}
                </div>

                <div className="home-tour-highlights">
                  {tab.highlights.map((h) => (
                    <div className="home-highlight" key={h.title}>
                      <span className="home-highlight-check" aria-hidden="true">
                        <Check />
                      </span>
                      <div>
                        <h4>{h.title}</h4>
                        <p>{h.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============ 四个分镜的循环小动画 ============ */

function buildSubmitScene(panel: HTMLElement): TimelineInstance | null {
  const card = panel.querySelector<HTMLElement>(".home-anim-new-card");
  const ph = panel.querySelector<HTMLElement>(".home-anim-new-ph");
  const chars = Array.from(panel.querySelectorAll<HTMLSpanElement>(".home-anim-new-chars > span"));
  const fields = panel.querySelector<HTMLElement>(".home-anim-new-fields");
  const attach = panel.querySelector<HTMLElement>(".home-anim-new-attach");
  const file = panel.querySelector<HTMLElement>(".home-anim-new-file");
  const actions = panel.querySelector<HTMLElement>(".home-anim-new-actions");
  const send = panel.querySelector<HTMLElement>(".home-anim-new-submit");
  if (!card || !ph || !chars.length || !fields || !attach || !file || !actions || !send) return null;

  const tl = createTimeline({ autoplay: false, loop: true, loopDelay: 360, defaults: { ease: "outQuart" } });
  tl.set(card, { opacity: 0 }, 0);
  tl.set(ph, { opacity: 1 }, 0);
  tl.set(chars, { opacity: 0 }, 0);
  tl.set(fields, { opacity: 0, translateY: 5 }, 0);
  tl.set(attach, { opacity: 0, translateY: 6 }, 0);
  tl.set(file, { opacity: 0, translateY: 6, scale: 0.97 }, 0);
  tl.set(actions, { opacity: 0, translateY: 6 }, 0);
  tl.set(send, { scale: 1 }, 0);

  tl.add(card, { opacity: 1, duration: 320 }, 80);
  tl.add(ph, { opacity: 0, duration: 160, ease: "linear" }, 470);
  tl.add(chars, { opacity: 1, duration: 90, delay: stagger(22), ease: "linear" }, 510);
  const tEnd = 510 + chars.length * 22 + 130;
  tl.add(fields, { opacity: 1, translateY: 0, duration: 360 }, tEnd);
  tl.add(attach, { opacity: 1, translateY: 0, duration: 340 }, tEnd + 220);
  tl.add(file, { opacity: 1, translateY: 0, scale: 1, duration: 360, ease: "outBack" }, tEnd + 620);
  tl.add(actions, { opacity: 1, translateY: 0, duration: 320 }, tEnd + 700);
  tl.add(send, { scale: 0.93, duration: 90, ease: "inOutSine" }, tEnd + 1100);
  tl.add(send, { scale: 1, duration: 240, ease: "outBack" }, tEnd + 1190);
  tl.add(card, { opacity: 0, duration: 300, ease: "inCubic" }, tEnd + 2350);
  return tl;
}

function buildDiscussScene(panel: HTMLElement): TimelineInstance | null {
  const root = panel.querySelector<HTMLElement>(".home-anim-discuss-root");
  const ph = panel.querySelector<HTMLElement>(".home-anim-discuss-ph");
  const chars = Array.from(panel.querySelectorAll<HTMLSpanElement>(".home-anim-discuss-chars > span"));
  const send = panel.querySelector<HTMLElement>(".home-anim-discuss-send");
  const reply = panel.querySelector<HTMLElement>(".home-anim-discuss-reply");
  const check = panel.querySelector<HTMLElement>(".home-anim-discuss-checkmark");
  const note = panel.querySelector<HTMLElement>(".home-anim-discuss-note");
  if (!root || !ph || !chars.length || !send || !reply || !check || !note) return null;

  const tl = createTimeline({ autoplay: false, loop: true, loopDelay: 380, defaults: { ease: "outQuart" } });
  tl.set(root, { opacity: 0 }, 0);
  tl.set(ph, { opacity: 1 }, 0);
  tl.set(chars, { opacity: 0 }, 0);
  tl.set(reply, { opacity: 0, translateY: 10 }, 0);
  tl.set(check, { opacity: 0, scale: 0.5 }, 0);
  tl.set(note, { opacity: 0, translateY: 8, scale: 0.985 }, 0);
  tl.set(send, { scale: 1 }, 0);

  tl.add(root, { opacity: 1, duration: 280 }, 70);
  tl.add(ph, { opacity: 0, duration: 160, ease: "linear" }, 470);
  tl.add(chars, { opacity: 1, duration: 80, delay: stagger(32), ease: "linear" }, 510);
  const tEnd = 510 + chars.length * 32 + 130;
  tl.add(send, { scale: 0.93, duration: 90, ease: "inOutSine" }, tEnd + 80);
  tl.add(send, { scale: 1, duration: 230, ease: "outBack" }, tEnd + 170);
  tl.add(reply, { opacity: 1, translateY: 0, duration: 460, ease: "outExpo" }, tEnd + 260);
  tl.add(check, { opacity: 1, scale: 1, duration: 320, ease: "outBack" }, tEnd + 900);
  tl.add(note, { opacity: 1, translateY: 0, scale: 1, duration: 420, ease: "outQuart" }, tEnd + 1180);
  tl.add(root, { opacity: 0, duration: 300, ease: "inCubic" }, tEnd + 2600);
  return tl;
}

function buildAiScene(panel: HTMLElement): TimelineInstance | null {
  const root = panel.querySelector<HTMLElement>(".home-aistack");
  const rows = Array.from(panel.querySelectorAll<HTMLElement>(".home-mockai-row"));
  const comments = Array.from(panel.querySelectorAll<HTMLElement>(".home-mockai-comment"));
  const badge = panel.querySelector<HTMLElement>(".home-mockai-badge");
  const codecard = panel.querySelector<HTMLElement>(".home-codecard");
  const codeHead = panel.querySelector<HTMLElement>(".home-codehead");
  const codePath = panel.querySelector<HTMLElement>(".home-codepath");
  const codeLines = Array.from(panel.querySelectorAll<HTMLElement>(".home-codeline"));
  const hl = panel.querySelector<HTMLElement>(".home-anim-ai-hl");
  if (!root || rows.length < 2 || comments.length < 2 || !badge || !codecard || !codeHead || !codePath || !codeLines.length || !hl) {
    return null;
  }

  const tl = createTimeline({ autoplay: false, loop: true, loopDelay: 420, defaults: { ease: "outQuart" } });
  tl.set(root, { opacity: 0 }, 0);
  tl.set(rows, { opacity: 0, translateY: 10 }, 0);
  tl.set(comments, { opacity: 0, translateY: 4 }, 0);
  tl.set(badge, { opacity: 0, scale: 0.86 }, 0);
  tl.set(codecard, { opacity: 0, translateY: 18 }, 0);
  tl.set(codeHead, { opacity: 0 }, 0);
  tl.set(codePath, { opacity: 0 }, 0);
  tl.set(codeLines, { opacity: 0 }, 0);
  tl.set(hl, { opacity: 0 }, 0);

  tl.add(root, { opacity: 1, duration: 260 }, 70);
  tl.add(rows, { opacity: 1, translateY: 0, duration: 360, delay: stagger(170) }, 330);
  tl.add(comments, { opacity: 1, translateY: 0, duration: 320, delay: stagger(640) }, 760);
  tl.add(badge, { opacity: 1, scale: 1, duration: 340, ease: "outBack" }, 1460);
  tl.add(codecard, { opacity: 1, translateY: 0, duration: 440, ease: "outExpo" }, 1880);
  tl.add([codeHead, codePath], { opacity: 1, duration: 220, ease: "linear" }, 2140);
  tl.add(codeLines, { opacity: 1, duration: 220, delay: stagger(65), ease: "linear" }, 2260);
  tl.add(hl, { opacity: 1, duration: 420, ease: "inOutSine" }, 2860);
  tl.add(hl, { opacity: 0, duration: 520, ease: "inOutSine" }, 3460);
  tl.add(root, { opacity: 0, duration: 300, ease: "inCubic" }, 4620);
  return tl;
}

function buildPushScene(panel: HTMLElement): TimelineInstance | null {
  const root = panel.querySelector<HTMLElement>(".home-aistack--push");
  const events = Array.from(panel.querySelectorAll<HTMLElement>(".home-mockhook-events > span"));
  const rows = Array.from(panel.querySelectorAll<HTMLElement>(".home-mockdelivery"));
  const notes = Array.from(panel.querySelectorAll<HTMLElement>(".home-mockdelivery-note"));
  const sig = panel.querySelector<HTMLElement>(".home-mockhook-sig");
  if (!root || !events.length || !rows.length || !notes.length || !sig) return null;

  const tl = createTimeline({ autoplay: false, loop: true, loopDelay: 420, defaults: { ease: "outQuart" } });
  tl.set(root, { opacity: 0 }, 0);
  tl.set(events, { opacity: 0, translateY: 5 }, 0);
  tl.set(rows, { opacity: 0, translateY: 8 }, 0);
  tl.set(notes, { opacity: 0, scale: 0.9 }, 0);
  tl.set(sig, { opacity: 0, translateY: 6 }, 0);

  tl.add(root, { opacity: 1, duration: 280 }, 70);
  tl.add(events, { opacity: 1, translateY: 0, duration: 300, delay: stagger(70) }, 340);
  tl.add(rows, { opacity: 1, translateY: 0, duration: 360, delay: stagger(170) }, 760);
  tl.add(notes, { opacity: 1, scale: 1, duration: 300, delay: stagger(410), ease: "outBack" }, 1060);
  tl.add(sig, { opacity: 1, translateY: 0, duration: 360 }, 2560);
  tl.add(root, { opacity: 0, duration: 320, ease: "inCubic" }, 4420);
  return tl;
}

/* ============ 1. 新建反馈（照着真实的 /issues/new 页面） ============ */

function SubmitMock({ m, extra }: { m: HomeMockCopy["submit"]; extra: TourMockExtra }) {
  return (
    <div className="home-realpage home-realpage--new">
      <div className="hr-page hr-page--new">
        <h3 className="hr-h1">{extra.newIssueTitle}</h3>
        <div className="hr-card hr-newcard home-anim-new-card">
          <div className="hr-newlabel">{extra.contentLabel}</div>
          <div className="hr-newtextarea">
            <span className="home-anim-new-ph">{extra.contentPlaceholder}</span>
            <span className="home-anim-new-chars">
              {Array.from(extra.contentValue).map((ch, i) => (
                <span key={i}>{ch}</span>
              ))}
            </span>
          </div>

          <div className="hr-newfields home-anim-new-fields">
            <div className="hr-newfield">
              <span>{extra.categoryLabel}</span>
              <div className="hr-newcontrol">
                Bug
                <ChevronDown />
              </div>
            </div>
            <div className="hr-newfield">
              <span>{extra.priorityLabel}</span>
              <div className="hr-newcontrol">
                {extra.priorityValue}
                <ChevronDown />
              </div>
            </div>
            <div className="hr-newfield">
              <span>{extra.linkLabel}</span>
              <div className="hr-newcontrol hr-newcontrol--ph">https://</div>
            </div>
          </div>

          <div className="hr-newfield">
            <span>{extra.attachmentsLabel}</span>
            <div className="hr-newattachrow home-anim-new-attach">
              <span className="hr-newattach">
                <ImageIcon />
                {extra.attach}
              </span>
              <span className="hr-newfile home-anim-new-file">
                <Paperclip />
                {m.file1Name}
                <em>{m.file1Size}</em>
              </span>
            </div>
          </div>

          <div className="hr-newactions home-anim-new-actions">
            <span className="hr-btn hr-btn--dark home-anim-new-submit">
              <Send />
              {extra.submit}
            </span>
            <span className="hr-btn hr-btn--ghost">{m.cancel}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ 2. 讨论跟进（照着真实的 /issues/[id] 页面） ============ */

function DiscussMock({ detail: d, extra }: { detail: HeroDemoCopy["detail"]; extra: TourMockExtra }) {
  return (
    <div className="home-realpage home-realpage--discuss">
      <div className="hr-page hr-page--discuss home-anim-discuss-root">
        <span className="hr-back">
          <ChevronLeft />
          {d.back}
        </span>
        <div className="hr-issuemeta">
          <span className="hr-issuenum">#102</span>
          <span className="hr-status" data-status="progress">
            <i />
            {d.statusProgress}
          </span>
          <span className="hr-chip">{d.categoryValue}</span>
        </div>
        <h3 className="hr-issuetitle">{d.title}</h3>
        <div className="hr-authorline">
          <span className="hr-avatar hr-avatar--sm" data-tone="green">
            M
          </span>
          <span>{d.author}</span>
          <span className="hr-sep">·</span>
          <span>{d.submitted}</span>
        </div>
        <div className="hr-card hr-bodycard">
          <p>{d.body}</p>
        </div>

        <div className="hr-discussionhead">
          <strong>{extra.discussionTitle}</strong>
          <span className="hr-count">2</span>
        </div>
        <div className="hr-thread">
          <div className="hr-commentrow">
            <span className="hr-avatar" data-tone="green">
              M
            </span>
            <div className="hr-commentmain">
              <div className="hr-commentmeta">
                <strong>{d.comment1Author}</strong>
                <span>2026-12-27 14:02</span>
              </div>
              <div className="hr-commentcard">
                <p>{d.comment1}</p>
              </div>
            </div>
          </div>

          <div className="hr-commentrow home-anim-discuss-reply">
            <span className="hr-avatar" data-tone="green">
              M
            </span>
            <div className="hr-commentmain">
              <div className="hr-commentmeta">
                <strong>{d.newCommentAuthor}</strong>
                <span>{extra.justNow}</span>
              </div>
              <div className="hr-commentcard">
                <p>{extra.replyTyped}</p>
              </div>
            </div>
          </div>

          <div className="home-anim-discuss-note">
            <LockKeyhole />
            <div>
              <strong>{extra.internalNoteLabel}</strong>
              <p>{extra.internalNoteText}</p>
            </div>
          </div>
        </div>

        <div className="hr-composer">
          <div className="hr-composertext home-demo-composertext">
            <span className="home-anim-discuss-ph">{d.composerPlaceholder}</span>
            <span className="home-anim-discuss-typed">
              <span className="home-anim-discuss-chars">
                {Array.from(extra.replyTyped).map((ch, i) => (
                  <span key={i}>{ch}</span>
                ))}
              </span>
            </span>
          </div>
          <div className="hr-composerbar">
            <span className="hr-attachbtn">
              <Paperclip />
              {d.attach}
            </span>
            <span className="hr-internal">
              <span className="hr-check">
                <Check className="home-anim-discuss-checkmark" />
              </span>
              {d.internal}
            </span>
            <span className="hr-send hr-send--static home-anim-discuss-send">
              <Send />
              {d.send}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ 3. AI 感知（列表 + API 响应） ============ */

function AiMock({ m }: { m: HomeMockCopy["ai"] }) {
  return (
    <div className="home-aistack">
      <div className="home-realpage home-realpage--ai">
        <div className="hr-page hr-page--ai">
          <div className="home-mockai">
            <div className="home-mockai-head">
              <strong>{m.windowTitle}</strong>
              <span className="home-mockai-badge">
                <Sparkles />
                {m.badge}
              </span>
            </div>
            <div className="home-mockai-filters">
              <span className="is-active">{m.all}</span>
              <span>{m.active}</span>
              <span>{m.done}</span>
            </div>
            <div className="home-mockai-list">
              <div className="home-mockai-row">
                <span className="home-anim-ai-hl" aria-hidden="true" />
                <span className="hr-avatar" data-tone="green">
                  M
                </span>
                <div className="home-mockai-main">
                  <strong>{m.row1Title}</strong>
                  <span className="home-mockai-comment">
                    <MessageCircle />
                    {m.lastCommentPrefix} · {m.lastComment}
                  </span>
                </div>
                <span className="hr-status" data-status="progress">
                  <i />
                  {m.row1Status}
                </span>
              </div>
              <div className="home-mockai-row">
                <span className="hr-avatar" data-tone="blue">
                  K
                </span>
                <div className="home-mockai-main">
                  <strong>{m.row2Title}</strong>
                  <span className="home-mockai-comment">
                    <MessageCircle />
                    {m.lastCommentPrefix} · {m.row2Comment}
                  </span>
                </div>
                <span className="hr-status">
                  <i />
                  {m.row2Status}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="home-codecard">
        <div className="home-codehead">
          <span className="home-codeget">{m.codeGet}</span>
          <code>/api/v1/issues</code>
        </div>
        <div className="home-codepath">?updatedSince=…&amp;include=comments</div>
        <pre>
          {m.codeText.split("\n").map((line, i) => (
            <span className="home-codeline" key={i}>
              {line || " "}
            </span>
          ))}
        </pre>
      </div>
    </div>
  );
}

/* ============ 4. 主动推送（照着真实的 /admin/webhooks 页面） ============ */

function PushMock({ m, extra }: { m: HomeMockCopy["push"]; extra: TourMockExtra }) {
  return (
    <div className="home-aistack home-aistack--push">
      <div className="home-realpage home-realpage--push">
        <div className="hr-page hr-page--push">
          <div className="hr-pushhead">
            <h4 className="hr-h1">{extra.webhookTitle}</h4>
            <p className="hr-lead">{extra.webhookSubtitle}</p>
          </div>

          <div className="home-mockhook">
            <div className="home-mockhook-head">
              <span className="home-mockhook-icon">
                <Webhook />
              </span>
              <div className="home-mockhook-name">
                <strong>{m.hookName}</strong>
                <code>{m.hookUrl}</code>
              </div>
              <span className="home-mockhook-on">
                <i />
                {m.enabled}
              </span>
            </div>

            <div className="home-mockhook-events">
              {m.events.map((ev) => (
                <span key={ev}>{ev}</span>
              ))}
            </div>

            <div className="hr-pushsection">{extra.deliveriesTitle}</div>
            <div className="home-mockdeliveries">
              <div className="home-mockdeliveries-head">
                <span>{m.heads.event}</span>
                <span>{m.heads.status}</span>
                <span>{m.heads.response}</span>
                <span>{m.heads.attempts}</span>
              </div>
              {m.deliveries.map((d) => (
                <div className="home-mockdelivery" key={d.id}>
                  <span className="home-mockdelivery-event">
                    <i />
                    {d.event}
                    <em>{d.id}</em>
                  </span>
                  <span className="home-mockdelivery-note">
                    <CheckCircle2 />
                    {d.note}
                  </span>
                  <span>{d.code}</span>
                  <span>{d.attempts}</span>
                </div>
              ))}
            </div>

            <div className="home-mockhook-sig">
              <ShieldCheck />
              <code>{m.sig}</code>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
