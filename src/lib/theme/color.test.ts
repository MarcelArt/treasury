import { describe, expect, it } from 'vitest'
import { contrast, ensureContrast, isHex, lightness, mix, normalizeHex, oklchToHex, readableOn, shiftLightness } from './color'

describe('normalizeHex', () => {
  it('accepts 3 or 6 digits, with or without #, in any case', () => {
    expect(normalizeHex('#ABCDEF')).toBe('#abcdef')
    expect(normalizeHex(' abcdef ')).toBe('#abcdef')
    expect(normalizeHex('#fA0')).toBe('#ffaa00')
    expect(normalizeHex('f00')).toBe('#ff0000')
  })

  it('rejects anything else', () => {
    for (const bad of ['', '#', '#abcd', '#abcdeg', 'red', '#abcdef0']) expect(normalizeHex(bad), bad).toBeNull()
  })
})

describe('isHex', () => {
  it('only takes #rrggbb strings', () => {
    expect(isHex('#a1b2c3')).toBe(true)
    expect(isHex('#abc')).toBe(false)
    expect(isHex('a1b2c3')).toBe(false)
    expect(isHex(0xa1b2c3)).toBe(false)
  })
})

describe('contrast', () => {
  it('follows WCAG 2.1', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21)
    expect(contrast('#ffffff', '#ffffff')).toBeCloseTo(1)
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1)
  })
})

describe('mix, lightness and shiftLightness', () => {
  it('returns the ends at 0 and 1', () => {
    expect(mix('#123456', '#abcdef', 0)).toBe('#123456')
    expect(mix('#123456', '#abcdef', 1)).toBe('#abcdef')
  })

  it('round-trips through OKLab and moves lightness', () => {
    expect(oklchToHex(lightness('#4c4f69'), 0, 0)).toMatch(/^#[0-9a-f]{6}$/)
    expect(lightness('#000000')).toBeCloseTo(0)
    expect(lightness('#ffffff')).toBeCloseTo(1)
    expect(lightness(shiftLightness('#808080', 0.1))).toBeCloseTo(lightness('#808080') + 0.1, 2)
  })

  it('converts DESIGN.md’s mustard', () => {
    expect(oklchToHex(0.8, 0.14, 86)).toBe('#e6b642')
  })
})

describe('ensureContrast', () => {
  it('leaves a colour that already reads alone', () => {
    expect(ensureContrast('#000000', ['#ffffff'], 4.5)).toBe('#000000')
  })

  it('darkens on light backgrounds and lightens on dark ones until the target is met', () => {
    const onLight = ensureContrast('#86b300', ['#fcfcfc', '#f3f4f5'], 4.5)
    expect(lightness(onLight)).toBeLessThan(lightness('#86b300'))
    expect(Math.min(contrast(onLight, '#fcfcfc'), contrast(onLight, '#f3f4f5'))).toBeGreaterThanOrEqual(4.5)
    // Only as far as needed.
    expect(contrast(onLight, '#f3f4f5')).toBeLessThan(4.7)

    const onDark = ensureContrast('#6272a4', ['#282a36'], 4.5)
    expect(lightness(onDark)).toBeGreaterThan(lightness('#6272a4'))
    expect(contrast(onDark, '#282a36')).toBeGreaterThanOrEqual(4.5)
  })

  it('falls back to black or white when nothing in between reaches the target', () => {
    expect(ensureContrast('#777777', ['#777777'], 21)).toMatch(/^#(000000|ffffff)$/)
  })
})

describe('readableOn', () => {
  it('picks the candidate that reads better and makes sure it reaches 4.5:1', () => {
    expect(readableOn('#ffd866', ['#221f22', '#fcfcfa'])).toBe('#221f22')
    const onMauve = readableOn('#8839ef', ['#4c4f69', '#eff1f5'])
    expect(contrast(onMauve, '#8839ef')).toBeGreaterThanOrEqual(4.5)
  })
})
