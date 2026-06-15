import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getNumbers, addNumber, removeNumber, normalizeNumber } from "@/lib/redis";
import { isValidSession, COOKIE_NAME } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authed(): boolean {
  return isValidSession(cookies().get(COOKIE_NAME)?.value);
}

export async function GET() {
  if (!authed()) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ numbers: await getNumbers() });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!authed()) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { number } = await req.json().catch(() => ({}));
  const n = normalizeNumber(number || "");
  if (n.length < 8 || n.length > 15) {
    return NextResponse.json(
      {
        error:
          "Enter the full number with country code, digits only. Example: 5216141234567",
      },
      { status: 400 }
    );
  }
  try {
    await addNumber(n);
    return NextResponse.json({ numbers: await getNumbers() });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!authed()) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { number } = await req.json().catch(() => ({}));
  try {
    await removeNumber(number || "");
    return NextResponse.json({ numbers: await getNumbers() });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
