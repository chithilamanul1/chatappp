import { getRateLimitsCollection, hashKeyForStorage } from "./mongodb";
import { rateLimit, resetRateLimit } from "./security";

export async function rateLimitPersistent(
  key: string,
  options: { maxAttempts: number; windowMs: number; lockoutMs?: number }
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  // Always apply fast in-memory check too
  const memResult = rateLimit(key, options);
  if (!memResult.allowed) {
    return memResult;
  }

  try {
    const col = await getRateLimitsCollection();
    const id = hashKeyForStorage(key);
    const now = Date.now();
    const existing = await col.findOne({ _id: id });

    if (existing?.lockedUntil && new Date(existing.lockedUntil).getTime() > now) {
      return {
        allowed: false,
        retryAfterSec: Math.ceil((new Date(existing.lockedUntil).getTime() - now) / 1000),
      };
    }

    if (!existing || new Date(existing.resetAt).getTime() <= now) {
      const resetAt = new Date(now + options.windowMs);
      await col.updateOne(
        { _id: id },
        {
          $set: {
            count: 1,
            resetAt,
            lockedUntil: null,
            expiresAt: new Date(now + Math.max(options.windowMs, options.lockoutMs || 0) + 60_000),
          },
        },
        { upsert: true }
      );
      return { allowed: true, retryAfterSec: 0 };
    }

    const nextCount = existing.count + 1;
    if (nextCount > options.maxAttempts) {
      const lockMs = options.lockoutMs || new Date(existing.resetAt).getTime() - now;
      const lockedUntil = options.lockoutMs ? new Date(now + options.lockoutMs) : null;
      await col.updateOne(
        { _id: id },
        {
          $set: {
            count: nextCount,
            lockedUntil,
            expiresAt: new Date(now + Math.max(lockMs, 60_000) + 60_000),
          },
        }
      );
      return { allowed: false, retryAfterSec: Math.ceil(lockMs / 1000) };
    }

    await col.updateOne({ _id: id }, { $set: { count: nextCount } });
    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return memResult;
  }
}

export async function resetRateLimitPersistent(key: string): Promise<void> {
  resetRateLimit(key);
  try {
    const col = await getRateLimitsCollection();
    await col.deleteOne({ _id: hashKeyForStorage(key) });
  } catch {
    // Ignore transient cleanup failure
  }
}
