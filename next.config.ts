import type { NextConfig } from "next";

// 反向代理后，浏览器带来的 Origin 可能和回源 Host 不一样。
// 需要放行时，用逗号分隔的域名列表配置 SERVER_ACTION_ORIGINS。
const allowedOrigins = (process.env.SERVER_ACTION_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  output: "standalone",
  // 本地可以并行起多个 dev server：用 NEXT_DIST_DIR 分开构建目录，默认仍是 .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    serverActions: allowedOrigins.length ? { allowedOrigins } : {},
  },
};

export default nextConfig;
