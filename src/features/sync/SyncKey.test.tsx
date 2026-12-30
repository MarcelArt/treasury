import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from '#/features/feedback/toast-store'
import { en } from '#/lib/i18n/messages.en'
import { DeviceProviders } from '#/lib/settings/device-providers'
import type { SyncState } from '#/lib/sync/sync-controller'
import { renderWithRouter } from '#/test/render'
import { SyncKey } from './SyncKey'
import { SyncContext } from './SyncProvider'
import type { SyncApi } from './SyncProvider'

async function renderKey(state: Omit<SyncState, 'lastSyncedAt'>, pending = 0) {
  const api: SyncApi = {
    state: { ...state, lastSyncedAt: new Date().toISOString() },
    pending,
    syncNow: vi.fn(async () => {}),
    trigger: vi.fn(async () => {}),
  }
  await renderWithRouter(
    <SyncContext.Provider value={api}>
      <SyncKey />
    </SyncContext.Provider>,
    { extraPaths: ['/settings'], wrapper: DeviceProviders },
  )
  return { api, key: await screen.findByRole('button', { name: 'Sync now' }) }
}

describe('SyncKey', () => {
  it('syncs on tap, says when it is done, and describes the status', async () => {
    const user = userEvent.setup()
    const { api, key } = await renderKey({ phase: 'idle', error: null })
    expect(key).toHaveAccessibleDescription('Synced · just now')
    expect(toast.get()).toBeNull()

    await user.click(key)
    expect(api.syncNow).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(toast.get()?.message).toBe(en.sync.done))
  })

  it('explains itself offline instead of syncing', async () => {
    const user = userEvent.setup()
    const { api, key } = await renderKey({ phase: 'offline', error: null }, 2)
    await user.click(key)
    expect(api.syncNow).not.toHaveBeenCalled()
    expect(toast.get()?.message).toBe(en.sync.offlineBody)
  })

  it('ignores taps while syncing', async () => {
    const user = userEvent.setup()
    const { api, key } = await renderKey({ phase: 'syncing', error: null })
    expect(key).toHaveAttribute('aria-busy', 'true')
    await user.click(key)
    expect(api.syncNow).not.toHaveBeenCalled()
  })

  it('points to Settings when a sync fails', async () => {
    const user = userEvent.setup()
    const { key } = await renderKey({ phase: 'error', error: 'remote-format' }, 1)
    await user.click(key)
    await waitFor(() => expect(toast.get()?.message).toBe(en.sync.remoteFormat))
    expect(toast.get()?.action?.label).toBe('Settings')
  })

  it('stays quiet when the popup is closed and Drive is still not connected', async () => {
    const user = userEvent.setup()
    const { api, key } = await renderKey({ phase: 'needs-reconnect', error: null })
    await user.click(key)
    await waitFor(() => expect(api.syncNow).toHaveBeenCalled())
    expect(toast.get()).toBeNull()
  })
})
