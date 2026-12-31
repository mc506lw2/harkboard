import type { Metadata } from "next";
import { getSettings, logoUrl } from "@/lib/settings";
import { getDictionary, resolveLocale, type Locale } from "@/lib/i18n";
import { I18nProvider } from "@/components/i18n-provider";
import { ToastProvider } from "@/components/toast";
import { ClientErrorReporter } from "@/components/client-error-reporter";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const cfg = getSettings();
  // 浏览器标签页图标也跟着站点 Logo 走
  const icon = logoUrl(cfg.logo);
  return {
    title: { default: cfg.siteName, template: `%s · ${cfg.siteName}` },
    description: cfg.tagline,
    icons: icon ? { icon: [{ url: icon }], shortcut: icon, apple: icon } : undefined,
  };
}

// 防止主题闪烁：在 HTML 解析阶段就设置 data-theme
const themeScript = `(function(){try{var t=localStorage.getItem("nexus_theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cfg = getSettings();
  const locale = await resolveLocale(cfg.locale);
  const dict = getDictionary(locale);
  const radius = cfg.radius === "sm" ? "sm" : cfg.radius === "lg" ? "lg" : "md";
  // 品牌色作为独立变量注入 html：浅色直接用它，暗色自动提亮，保证暗色下主按钮仍然可读。
  const darkBrand = mixWithWhite(cfg.brandColor, 0.72);
  const brandVars = {
    ["--brand" as string]: cfg.brandColor,
    ["--brand-foreground" as string]: readableOn(cfg.brandColor),
    ["--brand-dark" as string]: darkBrand,
    ["--brand-dark-foreground" as string]: readableOn(darkBrand),
  };

  return (
    <html lang={locale === "zh" ? "zh-CN" : "en"} data-radius={radius} style={brandVars} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">
        <I18nProvider locale={locale} dict={dict}>
          <ToastProvider>
            <ClientErrorReporter />
            {children}
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}

// 根据背景色亮度算出黑或白文字
function readableOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#ffffff";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#18181b" : "#ffffff";
}

// 把颜色往白色混合，用于暗色主题下提亮品牌色
function mixWithWhite(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#e4e4e7";
  const n = parseInt(m[1], 16);
  const ch = (shift: number) => {
    const v = (n >> shift) & 255;
    return Math.round(v + (255 - v) * amount);
  };
  return `#${[ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export type { Locale };
