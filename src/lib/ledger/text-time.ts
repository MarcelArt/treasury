const dayFormatters = new Map<string, Intl.DateTimeFormat>()

export function deviceTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone
}

/** Calendar day ("YYYY-MM-DD") of an ISO timestamp in `timeZone` (default: device zone). */
export function dayKeyInZone(iso: string, timeZone?: string): string {
  const zone = timeZone ?? deviceTimeZone()
  let formatter = dayFormatters.get(zone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    dayFormatters.set(zone, formatter)
  }
  const parts = formatter.formatToParts(new Date(iso))
  const year = parts.find((p) => p.type === 'year')?.value ?? ''
  const month = parts.find((p) => p.type === 'month')?.value ?? ''
  const day = parts.find((p) => p.type === 'day')?.value ?? ''
  return `${year.padStart(4, '0')}-${month}-${day}`
}

/** Case- and accent-insensitive search folding (NFD + strip diacritics). */
export function foldSearchText(text: string): string {
  return text.normalize('NFD').replace(/[\p{Diacritic}\p{M}]/gu, '').toLowerCase()
}
