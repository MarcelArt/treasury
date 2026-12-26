/**
 * Amounts are whole hundredths in every currency (ADR-0003). Arithmetic on
 * typed input is integer or string only; floating point is used only to hand
 * a value to `Intl` for display.
 */

/** Hundredths: just under 1 trillion units. */
export const MAX_AMOUNT = 99_999_999_999_999

const MAX_AMOUNT_BIG = BigInt(MAX_AMOUNT)

interface Separators {
  group: string
  decimal: string
}

const separatorCache = new Map<string, Separators>()

function separators(intlLocale: string): Separators {
  let found = separatorCache.get(intlLocale)
  if (!found) {
    const parts = new Intl.NumberFormat(intlLocale).formatToParts(12345.6)
    found = {
      group: parts.find((p) => p.type === 'group')?.value ?? ',',
      decimal: parts.find((p) => p.type === 'decimal')?.value ?? '.',
    }
    separatorCache.set(intlLocale, found)
  }
  return found
}

/**
 * "1.250.000,5" (id-ID) or "1,250,000.5" (en-US) → 125000050. Returns null for
 * empty, zero, negative, >2 decimals, non-numeric or > MAX_AMOUNT. Group
 * separators are optional.
 *
 * Where the locale's decimal character is not `.` (id-ID), a lone `.` with
 * exactly 1–2 digits after it is read as a decimal point, for numeric
 * keypads: "12.5" → 1250. Any other `.` there is a group separator:
 * "1.000" → 100000.
 */
export function parseAmount(input: string, intlLocale: string): number | null {
  const { group, decimal } = separators(intlLocale)
  let text = input.trim()

  if (decimal !== '.' && !text.includes(decimal) && /^[^.]*\.\d{1,2}$/.test(text)) {
    text = text.replace('.', decimal)
  }

  text = text.split(group).join('')
  // Locales that group with a (non-breaking) space also accept a typed space.
  if (/\s/.test(group)) text = text.replace(/\s/g, '')

  const parts = text.split(decimal)
  if (parts.length > 2) return null
  const [whole, fraction = ''] = parts
  if (!/^\d+$/.test(whole)) return null
  if (parts.length === 2 && !/^\d{1,2}$/.test(fraction)) return null

  const hundredths = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'))
  if (hundredths <= 0n || hundredths > MAX_AMOUNT_BIG) return null
  return Number(hundredths)
}

/**
 * A balance as typed. Unlike an amount it may be zero or negative:
 * "0" → 0, "-1.250,5" (id-ID) → -125050. Otherwise read like `parseAmount`;
 * null when it is not a number.
 */
export function parseBalance(input: string, intlLocale: string): number | null {
  let text = input.trim()
  let sign = 1
  if (/^[-−]/.test(text)) {
    sign = -1
    text = text.slice(1).trimStart()
  }
  if (/^[0.,\s]+$/.test(text) && text.includes('0')) return 0
  const amount = parseAmount(text, intlLocale)
  return amount === null ? null : sign * amount
}

const formatterCache = new Map<string, Intl.NumberFormat>()

function currencyFormatter(hundredths: number, currency: string, intlLocale: string): Intl.NumberFormat {
  const hasCents = hundredths % 100 !== 0
  const key = `${intlLocale}|${currency}|${hasCents}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency,
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: hasCents ? 2 : 0,
    })
    formatterCache.set(key, formatter)
  }
  return formatter
}

/**
 * 125000050, "IDR", "id-ID" → "Rp 1.250.000,50"; 100000000 → "Rp 1.000.000"
 * (the fraction is hidden when it is zero). `Intl` puts U+00A0 between the
 * symbol and the number in some locales.
 */
export function formatAmount(hundredths: number, currency: string, intlLocale: string): string {
  return currencyFormatter(hundredths, currency, intlLocale).format(hundredths / 100)
}

/**
 * `formatAmount` of the absolute value, split for large readouts that show the
 * symbol apart from the number: 125000000, "IDR", "en-US" →
 * `{ symbol: "IDR ", number: "1,250,000" }`. The symbol keeps the space
 * `Intl` puts after it, so `symbol + number` reads like `formatAmount`.
 */
export function formatAmountParts(
  hundredths: number,
  currency: string,
  intlLocale: string,
): { symbol: string; number: string } {
  const abs = Math.abs(hundredths)
  let symbol = ''
  let number = ''
  for (const part of currencyFormatter(abs, currency, intlLocale).formatToParts(abs / 100)) {
    if (part.type === 'currency' || (part.type === 'literal' && part.value.trim() === '')) symbol += part.value
    else number += part.value
  }
  return { symbol, number }
}

/**
 * The value for pre-filling an edit field, without currency symbol or group
 * separators: 125000050 → "1250000,50" (id-ID) / "1250000.50" (en-US);
 * 100000 → "1000". `parseAmount` reads it back unchanged.
 */
export function formatAmountForInput(hundredths: number, intlLocale: string): string {
  const sign = hundredths < 0 ? '-' : ''
  const abs = Math.abs(hundredths)
  const fraction = abs % 100
  const whole = (abs - fraction) / 100
  if (fraction === 0) return `${sign}${whole}`
  return `${sign}${whole}${separators(intlLocale).decimal}${String(fraction).padStart(2, '0')}`
}
