import { useEffect } from 'react'
import { SETTINGS_KEY, useDeviceSettings } from './device-settings'
import type { ThemePreference } from './device-settings'

export type Theme = 'light' | 'dark'

/** The light and dark `--background` from DESIGN.md, for the browser's toolbar. */
export const THEME_COLOR = { light: '#efede9', dark: '#131210' } as const satisfies Record<Theme, string>

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function resolveTheme(pref: ThemePreference, prefersDark: boolean): Theme {
  if (pref === 'system') return prefersDark ? 'dark' : 'light'
  return pref
}

/**
 * Sets `<html data-theme>` and every `<meta name="theme-color">`. While the
 * preference is System it follows the OS; call the returned function to stop.
 */
export function applyTheme(pref: ThemePreference): () => void {
  const media = matchMedia(DARK_QUERY)
  const apply = () => {
    const theme = resolveTheme(pref, media.matches)
    document.documentElement.dataset.theme = theme
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', THEME_COLOR[theme])
    }
  }
  apply()
  if (pref !== 'system') return () => {}
  media.addEventListener('change', apply)
  return () => media.removeEventListener('change', apply)
}

/** Keeps the document's theme in step with the device setting. Renders nothing. */
export function ThemeSync(): null {
  const { theme } = useDeviceSettings()
  useEffect(() => applyTheme(theme), [theme])
  return null
}

/**
 * Inlined as the first child of `<head>`: sets `data-theme` before the first
 * paint, so a dark page never flashes light on reload. Mirrors `resolveTheme`.
 */
export const THEME_BOOT_SCRIPT = `(()=>{try{var s=JSON.parse(localStorage.getItem('${SETTINGS_KEY}')||'{}');var t=s&&s.theme;if(t!=='light'&&t!=='dark')t=matchMedia('${DARK_QUERY}').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='light'}})()`
