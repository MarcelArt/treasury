import { describe, expect, it, vi } from 'vitest'
import { SESSION_KEY, TOKEN_KEY, sessionStore } from './session'
import type { StoredSession } from './session'

const ANI: StoredSession = { accountId: 'p1', email: 'ani@example.com', name: 'Ani', photoUrl: 'https://example.com/a.png' }

describe('sessionStore', () => {
  it('reads the session back from localStorage', () => {
    sessionStore.setSession(ANI)

    expect(JSON.parse(localStorage.getItem(SESSION_KEY)!)).toEqual(ANI)
    expect(sessionStore.getSession()).toEqual(ANI)
    // The same object until the stored value changes, as useSyncExternalStore needs.
    expect(sessionStore.getSession()).toBe(sessionStore.getSession())
  })

  it('has no session when nothing or something malformed is stored', () => {
    expect(sessionStore.getSession()).toBeNull()
    localStorage.setItem(SESSION_KEY, '{"email":"x"}')
    expect(sessionStore.getSession()).toBeNull()
    localStorage.setItem(SESSION_KEY, 'not json')
    expect(sessionStore.getSession()).toBeNull()
  })

  it('counts a token as valid only while more than a minute of it is left', () => {
    const now = 1_000_000
    expect(sessionStore.isTokenValid(now)).toBe(false)

    sessionStore.setToken({ value: 't1', expiresAt: now + 61_000 })
    expect(sessionStore.isTokenValid(now)).toBe(true)

    sessionStore.setToken({ value: 't1', expiresAt: now + 59_000 })
    expect(sessionStore.isTokenValid(now)).toBe(false)
  })

  it('keeps the token in sessionStorage, never in localStorage', () => {
    sessionStore.setToken({ value: 't1', expiresAt: 123 })

    expect(JSON.parse(sessionStorage.getItem(TOKEN_KEY)!)).toEqual({ value: 't1', expiresAt: 123 })
    expect(localStorage.getItem(TOKEN_KEY)).toBeNull()
    expect(JSON.stringify({ ...localStorage })).not.toContain('t1')

    sessionStore.clearToken()
    expect(sessionStore.getToken()).toBeNull()
  })

  it('notifies subscribers when the session is cleared', () => {
    sessionStore.setSession(ANI)
    const listener = vi.fn()
    const unsubscribe = sessionStore.subscribe(listener)

    sessionStore.clearSession()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(sessionStore.getSession()).toBeNull()
    unsubscribe()
  })

  it('notifies subscribers when another tab changes the session', () => {
    const listener = vi.fn()
    const unsubscribe = sessionStore.subscribe(listener)

    window.dispatchEvent(new StorageEvent('storage', { key: SESSION_KEY }))
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }))

    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })
})
