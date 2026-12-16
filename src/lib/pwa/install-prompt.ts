import { useSyncExternalStore } from 'react'

/** Chromium's install event, which TypeScript's DOM types leave out. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<unknown>
}

/**
 * - `available`: the browser offered to install, and Settings can ask it to.
 * - `installed`: the app was installed from this page.
 * - `unavailable`: neither (not Chromium, already installed, or the offer was used).
 */
export type InstallStatus = 'unavailable' | 'available' | 'installed'

let offer: BeforeInstallPromptEvent | null = null
let status: InstallStatus = 'unavailable'
let listening = false
const listeners = new Set<() => void>()

function set(nextStatus: InstallStatus, nextOffer: BeforeInstallPromptEvent | null) {
  status = nextStatus
  offer = nextOffer
  for (const listener of listeners) listener()
}

/**
 * Keeps Chromium's `beforeinstallprompt` for Settings' own Install button
 * (and stops the browser's mini-infobar). The event can fire long before
 * Settings opens, so the root calls this once at start; calling it again does
 * nothing.
 */
export function captureInstallPrompt(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    set('available', event as BeforeInstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => set('installed', null))
}

/** Opens the browser's install dialog. Each offer can be used only once. */
async function install(): Promise<void> {
  const current = offer
  if (!current) return
  set('unavailable', null)
  await current.prompt()
}

function subscribe(listener: () => void): () => void {
  captureInstallPrompt()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useInstallPrompt(): { status: InstallStatus; install: () => Promise<void> } {
  return { status: useSyncExternalStore(subscribe, () => status, () => 'unavailable'), install }
}
