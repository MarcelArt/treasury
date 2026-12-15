import { describe, expect, it } from 'vitest'
import { formatAmountForInput, parseAmount } from '#/lib/money/money'
import { applyKey, decimalChar, formatTypedAmount } from './keypad-text'
import type { KeypadKey } from './keypad-text'

const press = (keys: KeypadKey[], start = '', decimal = ',') => keys.reduce((text, key) => applyKey(text, key, decimal), start)
const plain = (text: string) => text.replace(/\u00a0/g, ' ')

describe('decimalChar', () => {
  it("follows the locale's decimal separator", () => {
    expect(decimalChar('id-ID')).toBe(',')
    expect(decimalChar('en-US')).toBe('.')
  })
})

describe('applyKey', () => {
  it('appends digits and 000', () => {
    expect(press(['1', '2', '000'])).toBe('12000')
  })

  it('ignores 0 and 000 on empty text, so there are no leading zeros', () => {
    expect(press(['0'])).toBe('')
    expect(press(['000'])).toBe('')
  })

  it('starts a fraction with "0," when the decimal comes first', () => {
    expect(press(['decimal'])).toBe('0,')
    expect(press(['decimal', '5'])).toBe('0,5')
    expect(press(['decimal'], '', '.')).toBe('0.')
  })

  it('takes one decimal and two digits after it', () => {
    expect(press(['5', 'decimal', 'decimal', '2', '5', '9'])).toBe('5,25')
    expect(press(['000'], '5,')).toBe('5,')
  })

  it('removes the last character on backspace', () => {
    expect(press(['backspace'], '5,25')).toBe('5,2')
    expect(press(['backspace'], '')).toBe('')
    // "0," came from the decimal key alone: backspace clears it.
    expect(press(['backspace'], '0,')).toBe('')
  })

  it('stops at 12 integer digits', () => {
    const twelve = '999999999999'
    expect(press(['9'], twelve)).toBe(twelve)
    expect(press(['000'], '9999999999')).toBe('9999999999')
    expect(press(['decimal', '9', '9'], twelve)).toBe(`${twelve},99`)
    expect(parseAmount(`${twelve},99`, 'id-ID')).toBe(99_999_999_999_999)
  })
})

describe('formatTypedAmount', () => {
  it('groups the integer part and keeps what was typed after the decimal', () => {
    expect(plain(formatTypedAmount('1250000,5', 'IDR', 'id-ID'))).toBe('Rp 1.250.000,5')
    expect(plain(formatTypedAmount('12.', 'USD', 'en-US'))).toBe('$12.')
    expect(plain(formatTypedAmount('1250000.05', 'USD', 'en-US'))).toBe('$1,250,000.05')
  })

  it('shows zero for empty text', () => {
    expect(plain(formatTypedAmount('', 'IDR', 'en-US'))).toBe('IDR 0')
    expect(plain(formatTypedAmount('', 'IDR', 'id-ID'))).toBe('Rp 0')
  })
})

describe('keypad text and parseAmount', () => {
  it('reads back what formatAmountForInput writes', () => {
    expect(parseAmount(formatAmountForInput(125000050, 'id-ID'), 'id-ID')).toBe(125000050)
    expect(parseAmount(formatAmountForInput(125000050, 'en-US'), 'en-US')).toBe(125000050)
  })
})
