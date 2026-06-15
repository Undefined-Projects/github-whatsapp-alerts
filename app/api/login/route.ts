import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { constantTimeEqual, makeSessionToken, COOKIE_NAME } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const { password } = await req.json().catch(() => ({}));
  const expected = process.env.DASHBOARD_PASSWORD || "";

  if (!expected) {
    return NextResponse.json(
      { error: "DASHBOARD_PASSWORD is not set on the server." },
      { status: 500 }
    );
  }
  if (!password || !constantTimeEqual(String(password), expected)) {
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  cookies().set(COOKIE_NAME, makeSessionToken(), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
  return NextResponse.json({ ok: true });
}
