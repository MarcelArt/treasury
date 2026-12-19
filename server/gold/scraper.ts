import * as cheerio from 'cheerio'
import type { GoldPriceSnapshot, GoldPriceTable } from './types'

export const DEFAULT_GOLD_PRICE_SOURCE_URL = 'https://harga-emas.org'

export interface ScrapedBrandPrices {
  jual: GoldPriceTable
  beli: GoldPriceTable
}

function parseIdrInteger(raw: string): number {
  const cleaned = raw
    .trim()
    .replace(/^Rp\s*/i, '')
    .replace(/\./g, '')
  if (!/^\d+$/.test(cleaned)) return Number.NaN
  const value = Number.parseInt(cleaned, 10)
  return Number.isSafeInteger(value) && value > 0 ? value : Number.NaN
}

export function scrapeUbsGoldPrices(html: string): ScrapedBrandPrices {
  const $ = cheerio.load(html)
  const result: ScrapedBrandPrices = { jual: {}, beli: {} }

  const goldTable = $('table').filter((_, table) => {
    const headers = $(table).find('th span, th')
    const headerTexts = headers.map((_, th) => $(th).text().trim()).get()
    return (
      headerTexts.includes('Satuan') &&
      headerTexts.includes('Jual') &&
      headerTexts.includes('Beli')
    )
  })

  if (goldTable.length === 0) {
    throw new Error('UBS gold table not found')
  }

  goldTable.find('tbody tr').each((_, row) => {
    const cols = $(row).find('td')
    if (cols.length < 3) return

    const unit = $(cols[0]).text().trim()
    if (!unit) return

    const jualNum = parseIdrInteger($(cols[1]).text())
    const beliNum = parseIdrInteger($(cols[2]).text())
    if (Number.isNaN(jualNum) || Number.isNaN(beliNum)) return

    result.jual[unit] = jualNum
    result.beli[unit] = beliNum
  })

  if (Object.keys(result.jual).length === 0 || Object.keys(result.beli).length === 0) {
    throw new Error('UBS gold table contains no valid price rows')
  }

  return result
}

export function scrapeAntamGoldPrices(html: string): ScrapedBrandPrices {
  const $ = cheerio.load(html)
  const result: ScrapedBrandPrices = { jual: {}, beli: {} }

  const goldTable = $('table').filter((_, table) => {
    const headers = $(table).find('th span, th')
    const headerTexts = headers.map((_, th) => $(th).text().trim()).get()
    return headerTexts.includes('Satuan') && headerTexts.includes('Antam')
  })

  if (goldTable.length === 0) {
    throw new Error('Antam gold table not found')
  }

  const buybackSpanText = goldTable.find('span:contains("Harga pembelian kembali")').text()
  const buybackMatch =
    buybackSpanText.match(/Rp\s*([\d.]+)/i) ??
    goldTable.text().match(/Harga pembelian kembali[^0-9]*Rp\s*([\d.]+)/i)
  const parsedBuyback = buybackMatch?.[1] ? parseIdrInteger(buybackMatch[1]) : Number.NaN
  const buybackPrice = Number.isNaN(parsedBuyback) ? 0 : parsedBuyback

  goldTable.find('tbody tr').each((_, row) => {
    const cols = $(row).find('td')
    if (cols.length < 2) return

    const unit = $(cols[0]).text().trim()
    const weight = Number.parseFloat(unit)
    if (!unit || Number.isNaN(weight) || weight <= 0) return

    const jualNum = parseIdrInteger($(cols[1]).text())
    if (Number.isNaN(jualNum)) return

    result.jual[unit] = jualNum
    result.beli[unit] = buybackPrice === 0 ? jualNum : Math.round(weight * buybackPrice)
  })

  if (Object.keys(result.jual).length === 0 || Object.keys(result.beli).length === 0) {
    throw new Error('Antam gold table contains no valid price rows')
  }

  return result
}

function parseWeightGrams(raw: string): number {
  const trimmed = raw.trim()
  if (!/^\d+(?:[.,]\d+)?$/.test(trimmed)) return Number.NaN
  const value = Number.parseFloat(trimmed.replace(',', '.'))
  return Number.isFinite(value) && value > 0 ? value : Number.NaN
}

