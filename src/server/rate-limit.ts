import "server-only";
import { db } from "./db";

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until the window resets */
  retryAfter: number;
}

/**
 * Fixed-window counter stored in MySQL, so limits hold across restarts and multiple app processes.
 * One atomic upsert per call: a new or expired window starts at 1, otherwise the counter goes up.
 */
export async function hit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const safeKey = key.slice(0, 191);
  await db.$executeRaw`
    INSERT INTO rate_limits (\`key\`, hits, reset_at, created_at, updated_at)
    VALUES (${safeKey}, 1, DATE_ADD(NOW(), INTERVAL ${windowSeconds} SECOND), NOW(), NOW())
    ON DUPLICATE KEY UPDATE
      hits = IF(reset_at <= NOW(), 1, hits + 1),
      reset_at = IF(reset_at <= NOW(), DATE_ADD(NOW(), INTERVAL ${windowSeconds} SECOND), reset_at),
      updated_at = NOW()`;
  const row = await db.rateLimit.findUnique({ where: { key: safeKey }, select: { hits: true, resetAt: true } });
  const hits = row?.hits ?? 1;
  const retryAfter = row ? Math.max(0, Math.ceil((row.resetAt.getTime() - Date.now()) / 1000)) : windowSeconds;
  return { ok: hits <= limit, remaining: Math.max(0, limit - hits), retryAfter };
}

/** Reads a counter without increasing it. */
export async function peek(key: string, limit: number) {
  const row = await db.rateLimit.findUnique({ where: { key: key.slice(0, 191) } });
  if (!row || row.resetAt.getTime() <= Date.now()) return { ok: true, retryAfter: 0 };
  return { ok: row.hits < limit, retryAfter: Math.ceil((row.resetAt.getTime() - Date.now()) / 1000) };
}

export async function clear(key: string) {
  await db.rateLimit.deleteMany({ where: { key: key.slice(0, 191) } });
}

/** Deletes expired windows; called opportunistically so the table stays small. */
export async function pruneRateLimits() {
  await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
}

export function waitMessage(seconds: number) {
  const minutes = Math.ceil(seconds / 60);
  return minutes > 1 ? `تعداد درخواست‌ها بیش از حد مجاز است. لطفاً ${minutes.toLocaleString("fa-IR")} دقیقه‌ی دیگر دوباره تلاش کنید.` : "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.";
}
