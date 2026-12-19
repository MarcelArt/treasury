import type { GoldPriceSnapshot } from './types'

/** Snapshots younger than this many days are all kept; older ones keep one per WIB day. */
export const HISTORY_DETAIL_DAYS = 35

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** The calendar day of `iso` in Asia/Jakarta (UTC+7, no daylight saving), as `YYYY-MM-DD`. */
export function wibDay(iso: string): string {
  return new Date(Date.parse(iso) + WIB_OFFSET_MS).toISOString().slice(0, 10)
}

/**
 * Thins an ascending list of snapshots for the history chart: every snapshot
 * from the last `detailDays` days, and before that only the last snapshot of
 * each WIB day. The result stays ascending by `retrievedAt`.
 */
export function downsampleHistory(
  snapshots: readonly GoldPriceSnapshot[],
  now: Date,
  detailDays: number = HISTORY_DETAIL_DAYS,
): GoldPriceSnapshot[] {
  const detailSince = now.getTime() - detailDays * DAY_MS
  const result: GoldPriceSnapshot[] = []
  for (let i = 0; i < snapshots.length; i++) {
    const snapshot = snapshots[i]
    const next = snapshots[i + 1]
    const recent = Date.parse(snapshot.retrievedAt) >= detailSince
    const lastOfDay = !next || wibDay(next.retrievedAt) !== wibDay(snapshot.retrievedAt)
    if (recent || lastOfDay) result.push(snapshot)
  }
  return result
}
