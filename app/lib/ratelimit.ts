import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type LimitVerdict =
  | { kind: "allow" }
  | { kind: "skip"; reason: "not_configured" | "fail_open"; detail?: string }
  | {
      kind: "deny";
      scope: "ip" | "global";
      reset: number;
      remaining: number;
    };

let cached: {
  perIp: Ratelimit;
  global: Ratelimit;
} | null = null;

function getLimiters() {
  if (cached) return cached;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;

  const redis = new Redis({ url, token });
  cached = {
    perIp: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "1 h"),
      prefix: "titulia:ip",
      analytics: false,
    }),
    global: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(100, "1 h"),
      prefix: "titulia:global",
      analytics: false,
    }),
  };
  return cached;
}

export async function checkLimits(ip: string): Promise<LimitVerdict> {
  const limiters = getLimiters();
  if (!limiters) {
    return { kind: "skip", reason: "not_configured" };
  }

  try {
    const ipResult = await limiters.perIp.limit(ip);
    if (!ipResult.success) {
      return {
        kind: "deny",
        scope: "ip",
        reset: ipResult.reset,
        remaining: ipResult.remaining,
      };
    }
    const globalResult = await limiters.global.limit("all");
    if (!globalResult.success) {
      return {
        kind: "deny",
        scope: "global",
        reset: globalResult.reset,
        remaining: globalResult.remaining,
      };
    }
    return { kind: "allow" };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.warn("[ratelimit] Upstash error — fail-open", detail);
    return { kind: "skip", reason: "fail_open", detail };
  }
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}
