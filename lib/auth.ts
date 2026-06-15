import crypto from "crypto";

// Cookie that marks a logged-in dashboard session.
export const COOKIE_NAME = "gh_alert_session";

function dashboardPassword(): string {
  return process.env.DASHBOARD_PASSWORD || "";
}

/**
 * Timing-safe string comparison. Returns false on length mismatch without
 * leaking length via early return timing.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) {
    // Compare against itself so the work is similar, then fail.
    crypto.timingSafeEqual(ab, ab);
    return false;
  }
  return crypto.timingSafeEqual(ab, bb);
}

/**
 * Opaque session token derived from the dashboard password. It can't be forged
 * without knowing the password, so a valid cookie proves the user logged in.
 */
export function makeSessionToken(): string {
  return crypto
    .createHmac("sha256", dashboardPassword())
    .update("dashboard-authenticated-v1")
    .digest("hex");
}

export function isValidSession(token: string | undefined): boolean {
  if (!token || !dashboardPassword()) return false;
  return constantTimeEqual(token, makeSessionToken());
}
