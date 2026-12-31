"use client";

import { useEffect } from "react";

// 把浏览器里没接住的报错发回服务器，写进 docker logs。
// 线上是 production 构建，React 的报错只会显示 digest，不回传的话根本不知道用户遇到了什么。
export function ClientErrorReporter() {
  useEffect(() => {
    const seen = new Set<string>();
    let budget = 10; // 每个页面每分钟最多报 10 条，别把日志刷爆
    const refill = window.setInterval(() => {
      budget = 10;
    }, 60_000);

    const send = (kind: string, message: string, stack?: string) => {
      const key = `${kind}:${message.slice(0, 160)}`;
      if (seen.has(key) || budget <= 0) return;
      seen.add(key);
      budget -= 1;
      try {
        const body = JSON.stringify({
          kind,
          message: message.slice(0, 600),
          stack: (stack ?? "").slice(0, 2000),
          path: location.pathname,
          ua: navigator.userAgent.slice(0, 200),
        });
        // sendBeacon：页面马上要跳走也能发出去
        navigator.sendBeacon("/api/client-errors", new Blob([body], { type: "application/json" }));
      } catch {
        // 发不出去就算了，不能因为这个再报错
      }
    };

    const onError = (e: ErrorEvent) => send("error", e.message, e.error?.stack);
    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      send("rejection", r instanceof Error ? r.message : String(r), r instanceof Error ? r.stack : undefined);
    };

    // React / Next 的渲染错误只走 console.error，不抛到 window.onerror
    const original = console.error;
    console.error = (...args: unknown[]) => {
      const text = args
        .map((a) => (a instanceof Error ? (a.stack ?? a.message) : typeof a === "string" ? a : ""))
        .join(" ");
      if (/Minified React error|Server Components|hydrat|digest/i.test(text)) send("console", text);
      original.apply(console, args);
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.clearInterval(refill);
      console.error = original;
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
