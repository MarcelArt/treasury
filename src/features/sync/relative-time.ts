import { useEffect, useState } from 'react'

const UNITS: ReadonlyArray<readonly [Intl.RelativeTimeFormatUnit, number]> = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

/**
 * "5 min. ago" (short) or "5 minutes ago" (long), in whole minutes, hours or
 * days. `null` under a minute, or when the time is in the future (another
 * device's clock); the caller says "just now" then.
 */
export function formatAgo(iso: string, now: number, locale: string, style: 'short' | 'long'): string | null {
  const ms = now - Date.parse(iso)
  if (!(ms >= 60_000)) return null
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style })
  for (const [unit, size] of UNITS) {
    if (ms >= size) return format.format(-Math.floor(ms / size), unit)
  }
  return null
}

/** The current time, refreshed every `everyMs`, so relative times stay true. */
export function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}
