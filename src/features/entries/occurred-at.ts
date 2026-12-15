/**
 * Conversions between stored times (ISO-8601 UTC) and the value of an
 * `<input type="datetime-local">`, which is in the device's own time zone
 * and has minutes but no seconds.
 */

const pad = (n: number, width = 2) => String(n).padStart(width, '0')

/** '2026-12-12T03:04:00.000Z' (TZ=Asia/Jakarta) → '2026-12-12T10:04'. */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** '2026-12-12T10:04' (TZ=Asia/Jakarta) → '2026-12-12T03:04:00.000Z'; '' or anything malformed → null. */
export function fromLocalInputValue(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value)
  if (!match) return null
  const [year, month, day, hour, minute, second] = match.slice(1).map((part) => Number(part ?? 0))
  const d = new Date(2000, 0, 1, hour, minute, second)
  // setFullYear, not the constructor: `new Date(99, …)` would mean 1999.
  d.setFullYear(year, month - 1, day)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** The local calendar day of a stored time, '2026-12-12'; entry lists group by it. */
export function localDayKey(iso: string): string {
  return toLocalInputValue(iso).slice(0, 10)
}
