import Redis from "ioredis";
import { RateLimiterRedis } from "rate-limiter-flexible";

const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const authRateLimiter = new RateLimiterRedis({
  storeClient: redis,
  keyPrefix: "ratelimit:auth",
  points: 5,
  duration: 60,
});

export class RateLimitExceededError extends Error {
  constructor() {
    super("Too many attempts. Wait a minute and try again.");
    this.name = "RateLimitExceededError";
  }
}

export async function enforceAuthRateLimit(key: string): Promise<void> {
  try {
    await authRateLimiter.consume(key);
  } catch {
    throw new RateLimitExceededError();
  }
}
