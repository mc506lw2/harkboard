import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// 简单限流：全站每分钟最多记 60 条
const bucket = { at: 0, count: 0 };

// POST /api/client-errors  { kind, message, stack?, path?, ua? }
// 不需要登录（登录页也可能出错），内容只写日志，不进数据库。
export async function POST(req: NextRequest) {
  const now = Date.now();
  if (now - bucket.at > 60_000) {
    bucket.at = now;
    bucket.count = 0;
  }
  bucket.count += 1;
  if (bucket.count > 60) return new NextResponse(null, { status: 429 });

  let data: Partial<{ kind: string; message: string; stack: string; path: string; ua: string }> = {};
  try {
    data = (await req.json()) as typeof data;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  console.error(
    `[client-error] ${data.kind ?? "?"} ${data.path ?? "?"}\n  ${String(data.message ?? "").slice(0, 600)}\n  ${String(data.stack ?? "").slice(0, 1500)}\n  ${String(data.ua ?? "").slice(0, 160)}`,
  );
  return new NextResponse(null, { status: 204 });
}