function formatWeightKey(weightGrams: number): string {
  return Number(weightGrams.toFixed(4)).toString()
}

function getReferencePerGramPrice(prices: ScrapedBrandPrices): number | null {
  const exact1g = prices.beli['1']
  if (typeof exact1g === 'number' && Number.isFinite(exact1g) && exact1g > 0) {
    return exact1g
  }

  let bestWeight = 0
  let bestPerGram: number | null = null
  for (const [unit, beliNum] of Object.entries(prices.beli)) {
    const weight = parseWeightGrams(unit)
    if (Number.isNaN(weight) || !Number.isFinite(beliNum) || beliNum <= 0) continue
    if (weight > bestWeight) {
      bestWeight = weight
      bestPerGram = beliNum / weight
    }
  }
  if (bestPerGram !== null) return bestPerGram

  const jual1g = prices.jual['1']
  return typeof jual1g === 'number' && Number.isFinite(jual1g) && jual1g > 0 ? jual1g : null
}

/**
 * Detects whether harga-emas.org stripped the decimal separator from a UBS gram
 * weight (e.g. `0.1 → 1`, `0.25 → 25`, `1.0 → 10`, `100.0 → 1000`) by comparing
 * the row's implied buyback-per-gram against Antam's 1g buyback reference.
 * Returns `1` when weights are normal, `10`/`100` when shifted, or `null` for
 * implausible values.
 */
function detectDecimalStripFactor(
  perGramPrice: number,
  referencePerGram: number,
): 1 | 10 | 100 | null {
  const ratio = perGramPrice / referencePerGram
  if (ratio >= 0.5 && ratio <= 2.0) return 1
  if (ratio >= 0.05 && ratio <= 0.2) return 10
  if (ratio >= 0.005 && ratio <= 0.02) return 100
  return null
}

export function normalizeUbsWeights(
  ubs: ScrapedBrandPrices,
  referencePerGram: number | null,
): ScrapedBrandPrices {
  if (referencePerGram === null || !Number.isFinite(referencePerGram) || referencePerGram <= 0) {
    return ubs
  }

  const jual: GoldPriceTable = {}
  const beli: GoldPriceTable = {}
  const unshiftedKeys = new Set<string>()

  for (const [unit, beliNum] of Object.entries(ubs.beli)) {
    const rawWeight = parseWeightGrams(unit)
    const jualNum = ubs.jual[unit]
    if (Number.isNaN(rawWeight) || jualNum === undefined) continue

    const factor = detectDecimalStripFactor(beliNum / rawWeight, referencePerGram)
    if (factor === null) continue

    const key = formatWeightKey(rawWeight / factor)
    if (factor === 1) {
      unshiftedKeys.add(key)
      jual[key] = jualNum
      beli[key] = beliNum
    } else if (!unshiftedKeys.has(key)) {
      jual[key] = jualNum
      beli[key] = beliNum
    }
  }

  if (Object.keys(jual).length === 0 || Object.keys(beli).length === 0) {
    throw new Error('UBS gold table contains no valid price rows after weight normalization')
  }

  return { jual, beli }
}

export function parseGoldPriceSnapshot(
  html: string,
  source: string,
  retrievedAt: string,
): Omit<GoldPriceSnapshot, 'id'> {
  const antam = scrapeAntamGoldPrices(html)
  const ubs = normalizeUbsWeights(scrapeUbsGoldPrices(html), getReferencePerGramPrice(antam))

  return {
    retrievedAt,
    sources: [source],
    buy: {
      antam: antam.jual,
      ubs: ubs.jual,
    },
    buyBack: {
      antam: antam.beli,
      ubs: ubs.beli,
    },
  }
}

export async function fetchHargaEmasOrg(
  sourceUrl = DEFAULT_GOLD_PRICE_SOURCE_URL,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const response = await fetchImpl(sourceUrl, {
    headers: {
      'user-agent': 'TreasuryGoldPriceBot/1.0 (+https://github.com/marcelaritonang/treasury)',
    },
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) {
    throw new Error(`Failed to fetch ${sourceUrl}: HTTP ${response.status}`)
  }
  return await response.text()
}
