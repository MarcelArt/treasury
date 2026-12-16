import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Mock } from 'vitest'
import { registerServiceWorker } from './register-sw'

interface FakeWorkbox {
  url: string
  listeners: Map<string, () => void>
  register: Mock
  update: Mock
  messageSkipWaiting: Mock
}

const fake = vi.hoisted(() => ({ created: [] as FakeWorkbox[], loaded: false }))

vi.mock('workbox-window', () => {
  fake.loaded = true
  return {
    Workbox: class {
      listeners = new Map<string, () => void>()
      register = vi.fn(async () => undefined)
      update = vi.fn(async () => undefined)
      messageSkipWaiting = vi.fn()
      constructor(public url: string) {
        fake.created.push(this)
      }
      addEventListener(type: string, listener: () => void) {
        this.listeners.set(type, listener)
      }
    },
  }
})

function stubServiceWorkerSupport() {
  Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true })
}

beforeEach(() => {
  fake.created.length = 0
})

afterEach(() => {
  vi.unstubAllEnvs()
  Reflect.deleteProperty(navigator, 'serviceWorker')
  Reflect.deleteProperty(document, 'visibilityState')
})

describe('registerServiceWorker', () => {
  it('does nothing outside a production build', async () => {
    stubServiceWorkerSupport()

    await registerServiceWorker(vi.fn())

    expect(fake.created).toHaveLength(0)
    // Not even loaded: the server can't load it (the root route runs there too).
    expect(fake.loaded).toBe(false)
  })

  it('does nothing where the browser has no service workers', async () => {
    vi.stubEnv('PROD', true)

    await registerServiceWorker(vi.fn())

    expect(fake.created).toHaveLength(0)
  })

  it('registers /sw.js in a production build', async () => {
    vi.stubEnv('PROD', true)
    stubServiceWorkerSupport()

    await registerServiceWorker(vi.fn())

    expect(fake.created).toHaveLength(1)
    expect(fake.created[0].url).toBe('/sw.js')
    expect(fake.created[0].register).toHaveBeenCalledOnce()
  })

  it('offers a reload when a new version is waiting, and hands over only when it is used', async () => {
    vi.stubEnv('PROD', true)
    stubServiceWorkerSupport()
    const showUpdateToast = vi.fn<(reload: () => void) => void>()

    await registerServiceWorker(showUpdateToast)
    const [wb] = fake.created
    wb.listeners.get('waiting')!()

    expect(showUpdateToast).toHaveBeenCalledWith(expect.any(Function))
    expect(wb.messageSkipWaiting).not.toHaveBeenCalled()
    expect(wb.listeners.has('controlling')).toBe(false)

    const reload = showUpdateToast.mock.calls[0][0]
    reload()

    expect(wb.messageSkipWaiting).toHaveBeenCalledOnce()
    // The page reloads once the new worker controls it.
    expect(wb.listeners.has('controlling')).toBe(true)
  })

  it('looks for a new version when the page is shown again', async () => {
    vi.stubEnv('PROD', true)
    stubServiceWorkerSupport()

    await registerServiceWorker(vi.fn())
    const [wb] = fake.created
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))

    expect(wb.update).toHaveBeenCalledOnce()
  })
})
