import { describe, expect, it } from 'vitest'
import type { MonthlyCashflow } from '#/lib/ledger/summary'
import { contrast, lightness, mix } from '#/lib/theme/color'
import { PRESETS, builtInColors } from '#/lib/theme/palettes'
import { deriveTokens } from '#/lib/theme/tokens'
import { RAMP, REST, cashflowSlices, formatShare } from './cashflow'

function flow(totals: number[]): MonthlyCashflow {
  const expense = totals.reduce((a, b) => a + b, 0)
  const expenseParts = totals.map((total, i) => ({ tags: [`tag${i}`], total }))
  return { currency: 'IDR', income: 0, expense, net: -expense, incomeParts: [], expenseParts }
}

describe('cashflowSlices', () => {
  it('draws income and expense, without the side that is zero', () => {
    const month = { ...flow([30]), income: 70, incomeParts: [{ tags: [], total: 70 }] }
    expect(cashflowSlices(month, 'cashflow').map((s) => [s.key, s.total])).toEqual([
      ['income', 70],
      ['expense', 30],
    ])
    expect(cashflowSlices(flow([30]), 'cashflow').map((s) => s.key)).toEqual(['expense'])
    expect(cashflowSlices(flow([30]), 'income')).toEqual([])
  })

  it('shows up to five tag parts, and past that four plus the rest', () => {
    expect(cashflowSlices(flow([5, 4, 3, 2, 1]), 'expense').map((s) => s.kind)).toEqual(Array(5).fill('tags'))

    const slices = cashflowSlices(flow([9, 8, 7, 6, 5, 4, 3]), 'expense')
    expect(slices).toHaveLength(5)
    expect(slices.at(-1)).toEqual({ key: 'rest', kind: 'rest', count: 3, total: 12 })
    expect(slices.reduce((sum, s) => sum + s.total, 0)).toBe(42)
  })
})

describe('ring colours', () => {
  const ids = ['default', ...PRESETS.map((preset) => preset.id)] as const
  it.each(ids.flatMap((id) => (['light', 'dark'] as const).map((mode) => [`${id} ${mode}`, id, mode] as const)))(
    '%s: every step stands out from the card and gets fainter in order',
    (_, id, mode) => {
      const colors = builtInColors(id)
      const t = deriveTokens(colors[mode], colors.dark, mode)
      expect(contrast(mix(t.card, t['muted-foreground'], REST / 100), t.card)).toBeGreaterThan(1.8)
      for (const ink of [t.income, t.expense]) {
        const steps = RAMP.map((percent) => mix(t.card, ink, percent / 100))
        expect(contrast(steps.at(-1)!, t.card)).toBeGreaterThan(1.8)
        const fromCard = steps.map((step) => Math.abs(lightness(step) - lightness(t.card)))
        for (let i = 1; i < fromCard.length; i++) expect(fromCard[i - 1] - fromCard[i]).toBeGreaterThan(0.04)
      }
    },
  )
})

describe('formatShare', () => {
  it('rounds to whole percent, but never rounds a part away', () => {
    expect(formatShare(0.314, 'en-GB')).toBe('31%')
    expect(formatShare(0.001, 'en-GB')).toBe('<1%')
    expect(formatShare(0, 'en-GB')).toBe('0%')
  })
})
