import { useSyncExternalStore } from 'react'
import { isHex } from '#/lib/theme/color'
import { COLOR_ROLES, isPaletteId } from '#/lib/theme/palettes'
import type { PaletteColors, PaletteId, PalettePair } from '#/lib/theme/palettes'
import { DEFAULT_HOME_MENU, parseHomeMenu } from './home-menu'
import type { HomeMenuId } from './home-menu'

/**
 * Settings that belong to this device only. They live in localStorage, are
 * never synced to Drive and are never part of a backup.
 */
export type Language = 'en' | 'id'
export type ThemePreference = 'system' | 'light' | 'dark'

export interface DeviceSettings {
  language: Language
  theme: ThemePreference
  /** Colour palette; its light or dark colours follow `theme`. */
  palette: PaletteId
  /** The person's own colours for the Custom palette, once they pick it. */
  customPalette: PalettePair | null
  /** The wallet the last entry went into; step 08 preselects it. */
  lastWalletId: string | null
  /** Desktop (>= 1024px) sidebar collapsed to a 60px icon rail. */
  sidebarCollapsed: boolean
  /** Hides personal monetary amounts and sign cues across screens. */
  privacyMode: boolean
  /** Home's main menu: which shortcuts it shows, in order. */
  homeMenu: readonly HomeMenuId[]
}

export const SETTINGS_KEY = 'treasury.settings'

const LANGUAGES: readonly Language[] = ['en', 'id']
const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark']

export function defaultSettings(
  navigatorLanguage = globalThis.navigator?.language ?? 'en',
): DeviceSettings {
  return {
    language: navigatorLanguage.toLowerCase().startsWith('id') ? 'id' : 'en',
    theme: 'system',
    palette: 'default',
    customPalette: null,
    lastWalletId: null,
    sidebarCollapsed: false,
    privacyMode: false,
    homeMenu: DEFAULT_HOME_MENU,
  }
}

function parseColors(value: unknown): PaletteColors | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  if (!COLOR_ROLES.every((role) => isHex(v[role]))) return null
  const colors = {} as PaletteColors
  for (const role of COLOR_ROLES) colors[role] = (v[role] as string).toLowerCase()
  return colors
}

/** Both modes with every colour a `#rrggbb` hex, or null. */
function parsePalettePair(value: unknown): PalettePair | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Record<string, unknown>
  const light = parseColors(v.light)
  const dark = parseColors(v.dark)
  return light && dark ? { light, dark } : null
}

/** Keeps each known field that holds a valid value; anything else falls back to the default. */
function parse(raw: string | null): DeviceSettings {
  const defaults = defaultSettings()
  let stored: unknown
  try {
    stored = raw === null ? null : JSON.parse(raw)
  } catch {
    return defaults
  }
  if (typeof stored !== 'object' || stored === null) return defaults
  const s = stored as Record<string, unknown>
  return {
    language: LANGUAGES.includes(s.language as Language) ? (s.language as Language) : defaults.language,
    theme: THEMES.includes(s.theme as ThemePreference) ? (s.theme as ThemePreference) : defaults.theme,
    palette: isPaletteId(s.palette) ? s.palette : defaults.palette,
    customPalette: parsePalettePair(s.customPalette),
    lastWalletId: typeof s.lastWalletId === 'string' ? s.lastWalletId : defaults.lastWalletId,
    sidebarCollapsed: typeof s.sidebarCollapsed === 'boolean' ? s.sidebarCollapsed : defaults.sidebarCollapsed,
    privacyMode: typeof s.privacyMode === 'boolean' ? s.privacyMode : defaults.privacyMode,
    homeMenu: parseHomeMenu(s.homeMenu),
  }
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(SETTINGS_KEY)
  } catch {
    return null // storage blocked (private mode, sandboxed iframe)
  }
}

const listeners = new Set<() => void>()
// The cache is keyed on the stored string, so `get()` returns the same object
// until the value in localStorage changes, whoever changed it.
let cachedRaw: string | null | undefined
let cached: DeviceSettings | undefined

function notify() {
  for (const listener of listeners) listener()
}

function onStorage(event: StorageEvent) {
  if (event.key === SETTINGS_KEY || event.key === null) notify()
}

export const deviceSettings = {
  get(): DeviceSettings {
    const raw = readRaw()
    if (cached === undefined || raw !== cachedRaw) {
      cachedRaw = raw
      cached = parse(raw)
    }
    return cached
  },

  update(patch: Partial<DeviceSettings>): void {
    const next = { ...deviceSettings.get(), ...patch }
    const raw = JSON.stringify(next)
    try {
      localStorage.setItem(SETTINGS_KEY, raw)
    } catch {
      // Storage is full or blocked: the change lasts until the page closes.
    }
    // Key the cache on what storage holds now (the old value if the write
    // failed), so the next `get()` keeps returning the new settings.
    cachedRaw = readRaw()
    cached = parse(raw)
    notify()
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    // Another tab changed the settings.
    if (listeners.size === 1) globalThis.addEventListener?.('storage', onStorage)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) globalThis.removeEventListener?.('storage', onStorage)
    }
  },
}

const SERVER_SNAPSHOT = defaultSettings('en')

export function useDeviceSettings(): DeviceSettings {
  return useSyncExternalStore(deviceSettings.subscribe, deviceSettings.get, () => SERVER_SNAPSHOT)
}
