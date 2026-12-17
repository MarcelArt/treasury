import { describe, expect, it } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('merges conditional classes and resolves Tailwind conflicts', () => {
    const isHidden = false
    expect(cn('px-3 py-2', isHidden && 'hidden', 'px-2')).toBe('py-2 px-2')
  })

  it('handles undefined, null, and object class maps', () => {
    expect(cn('rounded-md', undefined, null, { 'bg-card': true, 'bg-muted': false })).toBe(
      'rounded-md bg-card',
    )
  })
})
