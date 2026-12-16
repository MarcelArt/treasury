import { afterEach, describe, expect, it, vi } from 'vitest'
import { isStoragePersisted, requestPersistentStorage } from './storage'

function stubStorage(storage: unknown) {
  Object.defineProperty(navigator, 'storage', { value: storage, configurable: true })
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage')
})

describe('requestPersistentStorage', () => {
  it('asks the browser to keep the storage', async () => {
    const persist = vi.fn(async () => true)
    stubStorage({ persist })

    await requestPersistentStorage()

    expect(persist).toHaveBeenCalledOnce()
  })

  it('ignores a refusal and browsers without the API', async () => {
    stubStorage({ persist: async () => Promise.reject(new Error('denied')) })
    await expect(requestPersistentStorage()).resolves.toBeUndefined()

    stubStorage(undefined)
    await expect(requestPersistentStorage()).resolves.toBeUndefined()
  })
})

describe('isStoragePersisted', () => {
  it("reports the browser's answer, and false when it can't say", async () => {
    stubStorage({ persisted: async () => true })
    await expect(isStoragePersisted()).resolves.toBe(true)

    stubStorage({ persisted: async () => Promise.reject(new Error('nope')) })
    await expect(isStoragePersisted()).resolves.toBe(false)

    stubStorage(undefined)
    await expect(isStoragePersisted()).resolves.toBe(false)
  })
})
