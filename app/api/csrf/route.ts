import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { ensureCsrfCookie } from "@/lib/csrf";

// 客户端上传前先来这里拿 token（顺便种 cookie）
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const token = await ensureCsrfCookie();
  return NextResponse.json({ token });
}
