import { AppError } from './errors'

interface Bucket { timestamps: number[] }

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, Bucket>()

  check(key: string, limit: number, windowMs: number, now = Date.now()) {
    const bucket = this.buckets.get(key) ?? { timestamps: [] }
    bucket.timestamps = bucket.timestamps.filter((value) => now - value < windowMs)
    if (bucket.timestamps.length >= limit) {
      throw new AppError('RATE_LIMITED', '操作过于频繁，请稍后再试', 429)
    }
    bucket.timestamps.push(now)
    this.buckets.set(key, bucket)
  }
}
