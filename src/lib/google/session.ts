import { useSyncExternalStore } from 'react'
import type { AccessToken } from './auth-client'

/** Who is signed in on this device. `accountId` is the Drive `permissionId`. */
export interface StoredSession {
  accountId: string
  email: string
  name: string
  photoUrl: string | null
}

/** Identity survives restarts and works offline. */
export const SESSION_KEY = 'treasury.session'
/** The access token survives a reload within the hour, but never a closed tab. */
export const TOKEN_KEY = 'treasury.token'

/** A token counts as valid only while more than this is left of it. */
export const TOKEN_MARGIN_MS = 60_000

function parseSession(raw: string | null): StoredSession | null {
  try {
    const s = raw === null ? null : (JSON.parse(raw) as Record<string, unknown> | null)
    if (!s || typeof s.accountId !== 'string' || !s.accountId) return null
    return {
      accountId: s.accountId,
      email: typeof s.email === 'string' ? s.email : '',
      name: typeof s.name === 'string' ? s.name : '',
      photoUrl: typeof s.photoUrl === 'string' ? s.photoUrl : null,
    }
  } catch {
    return null
  }
}

function parseToken(raw: string | null): AccessToken | null {
  try {
    const t = raw === null ? null : (JSON.parse(raw) as Record<string, unknown> | null)
    if (!t || typeof t.value !== 'string' || typeof t.expiresAt !== 'number') return null
    return { value: t.value, expiresAt: t.expiresAt }
  } catch {
    return null
  }
}

/** Storage can be blocked (private mode, sandboxed iframe); then nothing is kept. */
function storage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return globalThis[kind] ?? null
  } catch {
    return null
  }
}

function read(kind: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return storage(kind)?.getItem(key) ?? null
  } catch {
    return null
  }
}

function write(kind: 'localStorage' | 'sessionStorage', key: string, value: string | null) {
  try {
    if (value === null) storage(kind)?.removeItem(key)
    else storage(kind)?.setItem(key, value)
  } catch {
    // Full or blocked: the value is lost when the page closes.
  }
}

/**
 * Each getter returns the same object until the stored string changes, so
 * `useSyncExternalStore` sees a stable snapshot.
 */
function cachedReader<T>(kind: 'localStorage' | 'sessionStorage', key: string, parse: (raw: string | null) => T) {
  let cachedRaw: string | null | undefined
  let cached: T
  return () => {
    const raw = read(kind, key)
    if (raw !== cachedRaw) {
      cachedRaw = raw
      cached = parse(raw)
    }
    return cached
  }
}

const getSession = cachedReader('localStorage', SESSION_KEY, parseSession)
const getToken = cachedReader('sessionStorage', TOKEN_KEY, parseToken)

const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

/** Another tab signed in or out. */
function onStorage(event: StorageEvent) {
  if (event.key === SESSION_KEY || event.key === null) notify()
}

export const sessionStore = {
  getSession,
  setSession(s: StoredSession): void {
    write('localStorage', SESSION_KEY, JSON.stringify(s))
    notify()
  },
  clearSession(): void {
    write('localStorage', SESSION_KEY, null)
    notify()
  },

  getToken,
  setToken(t: AccessToken): void {
    write('sessionStorage', TOKEN_KEY, JSON.stringify(t))
    notify()
  },
  clearToken(): void {
    write('sessionStorage', TOKEN_KEY, null)
    notify()
  },

  /** True only when a token exists and more than a minute of it is left. */
  isTokenValid(now: number = Date.now()): boolean {
    const token = getToken()
    return token !== null && token.expiresAt - TOKEN_MARGIN_MS > now
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    if (listeners.size === 1) globalThis.addEventListener?.('storage', onStorage)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) globalThis.removeEventListener?.('storage', onStorage)
    }
  },
}

/** The stored identity, or null when nobody is signed in on this device. */
export function useStoredSession(): StoredSession | null {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getSession, () => null)
}

/** The stored access token, valid or not. */
export function useStoredToken(): AccessToken | null {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getToken, () => null)
}
