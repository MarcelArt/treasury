import { describe, expect, it } from 'vitest'
import { en } from './messages.en'
import { id } from './messages.id'

type Leaf = { path: string; value: unknown }

function leaves(node: unknown, path = ''): Leaf[] {
  if (typeof node === 'object' && node !== null) {
    return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key))
  }
  return [{ path, value: node }]
}

describe('messages', () => {
  it('has the same key paths in English and Indonesian', () => {
    expect(leaves(id).map((l) => l.path)).toEqual(leaves(en).map((l) => l.path))
  })

  it.each([
    ['en', en],
    ['id', id],
  ])('%s: every leaf is a non-empty string or a function returning one', (_, messages) => {
    for (const { path, value } of leaves(messages)) {
      if (typeof value === 'function') {
        const text: unknown = value(2)
        expect(typeof text === 'string' && text.length > 0, `${path}(2)`).toBe(true)
      } else {
        expect(typeof value === 'string' && value.length > 0, path).toBe(true)
      }
    }
  })
})
