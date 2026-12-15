import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import { toast } from '#/features/feedback/toast-store'

// jsdom does not implement scrollTo; the router calls it on every navigation.
window.scrollTo = () => {}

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

afterEach(() => {
  cleanup()
  toast.dismiss()
  localStorage.clear()
  sessionStorage.clear()
  delete document.documentElement.dataset.theme
  document.documentElement.removeAttribute('lang')
})
