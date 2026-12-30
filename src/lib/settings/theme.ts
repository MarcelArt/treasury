import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { builtInColors } from '#/lib/theme/palettes'
import type { PaletteId, PalettePair } from '#/lib/theme/palettes'
import { bandColor, paletteCss } from '#/lib/theme/tokens'
import { SETTINGS_KEY, useDeviceSettings } from './device-settings'
import type { ThemePreference } from './device-settings'

export type Theme = 'light' | 'dark'

/** The light and dark `--band` from DESIGN.md: the browser's toolbar continues the app's own header. */
export const THEME_COLOR = { light: '#25221f', dark: '#0c0a08' } as const satisfies Record<Theme, string>

/** Where the last applied palette's stylesheet is kept for the boot script. */
export const PALETTE_CACHE_KEY = 'treasury.palette'
/** The `<style>` element that carries a non-default palette's tokens. */
export const PALETTE_STYLE_ID = 'treasury-palette'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function resolveTheme(pref: ThemePreference, prefersDark: boolean): Theme {
  if (pref === 'system') return prefersDark ? 'dark' : 'light'
  return pref
}

function subscribePrefersDark(onChange: () => void): () => void {
  const media = matchMedia(DARK_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/** Light or dark as shown right now: the setting, or the OS while it is System. */
export function useResolvedTheme(): Theme {
  const { theme } = useDeviceSettings()
  const prefersDark = useSyncExternalStore(
    subscribePrefersDark,
    () => matchMedia(DARK_QUERY).matches,
    () => false,
  )
  return resolveTheme(theme, prefersDark)
}

/** A palette ready to apply: its stylesheet (none for Default) and toolbar colours. */
export interface ResolvedPalette {
  id: PaletteId
  css: string | null
  themeColor: Record<Theme, string>
}

const DEFAULT_RESOLVED: ResolvedPalette = { id: 'default', css: null, themeColor: THEME_COLOR }

/** The colours a palette shows; Custom falls back to Default until the person sets theirs. */
export function paletteColors(id: PaletteId, custom: PalettePair | null): PalettePair {
  if (id === 'custom') return custom ?? builtInColors('default')
  return builtInColors(id)
}

export function resolvePalette(id: PaletteId, custom: PalettePair | null): ResolvedPalette {
  if (id === 'default') return DEFAULT_RESOLVED
  const colors = paletteColors(id, custom)
  return {
    id,
    css: paletteCss(id, colors),
    themeColor: { light: bandColor(colors.dark, 'light'), dark: bandColor(colors.dark, 'dark') },
  }
}

function writePaletteCache(palette: ResolvedPalette) {
  try {
    if (palette.css === null) localStorage.removeItem(PALETTE_CACHE_KEY)
    else localStorage.setItem(PALETTE_CACHE_KEY, JSON.stringify({ id: palette.id, css: palette.css }))
  } catch {
    // Storage blocked or full: the next load paints Default first, then switches.
  }
}

function applyPalette(palette: ResolvedPalette) {
  const root = document.documentElement
  let style = document.getElementById(PALETTE_STYLE_ID)
  if (palette.css === null) {
    style?.remove()
    delete root.dataset.palette
  } else {
    if (!style) {
      style = document.createElement('style')
      style.id = PALETTE_STYLE_ID
      document.head.append(style)
    }
    if (style.textContent !== palette.css) style.textContent = palette.css
    root.dataset.palette = palette.id
  }
  writePaletteCache(palette)
}

/**
 * Sets `<html data-theme>`, the palette (`data-palette` plus its stylesheet,
 * remembered for the boot script) and every `<meta name="theme-color">`. While
 * the preference is System it follows the OS; call the returned function to stop.
 */
export function applyTheme(pref: ThemePreference, palette: ResolvedPalette = DEFAULT_RESOLVED): () => void {
  const media = matchMedia(DARK_QUERY)
  const apply = () => {
    const theme = resolveTheme(pref, media.matches)
    document.documentElement.dataset.theme = theme
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
      meta.setAttribute('content', palette.themeColor[theme])
    }
  }
  applyPalette(palette)
  apply()
  if (pref !== 'system') return () => {}
  media.addEventListener('change', apply)
  return () => media.removeEventListener('change', apply)
}

/** Keeps the document's theme and palette in step with the device settings. Renders nothing. */
export function ThemeSync(): null {
  const { theme, palette, customPalette } = useDeviceSettings()
  // Settings come back as a new object whenever any of them changes; key the
  // palette on its content so it is only rebuilt when its colours change.
  const customKey = customPalette ? JSON.stringify(customPalette) : ''
  const resolved = useMemo(() => resolvePalette(palette, customPalette), [palette, customKey])
  useEffect(() => applyTheme(theme, resolved), [theme, resolved])
  return null
}

/**
 * Inlined as the first child of `<head>`: sets `data-theme` before the first
 * paint, so a dark page never flashes light on reload. Mirrors `resolveTheme`.
 * A non-default palette's stylesheet comes from the cache `applyTheme` keeps,
 * used only while it still matches the stored palette.
 */
export const THEME_BOOT_SCRIPT = `(()=>{var d=document.documentElement;try{var s=JSON.parse(localStorage.getItem('${SETTINGS_KEY}')||'{}');var t=s&&s.theme;if(t!=='light'&&t!=='dark')t=matchMedia('${DARK_QUERY}').matches?'dark':'light';d.dataset.theme=t}catch(e){d.dataset.theme='light'}try{var p=JSON.parse(localStorage.getItem('${PALETTE_CACHE_KEY}')||'null');if(p&&s&&p.id===s.palette&&typeof p.css==='string'){var e=document.createElement('style');e.id='${PALETTE_STYLE_ID}';e.textContent=p.css;document.head.appendChild(e);d.dataset.palette=p.id}}catch(e){}})()`
