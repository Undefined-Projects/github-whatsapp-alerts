import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { isValidSession, COOKIE_NAME } from "@/lib/auth";
import { getNumbers, normalizeNumber } from "@/lib/redis";
import { sendTemplate } from "@/lib/whatsapp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Debug helper. Hit this in the browser WHILE logged into /dashboard:
 *   /api/test                       -> show config + saved numbers (sends nothing)
 *   /api/test?to=5216141234567      -> send a sample alert to one number
 *   /api/test?to=all                -> send a sample alert to every saved number
 *
 * The cookie is sent automatically by the browser. For curl, append
 *   &key=YOUR_DASHBOARD_PASSWORD
 * The response includes WhatsApp's raw reply so any error code is visible.
 */
export async function GET(req: NextRequest) {
  const cookieOk = isValidSession(cookies().get(COOKIE_NAME)?.value);
  const key = req.nextUrl.searchParams.get("key");
  const keyOk =
    !!process.env.DASHBOARD_PASSWORD && key === process.env.DASHBOARD_PASSWORD;

  if (!cookieOk && !keyOk) {
    return NextResponse.json(
      {
        error:
          "Unauthorized. Open /dashboard and sign in first, then visit this URL in the same browser — or append &key=YOUR_DASHBOARD_PASSWORD.",
      },
      { status: 401 }
    );
  }

  // What the server can see (presence only — never the secret values).
  const config = {
    WHATSAPP_TOKEN_set: !!process.env.WHATSAPP_TOKEN,
    WHATSAPP_PHONE_NUMBER_ID: process.env.WHATSAPP_PHONE_NUMBER_ID || null,
    WHATSAPP_TEMPLATE_NAME: process.env.WHATSAPP_TEMPLATE_NAME || null,
    WHATSAPP_TEMPLATE_LANG: process.env.WHATSAPP_TEMPLATE_LANG || "en_US (default)",
    WHATSAPP_API_VERSION: process.env.WHATSAPP_API_VERSION || "v21.0 (default)",
    redis_set: !!(
      process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL
    ),
  };

  let savedNumbers: string[] | string = [];
  try {
    savedNumbers = await getNumbers();
  } catch (e) {
    savedNumbers = `ERROR reading Redis: ${String(e)}`;
  }

  const toParam = req.nextUrl.searchParams.get("to");
  let targets: string[] = [];
  if (toParam === "all" && Array.isArray(savedNumbers)) {
    targets = savedNumbers;
  } else if (toParam && toParam !== "all") {
    targets = [normalizeNumber(toParam)];
  }

  if (targets.length === 0) {
    return NextResponse.json({
      config,
      savedNumbers,
      hint: "No message sent. Add ?to=NUMBER (digits only) to test one, or ?to=all for everyone.",
    });
  }

  const sample = {
    repo: "undefinedclub/test-repo",
    author: "debug",
    timestamp: new Date().toLocaleString("es-MX", {
      timeZone: process.env.ALERT_TIMEZONE || "America/Mexico_City",
    }),
    commit: "[main] Test alert from /api/test",
  };

  const results = [];
  for (const t of targets) {
    const r = await sendTemplate(t, sample);
    results.push({ to: t, ...r });
  }

  return NextResponse.json({ config, sample, results });
}
