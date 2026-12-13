import { describe, expect, it } from 'vitest'
import { makeEntry } from '#/test/factories'
import { collectTags, normalizeTag, normalizeTags } from './tags'

describe('normalizeTag', () => {
  it('trims, lowercases, collapses whitespace and strips a leading #', () => {
    expect(normalizeTag('  #Food  Court ')).toBe('food court')
    expect(normalizeTag('# Kopi\tPagi')).toBe('kopi pagi')
  })

  it('returns null for an empty tag', () => {
    expect(normalizeTag('   ')).toBeNull()
    expect(normalizeTag('#')).toBeNull()
  })

  it('allows 32 characters and rejects 33', () => {
    expect(normalizeTag('a'.repeat(32))).toBe('a'.repeat(32))
    expect(normalizeTag('a'.repeat(33))).toBeNull()
  })
})

describe('normalizeTags', () => {
  it('drops invalid tags and duplicates, keeping first-seen order', () => {
    expect(normalizeTags(['A', 'a', 'b'])).toEqual(['a', 'b'])
    expect(normalizeTags(['  ', 'Travel', '#food', 'travel'])).toEqual(['travel', 'food'])
  })
})

describe('collectTags', () => {
  it('counts tags on non-deleted entries, most used first, then by tag', () => {
    const tags = collectTags([
      makeEntry({ tags: ['snack'] }),
      makeEntry({ tags: ['jajan'] }),
      makeEntry({ tags: ['jajan', 'kopi'] }),
      makeEntry({ tags: ['jajan'] }),
      makeEntry({ tags: ['kopi', 'zzz'], deleted: true }),
    ])
    expect(tags).toEqual([
      { tag: 'jajan', count: 3 },
      { tag: 'kopi', count: 1 },
      { tag: 'snack', count: 1 },
    ])
  })
})
