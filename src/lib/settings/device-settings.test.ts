import { describe, expect, it, vi } from 'vitest'
import { SETTINGS_KEY, defaultSettings, deviceSettings } from './device-settings'

describe('defaultSettings', () => {
  it('picks Indonesian for an Indonesian browser and English otherwise', () => {
    expect(defaultSettings('id-ID').language).toBe('id')
    expect(defaultSettings('id').language).toBe('id')
    expect(defaultSettings('en-GB').language).toBe('en')
    expect(defaultSettings('nl-NL').language).toBe('en')
  })

  it('follows the system theme, has no last wallet, and starts with an expanded sidebar', () => {
    expect(defaultSettings('en')).toEqual({
      language: 'en',
      theme: 'system',
      lastWalletId: null,
      sidebarCollapsed: false,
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
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ theme: 'purple', language: 'id', lastWalletId: 'w1' }))
    expect(deviceSettings.get()).toEqual({
      theme: 'system',
      language: 'id',
      lastWalletId: 'w1',
      sidebarCollapsed: false,
    })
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
