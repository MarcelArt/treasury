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

export function parseGoldPriceSnapshot(
  html: string,
  source: string,
  retrievedAt: string,
): Omit<GoldPriceSnapshot, 'id'> {
  const ubs = scrapeUbsGoldPrices(html)
  const antam = scrapeAntamGoldPrices(html)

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
