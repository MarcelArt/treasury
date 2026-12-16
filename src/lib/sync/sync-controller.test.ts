import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DriveAuthError, DriveOfflineError, DriveRateLimitError } from '#/lib/google/drive-client'
import { createSyncController } from './sync-controller'
import type { SyncControllerDeps } from './sync-controller'
import { SyncRemoteFormatError } from './sync-engine'
import type { SyncResult } from './sync-engine'

const SYNCED_AT = '2026-03-01T10:00:00.000Z'
const MINUTE = 60_000

function setup(overrides: Partial<SyncControllerDeps> = {}) {
  const env = { online: true, token: true, pending: 0 }
  const run = vi.fn(async (): Promise<SyncResult> => ({ uploaded: false, createdFile: false, appliedLocally: 0, syncedAt: SYNCED_AT }))
  const onAuthExpired = vi.fn()
  const controller = createSyncController({
    run,
    hasValidToken: () => env.token,
    isOnline: () => env.online,
    pendingCount: async () => env.pending,
    onAuthExpired,
    initialLastSyncedAt: null,
    ...overrides,
  })
  return { controller, run, onAuthExpired, env }
}

/** A `run` that waits until the test calls `finish`. */
function deferredRun() {
  let finish!: () => void
  const run = vi.fn(
    () =>
      new Promise<SyncResult>((resolve) => {
        finish = () => resolve({ uploaded: true, createdFile: false, appliedLocally: 0, syncedAt: SYNCED_AT })
      }),
  )
  return { run, finish: () => finish() }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('createSyncController', () => {
  it('(a) start() syncs once for "open" and reports the time', async () => {
    const { controller, run } = setup()
    const states: string[] = []
    controller.subscribe(() => states.push(controller.getState().phase))

    controller.start()
    await vi.advanceTimersByTimeAsync(0)

    expect(run).toHaveBeenCalledTimes(1)
    expect(states).toEqual(['syncing', 'idle'])
    expect(controller.getState()).toEqual({ phase: 'idle', lastSyncedAt: SYNCED_AT, error: null })
    controller.stop()
  })

  it('(b) an interval tick syncs only while changes are waiting', async () => {
    const { controller, run, env } = setup()
    controller.start()
    await vi.advanceTimersByTimeAsync(0)

    await vi.advanceTimersByTimeAsync(5 * MINUTE)
    expect(run).toHaveBeenCalledTimes(1)

    env.pending = 2
    await vi.advanceTimersByTimeAsync(5 * MINUTE)
    expect(run).toHaveBeenCalledTimes(2)
    controller.stop()
  })

  it('(c) without a valid token it asks for a reconnect and makes no request', async () => {
    const { controller, run, env } = setup()
    env.token = false

    await controller.trigger('manual')

    expect(controller.getState().phase).toBe('needs-reconnect')
    expect(run).not.toHaveBeenCalled()
  })

  it('(d) offline it reports offline, and syncs when the connection returns', async () => {
    const { controller, run, env } = setup()
    env.online = false
    controller.start()
    await vi.advanceTimersByTimeAsync(0)

    expect(controller.getState().phase).toBe('offline')
    expect(run).not.toHaveBeenCalled()

    env.online = true
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(0)
    expect(run).toHaveBeenCalledTimes(1)
    expect(controller.getState().phase).toBe('idle')

    window.dispatchEvent(new Event('offline'))
    expect(controller.getState().phase).toBe('offline')
    controller.stop()
  })

  it('(e) triggers during a run add exactly one follow-up run', async () => {
    const { run, finish } = deferredRun()
    const { controller } = setup({ run })

    const first = controller.trigger('manual')
    await vi.advanceTimersByTimeAsync(0)
    const second = controller.trigger('manual')
    const third = controller.trigger('manual')
    expect(controller.getState().phase).toBe('syncing')

    finish()
    await first
    await vi.advanceTimersByTimeAsync(0)
    expect(run).toHaveBeenCalledTimes(2)
    finish()
    await Promise.all([second, third])

    expect(run).toHaveBeenCalledTimes(2)
    expect(controller.getState().phase).toBe('idle')
  })

  it('a queued interval follow-up still syncs when a manual trigger joins it', async () => {
    const { run, finish } = deferredRun()
    const { controller } = setup({ run })

    const first = controller.trigger('open')
    await vi.advanceTimersByTimeAsync(0)
    void controller.trigger('interval') // nothing pending: alone it would skip
    const manual = controller.trigger('manual')
    finish()
    await first
    await vi.advanceTimersByTimeAsync(0)
    finish()
    await manual

    expect(run).toHaveBeenCalledTimes(2)
  })

  it('(f) an expired token clears it and asks for a reconnect', async () => {
    const { controller, onAuthExpired } = setup({ run: vi.fn(async () => Promise.reject(new DriveAuthError('401', 401))) })

    await controller.trigger('manual')

    expect(onAuthExpired).toHaveBeenCalledTimes(1)
    expect(controller.getState()).toMatchObject({ phase: 'needs-reconnect', error: null })
  })

  it('(g) a rate limit retries after 30 s, then 60 s, and the backoff resets after a success', async () => {
    const limited = () => Promise.reject(new DriveRateLimitError('slow down', 429))
    const ok = async (): Promise<SyncResult> => ({ uploaded: true, createdFile: false, appliedLocally: 0, syncedAt: SYNCED_AT })
    const run = vi.fn<() => Promise<SyncResult>>().mockImplementationOnce(limited).mockImplementationOnce(limited).mockImplementationOnce(ok)
    const { controller } = setup({ run })

    await controller.trigger('manual')
    expect(controller.getState()).toMatchObject({ phase: 'error', error: 'rate-limited' })

    await vi.advanceTimersByTimeAsync(30_000 - 1)
    expect(run).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(run).toHaveBeenCalledTimes(2)

    await vi.advanceTimersByTimeAsync(60_000 - 1)
    expect(run).toHaveBeenCalledTimes(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(run).toHaveBeenCalledTimes(3)
    expect(controller.getState()).toMatchObject({ phase: 'idle', error: null })

    run.mockImplementationOnce(limited).mockImplementationOnce(ok)
    await controller.trigger('manual')
    await vi.advanceTimersByTimeAsync(30_000)
    expect(run).toHaveBeenCalledTimes(5)
    expect(controller.getState().phase).toBe('idle')
  })

  it('caps the backoff at 15 minutes', async () => {
    const run = vi.fn(() => Promise.reject(new DriveRateLimitError('slow down', 429)))
    const { controller } = setup({ run })

    await controller.trigger('manual')
    // 30 s, 1, 2, 4, 8, then 15 min each time.
    for (const ms of [30_000, MINUTE, 2 * MINUTE, 4 * MINUTE, 8 * MINUTE, 15 * MINUTE, 15 * MINUTE]) {
      const before = run.mock.calls.length
      await vi.advanceTimersByTimeAsync(ms - 1)
      expect(run).toHaveBeenCalledTimes(before)
      await vi.advanceTimersByTimeAsync(1)
      expect(run).toHaveBeenCalledTimes(before + 1)
    }
  })

  it('(h) going to the background syncs while changes are waiting', async () => {
    const { controller, run, env } = setup()
    controller.start()
    await vi.advanceTimersByTimeAsync(0)
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')

    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(run).toHaveBeenCalledTimes(1) // nothing waiting

    env.pending = 3
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(run).toHaveBeenCalledTimes(2)

    visibility.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(run).toHaveBeenCalledTimes(2)
    controller.stop()
  })

  it('reports a Drive file problem without retrying, and other failures as unknown', async () => {
    const run = vi.fn(() => Promise.reject(new SyncRemoteFormatError('not a ledger')))
    const { controller } = setup({ run })

    await controller.trigger('manual')
    expect(controller.getState()).toMatchObject({ phase: 'error', error: 'remote-format' })
    await vi.advanceTimersByTimeAsync(60 * MINUTE)
    expect(run).toHaveBeenCalledTimes(1)

    run.mockImplementationOnce(() => Promise.reject(new Error('boom')))
    await controller.trigger('manual')
    expect(controller.getState()).toMatchObject({ phase: 'error', error: 'unknown' })
  })

  it('reports offline when a request never reaches Drive', async () => {
    const { controller } = setup({ run: vi.fn(() => Promise.reject(new DriveOfflineError('Failed to fetch'))) })

    await controller.trigger('manual')

    expect(controller.getState().phase).toBe('offline')
  })

  it('starts from the given last-synced time', () => {
    const { controller } = setup({ initialLastSyncedAt: '2026-02-01T00:00:00.000Z' })
    expect(controller.getState()).toEqual({ phase: 'idle', lastSyncedAt: '2026-02-01T00:00:00.000Z', error: null })
  })

  it('stop() ends the interval, the listeners and queued follow-ups', async () => {
    const { run, finish } = deferredRun()
    const { controller, env } = setup({ run })
    controller.start()
    await vi.advanceTimersByTimeAsync(0)
    const followUp = controller.trigger('manual')

    controller.stop()
    finish()
    await followUp
    env.pending = 5
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(10 * MINUTE)

    expect(run).toHaveBeenCalledTimes(1)
  })
})
