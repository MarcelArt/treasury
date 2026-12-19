import type { GoldBrand } from '#/lib/gold/types'
import type { Messages } from '#/lib/i18n/messages.en'

/** U+2212, so negative percentages align with "+" in tabular figures. */
const MINUS = '−'

const weightFormatters = new Map<string, Intl.NumberFormat>()
const percentFormatters = new Map<string, Intl.NumberFormat>()
const dateTimeFormatters = new Map<string, Intl.DateTimeFormat>()

function getWeightFormatter(intlLocale: string): Intl.NumberFormat {
  let formatter = weightFormatters.get(intlLocale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    })
    weightFormatters.set(intlLocale, formatter)
  }
  return formatter
}

function getPercentFormatter(intlLocale: string): Intl.NumberFormat {
  let formatter = percentFormatters.get(intlLocale)
  if (!formatter) {
    formatter = new Intl.NumberFormat(intlLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    percentFormatters.set(intlLocale, formatter)
  }
  return formatter
}

function getDateTimeFormatter(intlLocale: string): Intl.DateTimeFormat {
  let formatter = dateTimeFormatters.get(intlLocale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(intlLocale, {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    dateTimeFormatters.set(intlLocale, formatter)
  }
  return formatter
}

/** Formats a gram weight according to locale, e.g. `6.5 g` (en-US) or `6,5 g` (id-ID). */
export function formatWeightGrams(weightGrams: number, intlLocale: string): string {
  return `${getWeightFormatter(intlLocale).format(weightGrams)} g`
}

/** Formats a signed profit/loss percentage, e.g. `+5.33%`, `−2.10%`, or `0.00%`. */
export function formatProfitPercent(percent: number, intlLocale: string): string {
  const prefix = percent > 0 ? '+' : percent < 0 ? MINUS : ''
  return `${prefix}${getPercentFormatter(intlLocale).format(Math.abs(percent))}%`
}

/** Formats an unsigned buy/buyback spread percentage, e.g. `5.88%`. */
export function formatSpreadPercent(percent: number, intlLocale: string): string {
  return `${getPercentFormatter(intlLocale).format(Math.abs(percent))}%`
}

/** Formats an ISO timestamp for gold prices and purchase dates. */
export function formatGoldDateTime(iso: string, intlLocale: string): string {
  return getDateTimeFormatter(intlLocale).format(new Date(iso))
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>()

/** Formats an ISO timestamp as a date only, e.g. `Sep 20, 2026` (en-US) or `20 Sep 2026` (id-ID). */
export function formatGoldDate(iso: string, intlLocale: string): string {
  let formatter = dateFormatters.get(intlLocale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short', year: 'numeric' })
    dateFormatters.set(intlLocale, formatter)
  }
  return formatter.format(new Date(iso))
}

/** Localized display label for a gold brand. */
export function goldBrandLabel(brand: GoldBrand, m: Messages): string {
  return brand === 'antam' ? m.gold.antam : m.gold.ubs
}
