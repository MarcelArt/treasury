import { afterEach, describe, expect, it } from 'vitest'
import { SETTINGS_KEY } from './device-settings'
import { builtInColors } from '#/lib/theme/palettes'
import {
  PALETTE_CACHE_KEY,
  PALETTE_STYLE_ID,
  THEME_BOOT_SCRIPT,
  THEME_COLOR,
  applyTheme,
  paletteColors,
  resolvePalette,
  resolveTheme,
} from './theme'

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

/** The `--band` of the light and the dark rule. */
function bandsIn(css: string) {
  const [light, dark] = [...css.matchAll(/--band:(#[0-9a-f]{6})/g)].map((match) => match[1])
  return { light, dark }
}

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
    expect(meta.content).toBe('#25221f')
    expect(meta.content).toBe(THEME_COLOR.light)

    applyTheme('dark')()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(meta.content).toBe('#0c0a08')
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

describe('resolvePalette', () => {
  it('keeps Default in styles.css, with DESIGN.md’s toolbar colours', () => {
    expect(resolvePalette('default', null)).toEqual({ id: 'default', css: null, themeColor: THEME_COLOR })
  })

  it('builds a preset’s stylesheet, with its band as toolbar colours', () => {
    const palette = resolvePalette('catppuccin', null)
    expect(palette.css).toContain(':root[data-palette="catppuccin"]{')
    expect(palette.themeColor).toEqual(bandsIn(palette.css!))
  })

  it('uses the custom colours for Custom, and Default’s until there are any', () => {
    const gruvbox = builtInColors('gruvbox')
    const palette = resolvePalette('custom', gruvbox)
    expect(palette.themeColor).toEqual(bandsIn(palette.css!))
    expect(palette.themeColor).toEqual(resolvePalette('gruvbox', null).themeColor)
    expect(paletteColors('custom', null)).toEqual(builtInColors('default'))
  })
})

describe('applyTheme with a palette', () => {
  it('adds the palette stylesheet, marks <html>, remembers it for the next load, and colours the toolbar', () => {
    osPrefersDark(false)
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)

    const palette = resolvePalette('gruvbox', null)
    applyTheme('dark', palette)()

    expect(document.documentElement.dataset.palette).toBe('gruvbox')
    expect(document.getElementById(PALETTE_STYLE_ID)?.textContent).toBe(palette.css)
    expect(JSON.parse(localStorage.getItem(PALETTE_CACHE_KEY)!)).toEqual({ id: 'gruvbox', css: palette.css })
    expect(meta.content).toBe(bandsIn(palette.css!).dark)
  })

  it('reuses one stylesheet and removes everything again for Default', () => {
    osPrefersDark(false)
    applyTheme('light', resolvePalette('gruvbox', null))()
    applyTheme('light', resolvePalette('modus', null))()
    expect(document.querySelectorAll(`#${PALETTE_STYLE_ID}`)).toHaveLength(1)
    expect(document.documentElement.dataset.palette).toBe('modus')

    applyTheme('light', resolvePalette('default', null))()
    expect(document.getElementById(PALETTE_STYLE_ID)).toBeNull()
    expect(document.documentElement.dataset.palette).toBeUndefined()
    expect(localStorage.getItem(PALETTE_CACHE_KEY)).toBeNull()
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

  it('applies the remembered palette stylesheet while it matches the stored palette', () => {
    const palette = resolvePalette('nightfox', null)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'dark', palette: 'nightfox' }))
    localStorage.setItem(PALETTE_CACHE_KEY, JSON.stringify({ id: 'nightfox', css: palette.css }))
    boot()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.dataset.palette).toBe('nightfox')
    expect(document.getElementById(PALETTE_STYLE_ID)?.textContent).toBe(palette.css)
  })

  it('ignores a remembered palette that is not the stored one, or is broken', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ palette: 'default' }))
    localStorage.setItem(PALETTE_CACHE_KEY, JSON.stringify({ id: 'nightfox', css: 'x' }))
    boot()
    expect(document.documentElement.dataset.palette).toBeUndefined()
    expect(document.getElementById(PALETTE_STYLE_ID)).toBeNull()

    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'dark', palette: 'nightfox' }))
    localStorage.setItem(PALETTE_CACHE_KEY, '{oops')
    boot()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.getElementById(PALETTE_STYLE_ID)).toBeNull()
  })

  it('falls back to light when the stored value is not JSON', () => {
    localStorage.setItem(SETTINGS_KEY, 'not json')
    boot()
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
