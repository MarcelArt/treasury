import { describe, expect, it } from 'vitest'
import { MAX_AMOUNT, formatAmount, formatAmountForInput, formatAmountParts, parseAmount, parseBalance } from './money'

/** Intl puts U+00A0 (no-break space) between the currency and the number. */
const plain = (s: string) => s.replace(/ /g, ' ')

describe('parseAmount (id-ID)', () => {
  it.each([
    ['1.250.000', 125_000_000],
    ['1.250.000,50', 125_000_050],
    ['12.5', 1250], // lone dot + 1–2 digits: a keypad decimal point
    ['0', null],
    ['-5', null],
    ['1,23', 123], // comma is the decimal separator in id-ID
    ['1,999', null], // three decimals
    ['1.000', 100_000], // dot + three digits: a group separator
    ['abc', null],
    ['', null],
    ['1000000000000', null], // above MAX_AMOUNT
    ['999999999999,99', MAX_AMOUNT],
    ['  2.500  ', 250_000],
  ] as const)('%j → %j', (input, expected) => {
    expect(parseAmount(input, 'id-ID')).toBe(expected)
  })
})

describe('parseAmount (en-US)', () => {
  it.each([
    ['1,250,000.5', 125_000_050],
    ['12.345', null],
    ['12.50', 1250],
    ['1000', 100_000],
    ['0.00', null],
    ['1e5', null],
  ] as const)('%j → %j', (input, expected) => {
    expect(parseAmount(input, 'en-US')).toBe(expected)
  })
})

describe('parseBalance', () => {
  it.each([
    ['0', 'id-ID', 0],
    ['0,00', 'id-ID', 0],
    ['-0', 'en-US', 0],
    ['1.250.000,5', 'id-ID', 125_000_050],
    ['-1.250.000,5', 'id-ID', -125_000_050],
    ['− 12.50', 'en-US', -1250],
    ['', 'en-US', null],
    ['-', 'en-US', null],
    ['--5', 'en-US', null],
    ['abc', 'en-US', null],
  ] as const)('%j (%s) → %j', (input, locale, expected) => {
    expect(parseBalance(input, locale)).toBe(expected)
  })
})

describe('formatAmount', () => {
  it.each([
    ['id-ID', 'IDR', 1_000_000, 'Rp 1.000.000'],
    ['id-ID', 'IDR', 1000.5, 'Rp 1.000,50'],
    ['en-US', 'IDR', 1_000_000, 'IDR 1,000,000'],
    ['en-US', 'USD', 12, '$12'],
    ['en-US', 'USD', 12.5, '$12.50'],
    ['id-ID', 'USD', 12.5, 'US$12,50'],
    ['en-US', 'IDR', -250_000, '-IDR 250,000'],
  ] as const)('%s %s %d → %j', (locale, currency, value, expected) => {
    const hundredths = Math.round(value * 100)
    expect(plain(formatAmount(hundredths, currency, locale))).toBe(expected)
  })
})

describe('formatAmountParts', () => {
  it.each([
    ['en-US', 'IDR', 125_000_000, 'IDR ', '1,250,000'],
    ['id-ID', 'IDR', 125_000_000, 'Rp ', '1.250.000'],
    ['en-US', 'USD', 1250, '$', '12.50'],
    ['id-ID', 'USD', 1250, 'US$', '12,50'],
    ['en-US', 'IDR', -25_000_000, 'IDR ', '250,000'],
  ] as const)('%s %s %d → %j + %j', (locale, currency, hundredths, symbol, number) => {
    const parts = formatAmountParts(hundredths, currency, locale)
    expect(plain(parts.symbol)).toBe(symbol)
    expect(parts.number).toBe(number)
  })

  it('reads like formatAmount when joined', () => {
    expect(Object.values(formatAmountParts(123_456, 'EUR', 'id-ID')).join('')).toBe(formatAmount(123_456, 'EUR', 'id-ID'))
  })
})

describe('formatAmountForInput', () => {
  it('writes locale decimals without symbol or group separators', () => {
    expect(formatAmountForInput(125_000_050, 'id-ID')).toBe('1250000,50')
    expect(formatAmountForInput(125_000_050, 'en-US')).toBe('1250000.50')
    expect(formatAmountForInput(100_000, 'en-US')).toBe('1000')
    expect(formatAmountForInput(5, 'id-ID')).toBe('0,05')
  })

  it('round-trips through parseAmount', () => {
    for (const locale of ['id-ID', 'en-US']) {
      for (const hundredths of [1, 5, 50, 100, 125_000_050, MAX_AMOUNT]) {
        expect(parseAmount(formatAmountForInput(hundredths, locale), locale)).toBe(hundredths)
      }
    }
  })
})
