import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { toast } from '#/features/feedback/toast-store'

// Browser/jsdom globals are absent in `// @vitest-environment node` server tests.
if (typeof window !== 'undefined') {
  // jsdom does not implement scrollTo; the router calls it on every navigation.
  window.scrollTo = () => {}

  // jsdom lacks ResizeObserver, pointer capture, and scrollIntoView used by Radix UI & Vaul.
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
  if (typeof Element !== 'undefined') {
    Element.prototype.hasPointerCapture ??= () => false
    Element.prototype.setPointerCapture ??= () => {}
    Element.prototype.releasePointerCapture ??= () => {}
    Element.prototype.scrollIntoView ??= () => {}
  }

  // jsdom does not implement matchMedia. Every query reports no match (a light,
  // phone-sized OS); a test that needs a match replaces window.matchMedia itself.
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })
}

afterEach(() => {
  if (typeof window === 'undefined') return
  cleanup()
  toast.dismiss()
  localStorage.clear()
  sessionStorage.clear()
  delete document.documentElement.dataset.theme
  delete document.documentElement.dataset.palette
  document.getElementById('treasury-palette')?.remove()
  document.documentElement.removeAttribute('lang')
})
