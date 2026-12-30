import { describe, expect, it, vi } from 'vitest'
import { builtInColors } from '#/lib/theme/palettes'
import { SETTINGS_KEY, defaultSettings, deviceSettings } from './device-settings'

describe('defaultSettings', () => {
  it('picks Indonesian for an Indonesian browser and English otherwise', () => {
    expect(defaultSettings('id-ID').language).toBe('id')
    expect(defaultSettings('id').language).toBe('id')
    expect(defaultSettings('en-GB').language).toBe('en')
    expect(defaultSettings('nl-NL').language).toBe('en')
  })

  it('follows the system theme with the Default palette, has no last wallet, starts with an expanded sidebar, and has privacy mode off', () => {
    expect(defaultSettings('en')).toEqual({
      language: 'en',
      theme: 'system',
      palette: 'default',
      customPalette: null,
      lastWalletId: null,
      sidebarCollapsed: false,
      privacyMode: false,
      homeMenu: ['wallets', 'gold'],
    })
  })
})

describe('deviceSettings', () => {
  it('returns the defaults when nothing is stored', () => {
    expect(deviceSettings.get()).toEqual(defaultSettings())
  })

  it('returns the defaults when the stored value is not JSON', () => {
    localStorage.setItem(SETTINGS_KEY, 'not json')
    expect(deviceSettings.get()).toEqual(defaultSettings())
  })

  it('replaces an unknown value with that field’s default and keeps the rest', () => {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ theme: 'purple', language: 'id', lastWalletId: 'w1', privacyMode: 'yes' }),
    )
    expect(deviceSettings.get()).toEqual({
      theme: 'system',
      palette: 'default',
      customPalette: null,
      language: 'id',
      lastWalletId: 'w1',
      sidebarCollapsed: false,
      privacyMode: false,
      homeMenu: ['wallets', 'gold'],
    })
  })

  it('persists privacyMode per device and ignores non-boolean stored values', () => {
    expect(deviceSettings.get().privacyMode).toBe(false)

    deviceSettings.update({ privacyMode: true })

    expect(localStorage.getItem(SETTINGS_KEY)).toContain('"privacyMode":true')
    expect(deviceSettings.get().privacyMode).toBe(true)

    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ privacyMode: 1 }))
    expect(deviceSettings.get().privacyMode).toBe(false)
  })

  it('keeps a known palette and falls back to Default for an unknown one', () => {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ palette: 'gruvbox' }))
    expect(deviceSettings.get().palette).toBe('gruvbox')

    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ palette: 'neon' }))
    expect(deviceSettings.get().palette).toBe('default')
  })

  it('keeps custom colours only when both modes have every colour as a hex', () => {
    const colors = builtInColors('catppuccin')
    const upper = { ...colors, light: { ...colors.light, primary: '#8839EF' } }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ palette: 'custom', customPalette: upper }))
    expect(deviceSettings.get().customPalette).toEqual(colors)

    const missing = { light: colors.light, dark: { ...colors.dark, border: undefined } }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ customPalette: missing }))
    expect(deviceSettings.get().customPalette).toBeNull()

    const notHex = { light: colors.light, dark: { ...colors.dark, primary: 'red;}body{display:none' } }
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ customPalette: notHex }))
    expect(deviceSettings.get().customPalette).toBeNull()
  })

  it('persists sidebarCollapsed per device', () => {
    expect(deviceSettings.get().sidebarCollapsed).toBe(false)

    deviceSettings.update({ sidebarCollapsed: true })

    expect(localStorage.getItem(SETTINGS_KEY)).toContain('"sidebarCollapsed":true')
    expect(deviceSettings.get().sidebarCollapsed).toBe(true)
  })

  it('persists an update and notifies each subscriber once', () => {
    const listener = vi.fn()
    const unsubscribe = deviceSettings.subscribe(listener)
    deviceSettings.update({ theme: 'dark' })
    unsubscribe()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(SETTINGS_KEY)).toContain('"dark"')
    expect(deviceSettings.get().theme).toBe('dark')
  })

  it('stops notifying after unsubscribe', () => {
    const listener = vi.fn()
    deviceSettings.subscribe(listener)()
    deviceSettings.update({ language: 'id' })
    expect(listener).not.toHaveBeenCalled()
  })

  it('returns the same object until the settings change', () => {
    deviceSettings.update({ language: 'en' })
    const first = deviceSettings.get()
    expect(deviceSettings.get()).toBe(first)

    deviceSettings.update({ language: 'id' })
    expect(deviceSettings.get()).not.toBe(first)
  })

  it('notices a change made in another tab', () => {
    const listener = vi.fn()
    const unsubscribe = deviceSettings.subscribe(listener)
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'light' }))
    window.dispatchEvent(new StorageEvent('storage', { key: SETTINGS_KEY }))
    unsubscribe()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(deviceSettings.get().theme).toBe('light')
  })
})
