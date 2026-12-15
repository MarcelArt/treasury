/**
 * The amount typed on the in-app keypad, kept as plain locale text: digits
 * plus at most one locale decimal character, never group separators
 * ("1250000,5" in id-ID, "1250000.5" in en-US). That is what step 04's
 * `parseAmount` reads and `formatAmountForInput` writes, so the money rules
 * stay in one place. Pure, no React.
 */
export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | 'decimal' | 'backspace'

/** `MAX_AMOUNT` is just under 10¹² units, so 12 integer digits always fit. */
const MAX_WHOLE_DIGITS = 12
const MAX_FRACTION_DIGITS = 2

const decimalCache = new Map<string, string>()

/** ',' for id-ID, '.' for en-US. */
export function decimalChar(intlLocale: string): string {
  let found = decimalCache.get(intlLocale)
  if (found === undefined) {
    found = new Intl.NumberFormat(intlLocale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
    decimalCache.set(intlLocale, found)
  }
  return found
}

function split(text: string, decimal: string): { whole: string; fraction: string | undefined } {
  const at = text.indexOf(decimal)
  return at === -1 ? { whole: text, fraction: undefined } : { whole: text.slice(0, at), fraction: text.slice(at + 1) }
}

/**
 * The text after pressing `key`. A key that would break a rule is ignored:
 * no leading zeros, one decimal, two digits after it, 12 before it.
 */
export function applyKey(text: string, key: KeypadKey, decimal: string): string {
  if (key === 'backspace') {
    const next = text.slice(0, -1)
    // "0," came from pressing the decimal key on empty text; its "0" goes with it.
    return next === '0' ? '' : next
  }
  const { whole, fraction } = split(text, decimal)
  if (key === 'decimal') {
    if (fraction !== undefined) return text
    return (whole === '' ? '0' : whole) + decimal
  }
  if (fraction !== undefined) {
    return fraction.length + key.length > MAX_FRACTION_DIGITS ? text : text + key
  }
  if (whole === '' || whole === '0') {
    // A zero before the decimal is never typed: "0" and "000" leave it as is.
    return key === '0' || key === '000' ? text : key
  }
  return whole.length + key.length > MAX_WHOLE_DIGITS ? text : text + key
}

const formatterCache = new Map<string, Intl.NumberFormat>()

function wholeFormatter(currency: string, intlLocale: string): Intl.NumberFormat {
  const key = `${intlLocale}|${currency}`
  let formatter = formatterCache.get(key)
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    })
    formatterCache.set(key, formatter)
  }
  return formatter
}

const isNumberPart = (part: Intl.NumberFormatPart | undefined) => part?.type === 'integer' || part?.type === 'group'

/**
 * The readout text: the integer part grouped by `Intl`, then whatever has
 * been typed after the decimal (a trailing separator included), with the
 * currency symbol where the locale puts it. "1250000,5", IDR, id-ID →
 * "Rp 1.250.000,5"; "12.", USD, en-US → "$12."; "", IDR, en-US → "IDR 0".
 * `Intl` may put U+00A0 between the symbol and the number.
 */
export function formatTypedAmount(text: string, currency: string, intlLocale: string): string {
  const decimal = decimalChar(intlLocale)
  const { whole, fraction } = split(text, decimal)
  const parts = wholeFormatter(currency, intlLocale).formatToParts(Number(whole) || 0)
  let out = ''
  parts.forEach((part, i) => {
    out += part.value
    if (fraction !== undefined && isNumberPart(part) && !isNumberPart(parts[i + 1])) out += decimal + fraction
  })
  return out
}
