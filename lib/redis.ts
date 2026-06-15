import { Redis } from "@upstash/redis";

// Set of recipient phone numbers (E.164 digits only, no "+").
const NUMBERS_KEY = "alert:numbers";

let _redis: Redis | null = null;

/**
 * Lazily build the Redis client so the module can be imported during build
 * without the env vars present. Supports both the Upstash-native variable
 * names and Vercel's legacy KV_* names.
 */
function client(): Redis {
  if (_redis) return _redis;
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) {
    throw new Error(
      "Upstash Redis is not configured. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN."
    );
  }
  _redis = new Redis({ url, token });
  return _redis;
}

/** Keep only digits, e.g. "+52 (614) 123-4567" -> "525614123456". */
export function normalizeNumber(input: string): string {
  return String(input || "").replace(/\D/g, "");
}

export async function getNumbers(): Promise<string[]> {
  const members = await client().smembers(NUMBERS_KEY);
  return (members as string[]).map(String).sort();
}

export async function addNumber(input: string): Promise<void> {
  const n = normalizeNumber(input);
  if (n) await client().sadd(NUMBERS_KEY, n);
}

export async function removeNumber(input: string): Promise<void> {
  const n = normalizeNumber(input);
  if (n) await client().srem(NUMBERS_KEY, n);
}
