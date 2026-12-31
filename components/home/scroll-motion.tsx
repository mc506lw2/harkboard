"use client";

import { useEffect } from "react";
import { animate } from "animejs";

// 首页的滚动入场与数字增长。演示窗口和左侧产品导航有各自的动效，
// 这里只负责给带 data-reveal / data-count-to 的静态区块加一点节奏。
export function ScrollMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".home-landing");
    if (!root) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reveals = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
    const counters = Array.from(root.querySelectorAll<HTMLElement>("[data-count-to]"));

    if (reduce) {
      for (const el of reveals) el.classList.add("is-revealed");
      return;
    }

    const running: ReturnType<typeof animate>[] = [];
    for (const el of counters) el.textContent = "0";

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          io.unobserve(el);

          if (el.hasAttribute("data-reveal")) el.classList.add("is-revealed");

          if (el.hasAttribute("data-count-to")) {
            const target = Number(el.getAttribute("data-count-to")) || 0;
            const proxy = { n: 0 };
            const run = animate(proxy, {
              n: target,
              duration: 1250,
              ease: "outExpo",
              onUpdate: () => {
                el.textContent = String(Math.round(proxy.n));
              },
              onComplete: () => {
                el.textContent = String(target);
              },
            });
            running.push(run);
          }
        }
      },
      { threshold: 0.14, rootMargin: "0px 0px -6% 0px" },
    );

    for (const el of new Set([...reveals, ...counters])) io.observe(el);

    return () => {
      io.disconnect();
      for (const run of running) run.cancel();
      // 卸载或热更新时恢复最终值，避免停在 0
      for (const el of counters) {
        const target = el.getAttribute("data-count-to");
        if (target !== null) el.textContent = target;
      }
    };
  }, []);

  return null;
}
