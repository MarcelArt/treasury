import { describe, expect, it } from 'vitest'
import { isRedirect } from '@tanstack/react-router'
import { redirectIfSignedIn, requireSession } from './require-session'
import type { StoredSession } from '#/lib/google/session'

const ANI: StoredSession = { accountId: 'p1', email: 'ani@example.com', name: 'Ani', photoUrl: null }
const storeWith = (session: StoredSession | null) => ({ getSession: () => session })

function thrownBy(fn: () => unknown): unknown {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('expected a throw')
}

describe('requireSession', () => {
  it('redirects to /signin without a session', () => {
    const thrown = thrownBy(() => requireSession(storeWith(null)))
    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: { to: string } }).options.to).toBe('/signin')
  })

  it('returns the session when there is one', () => {
    expect(requireSession(storeWith(ANI))).toBe(ANI)
  })
})

describe('redirectIfSignedIn', () => {
  it('sends someone signed in Home', () => {
    const thrown = thrownBy(() => redirectIfSignedIn(storeWith(ANI)))
    expect(isRedirect(thrown)).toBe(true)
    expect((thrown as { options: { to: string } }).options.to).toBe('/')
  })

  it('lets someone signed out through', () => {
    expect(() => redirectIfSignedIn(storeWith(null))).not.toThrow()
  })
})
