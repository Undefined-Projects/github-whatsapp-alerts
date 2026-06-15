import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { formatFields } from "@/lib/format";
import { sendTemplate } from "@/lib/whatsapp";
import { getNumbers } from "@/lib/redis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Event types to silently drop (no alert). "ping" is always handled separately.
// Add noisy ones here if you ever want to mute them, e.g. "status", "check_run".
const IGNORED_EVENTS = new Set<string>([]);

function verifySignature(
  raw: string,
  signature: string | null,
  secret: string
): boolean {
  if (!signature || !secret) return false;
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", secret).update(raw, "utf8").digest("hex");
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  // Read the raw body ONCE and use those exact bytes for the HMAC check.
  const raw = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  const secret = process.env.GITHUB_WEBHOOK_SECRET || "";

  if (!verifySignature(raw, signature, secret)) {
    return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  }

  const event = req.headers.get("x-github-event") || "unknown";

  // GitHub's setup test — acknowledge without sending a message.
  if (event === "ping") {
    return NextResponse.json({ ok: true, pong: true });
  }
  if (IGNORED_EVENTS.has(event)) {
    return NextResponse.json({ ok: true, ignored: event });
  }

  let payload: any;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const fields = formatFields(event, payload);

  let numbers: string[] = [];
  try {
    numbers = await getNumbers();
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }

  // Send to everyone in parallel; one failure must not block the others.
  const settled = await Promise.allSettled(
    numbers.map((n) => sendTemplate(n, fields))
  );

  const summary = settled.map((r, i) => ({
    to: numbers[i],
    ok: r.status === "fulfilled" ? r.value.ok : false,
    error:
      r.status === "rejected"
        ? String(r.reason)
        : r.value.ok
        ? undefined
        : r.value.error,
  }));

  return NextResponse.json({
    ok: true,
    event,
    recipients: numbers.length,
    fields,
    summary,
  });
}

// Simple health check.
export async function GET() {
  return NextResponse.json({ ok: true, service: "github-whatsapp-alerts" });
}
