// What the next message costs in a session whose prompt cache expired: the
// whole conversation is written to the cache again before the answer (BL-35;
// 17.12: such rewrites after a pause of over an hour were 11 % of the owner's
// weekly limit). Said under the prompt, before the message is sent.
//
// `/clear` is what costs less, not a command that sums the session up: that one
// is a message too, and pays for the same rewrite first.

import type { ColdCache } from '../types'
import { fmtPct, fmtTokens } from './pace'
import type { Words } from './words'

// A rewrite smaller than this goes unsaid: a fresh session already holds tens
// of thousands of tokens.
export const COLD_FROM = 100_000

// Dollars per million tokens written to a one-hour cache, by model family, at
// the prices of the fifth generation (twice the input price; checked 22.12 for
// Opus 5.6 and Sonnet 5.6). Another generation has other prices: not priced.
const WRITE_1H = { opus: 8, fable: 16, sonnet: 4, haiku: 0.2 } as const
// A five-minute cache is written at 1.25 of the input price, not twice.
const WRITE_5M = 1.25 / 2

// The weekly limit does not weigh every dollar alike: K, dollars a point, is
// measured over all the spend, and half of that is cache reads, which hardly
// count. A dollar written to the cache weighs more than the average one
// (scripts/limit-weights.py: 14.1 dollars a point, 7.6 on Fable, against 28.75
// over everything).
const K_SHARE = 14.1 / 28.75
const K_SHARE_FABLE = 7.6 / 28.75

export function coldOf(cache: { expiresAt?: number; ttl: '5m' | '1h'; recacheTokens?: number } | undefined, model: string | undefined): ColdCache | null {
  if (cache?.expiresAt === undefined || cache.recacheTokens === undefined) return null
  return { expiresAt: cache.expiresAt, tokens: cache.recacheTokens, ttl: cache.ttl, ...(model === undefined ? {} : { model }) }
}

// The rewrite in points of the weekly limit. `k`: dollars a point at the usual
// count; `weight`: the share of use that counts now (offers.ts). Undefined
// before K is measured, off a subscription, and for a model with no price here.
export function rewritePoints(c: ColdCache, k: number | null, weight: number): number | undefined {
  const family = /(opus|fable|sonnet|haiku)-5(?!\d)/i.exec(c.model ?? '')?.[1]?.toLowerCase() as keyof typeof WRITE_1H | undefined
  if (family === undefined || k === null || k <= 0) return undefined
  const usd = (c.tokens / 1e6) * WRITE_1H[family] * (c.ttl === '5m' ? WRITE_5M : 1)
  return (usd * weight) / (k * (family === 'fable' ? K_SHARE_FABLE : K_SHARE))
}

// The hint's words, or nothing while the cache is warm or the rewrite is small.
// A share that would read as 0 is left out. `room`: the columns left for it; the
// terminal cuts the tail, and at 80 columns the cut took the price and the way
// out (24.12), so the longest form that fits goes, the shortest where none does.
export function coldHint(c: ColdCache | null, now: number, k: number | null, weight: number, w: Words, room = Infinity): string | undefined {
  if (c === null || now < c.expiresAt || c.tokens < COLD_FROM) return undefined
  const points = rewritePoints(c, k, weight)
  const tokens = fmtTokens(c.tokens, w)
  const forms = [w.hintCold(tokens, points === undefined || points < 0.05 ? undefined : fmtPct(points, w)), w.hintColdShort(tokens), w.hintColdLeast(tokens)]
  return forms.find(f => [...f].length <= room) ?? forms.at(-1)
}
