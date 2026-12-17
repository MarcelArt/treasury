import { afterEach, describe, expect, it } from 'vitest'
import { SETTINGS_KEY } from './device-settings'
import { THEME_BOOT_SCRIPT, THEME_COLOR, applyTheme, resolveTheme } from './theme'

const originalMatchMedia = window.matchMedia

/** Makes `(prefers-color-scheme: dark)` match or not; returns a way to flip it. */
function osPrefersDark(initial: boolean) {
  let matches = initial
  const listeners = new Set<() => void>()
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return matches
      },
      media: query,
      addEventListener: (_: string, l: () => void) => listeners.add(l),
      removeEventListener: (_: string, l: () => void) => listeners.delete(l),
    }) as unknown as MediaQueryList
  return (next: boolean) => {
    matches = next
    for (const l of listeners) l()
  }
}

afterEach(() => {
  window.matchMedia = originalMatchMedia
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove())
})

describe('resolveTheme', () => {
  it('follows the OS only for System', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyTheme', () => {
  it('sets data-theme and the theme-color meta to the chosen theme', () => {
    osPrefersDark(true)
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)

    applyTheme('light')()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(meta.content).toBe('#efede9')
    expect(meta.content).toBe(THEME_COLOR.light)

    applyTheme('dark')()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(meta.content).toBe('#131210')
    expect(meta.content).toBe(THEME_COLOR.dark)
  })

  it('follows OS changes while on System, until stopped', () => {
    const setOsDark = osPrefersDark(false)
    const stop = applyTheme('system')
    expect(document.documentElement.dataset.theme).toBe('light')

    setOsDark(true)
    expect(document.documentElement.dataset.theme).toBe('dark')

    stop()
    setOsDark(false)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})

describe('THEME_BOOT_SCRIPT', () => {
  const boot = () => new Function(THEME_BOOT_SCRIPT)()

  it('applies a stored explicit theme', () => {
    osPrefersDark(false)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'dark' }))
    boot()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('follows the OS for System, nothing stored, or an unknown value', () => {
    osPrefersDark(true)
    boot()
    expect(document.documentElement.dataset.theme).toBe('dark')

    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'purple' }))
    boot()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('falls back to light when the stored value is not JSON', () => {
    localStorage.setItem(SETTINGS_KEY, 'not json')
    boot()
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
