import { describe, expect, it } from 'vitest'
import { historySearchSchema } from './history-filters'

describe('historySearchSchema', () => {
  it('catches invalid enum and malformed date fields to undefined without throwing', () => {
    expect(historySearchSchema.parse({ type: 'bogus', from: '12/01/2026' })).toEqual({
      type: undefined,
      from: undefined,
    })
  })

  it('preserves valid search parameters and catches bad tags or to dates', () => {
    expect(
      historySearchSchema.parse({
        wallet: 'w-1',
        type: 'transfer',
        tags: ['food', 'family'],
        from: '2026-02-01',
        to: '2026-02-28',
        q: 'kopi',
        entry: 'e-9',
      }),
    ).toEqual({
      wallet: 'w-1',
      type: 'transfer',
      tags: ['food', 'family'],
      from: '2026-02-01',
      to: '2026-02-28',
      q: 'kopi',
      entry: 'e-9',
    })

    expect(historySearchSchema.parse({ tags: 'not-an-array', to: '2026-2-1' })).toEqual({
      tags: undefined,
      to: undefined,
    })
  })
})
