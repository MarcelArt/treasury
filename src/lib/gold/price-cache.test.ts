import { describe, expect, it, vi } from 'vitest'
import { makeGoldPriceSnapshot } from '#/test/factories'
import { GOLD_PRICE_CACHE_KEY, goldPriceCache } from './price-cache'

describe('goldPriceCache', () => {
  it('returns null when nothing is cached', () => {
    expect(goldPriceCache.read()).toBeNull()
  })

  it('writes and reads back a valid gold price snapshot', () => {
    const snapshot = makeGoldPriceSnapshot()
    goldPriceCache.write(snapshot)

    expect(localStorage.getItem(GOLD_PRICE_CACHE_KEY)).toBeTruthy()
    expect(goldPriceCache.read()).toEqual(snapshot)
  })

  it('ignores corrupt JSON and schema-invalid payloads safely', () => {
    localStorage.setItem(GOLD_PRICE_CACHE_KEY, '{not-json')
    expect(goldPriceCache.read()).toBeNull()

    localStorage.setItem(GOLD_PRICE_CACHE_KEY, JSON.stringify({ id: 'bad', retrievedAt: 123 }))
    expect(goldPriceCache.read()).toBeNull()
  })

  it('clears the cached snapshot', () => {
    goldPriceCache.write(makeGoldPriceSnapshot())
    goldPriceCache.clear()
    expect(goldPriceCache.read()).toBeNull()
  })

  it('tolerates localStorage errors without throwing', () => {
    const getSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    })
    const removeSpy = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError')
    })

    try {
      expect(goldPriceCache.read()).toBeNull()
      expect(() => goldPriceCache.write(makeGoldPriceSnapshot())).not.toThrow()
      expect(() => goldPriceCache.clear()).not.toThrow()
    } finally {
      getSpy.mockRestore()
      setSpy.mockRestore()
      removeSpy.mockRestore()
    }
  })
})
