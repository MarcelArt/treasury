import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { TEST_SESSION, createFakeServices, servicesWrapper } from '#/test/services'
import { SessionProvider } from '#/features/auth/SessionProvider'
import { toast } from '#/features/feedback/toast-store'
import { LedgerProvider } from '#/lib/db/ledger-context'
import { LedgerDb } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { AuthError } from '#/lib/google/auth-client'
import { sessionStore } from '#/lib/google/session'
import { id } from '#/lib/i18n/messages.id'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { deviceSettings } from '#/lib/settings/device-settings'
import type { SyncState } from '#/lib/sync/sync-controller'
import { SyncIndicator } from './SyncIndicator'
import { SyncContext, SyncProvider } from './SyncProvider'
import type { SyncApi } from './SyncProvider'
import { SyncSection } from './SyncSection'

const fiveMinutesAgo = () => new Date(Date.now() - 5 * 60_000 - 1_000).toISOString()

interface Row {
  name: string
  state: Omit<SyncState, 'lastSyncedAt'>
  pending: number
  /** The compact status text, or the Sync now key while Drive is not connected. */
  en: string
  id: string
  /** Text the Settings section adds, and its one action (null: none). */
  enBody: string
  idBody: string
  enAction: string | null
  idAction: string | null
}

const ROWS: Row[] = [
  {
    name: 'syncing',
    state: { phase: 'syncing', error: null },
    pending: 2,
    en: 'Syncing…',
    id: id.sync.syncing,
    enBody: 'Exchanging changes with Drive…',
    idBody: id.sync.syncingBody,
    enAction: null,
    idAction: null,
  },
  {
    name: 'idle, nothing waiting',
    state: { phase: 'idle', error: null },
    pending: 0,
    en: 'Synced · 5 min. ago',
    id: 'Tersinkron · 5 mnt lalu',
    enBody: 'Everything is in Drive.',
    idBody: id.sync.syncedBody,
    enAction: 'Sync now',
    idAction: id.sync.syncNow,
  },
  {
    name: 'idle, changes waiting',
    state: { phase: 'idle', error: null },
    pending: 3,
    en: '3 changes waiting',
    id: '3 perubahan menunggu',
    enBody: 'These changes are saved on this device and go to Drive at the next sync.',
    idBody: id.sync.waitingBody,
    enAction: 'Sync now',
    idAction: id.sync.syncNow,
  },
  {
    name: 'offline',
    state: { phase: 'offline', error: null },
    pending: 3,
    en: 'Offline · 3 waiting',
    id: 'Luring · 3 menunggu',
    enBody: "Changes are saved on this device and will sync when you're online.",
    idBody: id.sync.offlineBody,
    enAction: null,
    idAction: null,
  },
  {
    name: 'needs reconnect',
    state: { phase: 'needs-reconnect', error: null },
    pending: 1,
    en: 'Sync now',
    id: 'Sinkronkan',
    enBody:
      'Google asks Treasury to connect to Drive again about once an hour. Tap Sync now to connect and sync. Your changes stay safe on this device until then.',
    idBody: id.sync.reconnectBody,
    enAction: 'Sync now',
    idAction: id.sync.syncNow,
  },
  {
    name: 'rate limited',
    state: { phase: 'error', error: 'rate-limited' },
    pending: 1,
    en: 'Drive is busy, retrying',
    id: 'Drive sibuk, mencoba lagi',
    enBody: 'Drive asked Treasury to slow down. It will retry by itself.',
    idBody: id.sync.rateLimitedBody,
    enAction: 'Retry',
    idAction: id.sync.retry,
  },
  {
    name: 'remote format',
    state: { phase: 'error', error: 'remote-format' },
    pending: 1,
    en: 'Drive file problem',
    id: 'Masalah berkas Drive',
    enBody:
      "Treasury can't read treasury-data.json in Drive, so it won't write over it. Your device copy is untouched. Restore an earlier version of the file in Drive, or move it to the trash and tap Retry to write a new one from this device.",
    idBody: id.sync.remoteFormatBody,
    enAction: 'Retry',
    idAction: id.sync.retry,
  },
]

function renderWithState(row: Row) {
  const api: SyncApi = {
    state: { ...row.state, lastSyncedAt: fiveMinutesAgo() },
    pending: row.pending,
    syncNow: vi.fn(async () => {}),
    trigger: vi.fn(async () => {}),
  }
  render(
    <DeviceProviders>
      <SyncContext.Provider value={api}>
        <div data-testid="indicator">
          <SyncIndicator />
        </div>
        <SyncSection />
      </SyncContext.Provider>
    </DeviceProviders>,
  )
  return api
}

describe('SyncIndicator and SyncSection', () => {
  describe.each(['en', 'id'] as const)('in %s', (language) => {
    it.each(ROWS)('$name', async (row) => {
      const user = userEvent.setup()
      if (language === 'id') deviceSettings.update({ language: 'id' })
      const api = renderWithState(row)
      const compact = row[language]
      const body = language === 'en' ? row.enBody : row.idBody
      const action = language === 'en' ? row.enAction : row.idAction

      const indicator = screen.getByTestId('indicator')
      const syncNowName = language === 'en' ? 'Sync now' : id.sync.syncNow
      if (row.state.phase === 'needs-reconnect') {
        expect(within(indicator).getByRole('button', { name: compact })).toBeInTheDocument()
      } else {
        expect(within(indicator).getByRole('status')).toHaveTextContent(compact)
        // Sync now stays one tap away on the indicator, except while syncing or offline.
        const canSync = row.state.phase !== 'syncing' && row.state.phase !== 'offline'
        expect(within(indicator).queryAllByRole('button', { name: syncNowName })).toHaveLength(canSync ? 1 : 0)
      }

      const section = screen.getByRole('region', { name: language === 'en' ? 'Sync' : id.sync.title })
      expect(within(section).getByText(body)).toBeInTheDocument()
      expect(within(section).getByText(language === 'en' ? 'My Drive › .treasury › treasury-data.json' : id.sync.drivePath))
        .toBeInTheDocument()
      const buttons = within(section).queryAllByRole('button')
      expect(buttons.map((b) => b.textContent)).toEqual(action ? [action] : [])
      if (action) {
        await user.click(buttons[0])
        expect(api.syncNow).toHaveBeenCalledTimes(1)
      }
    })
  })

  it('says when it last synced while changes wait, and "just now" under a minute', () => {
    const api: SyncApi = {
      state: { phase: 'idle', error: null, lastSyncedAt: fiveMinutesAgo() },
      pending: 1,
      syncNow: vi.fn(async () => {}),
      trigger: vi.fn(async () => {}),
    }
    const { rerender } = render(
      <DeviceProviders>
        <SyncContext.Provider value={api}>
          <SyncSection />
        </SyncContext.Provider>
      </DeviceProviders>,
    )
    expect(screen.getByText('Last synced 5 minutes ago')).toBeInTheDocument()
    expect(screen.getByText('1 change waiting')).toBeInTheDocument()

    rerender(
      <DeviceProviders>
        <SyncContext.Provider value={{ ...api, pending: 0, state: { ...api.state, lastSyncedAt: new Date().toISOString() } }}>
          <SyncIndicator />
        </SyncContext.Provider>
      </DeviceProviders>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Synced · just now')
  })

  it('renders nothing outside a SyncProvider', () => {
    const { container } = render(
      <DeviceProviders>
        <SyncIndicator />
      </DeviceProviders>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})

describe('Sync now without a valid token', () => {
  /** Signed in, but the token has run out: the state after an hour. */
  async function renderExpired() {
    sessionStore.setSession(TEST_SESSION)
    const db = new LedgerDb(`test-${crypto.randomUUID()}`)
    onTestFinished(() => db.delete())
    const repo = new LedgerRepo(db)
    await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    const fakes = createFakeServices()
    await renderWithRouter(
      <SessionProvider>
        <LedgerProvider value={{ db, repo, accountId: TEST_SESSION.accountId }}>
          <SyncProvider>
            <SyncIndicator />
          </SyncProvider>
        </LedgerProvider>
      </SessionProvider>,
      { wrapper: servicesWrapper(fakes.services) },
    )
    return { ...fakes, repo }
  }

  it('never opens the popup by itself; a tap reconnects with the account preselected, then syncs', async () => {
    const user = userEvent.setup()
    const { auth, drive, repo } = await renderExpired()

    const key = await screen.findByRole('button', { name: 'Sync now' })
    expect(auth.calls).toEqual([])
    expect(drive.calls).toEqual([])

    await user.click(key)

    expect(await screen.findByText('Synced · just now')).toHaveAttribute('role', 'status')
    expect(auth.calls).toEqual([{ loginHint: TEST_SESSION.email, prompt: '' }])
    // reconnect() checks the account (getAbout) before the sync starts (findByRole).
    expect(drive.calls.slice(0, 2)).toEqual(['getAbout', 'findByRole'])
    expect(drive.ledger().wallets).toHaveLength(1)
    expect(await repo.pendingCount()).toBe(0)
  })

  it('says so when the popup returns another Google account, and does not sync', async () => {
    const user = userEvent.setup()
    const { drive } = await renderExpired()
    drive.user = { ...drive.user, permissionId: 'someone-else' }

    await user.click(await screen.findByRole('button', { name: 'Sync now' }))

    await waitFor(() =>
      expect(toast.get()?.message).toBe("That's a different Google account. Choose ani@example.com to reconnect."),
    )
    expect(drive.calls).toEqual(['getAbout'])
    expect(screen.getByRole('button', { name: 'Sync now' })).toBeInTheDocument()
  })

  it('stays quiet when the person closes the popup', async () => {
    const user = userEvent.setup()
    const { auth, drive } = await renderExpired()
    auth.nextResult = new AuthError('popup_closed')

    await user.click(await screen.findByRole('button', { name: 'Sync now' }))

    await waitFor(() => expect(auth.calls).toHaveLength(1))
    expect(toast.get()).toBeNull()
    expect(drive.calls).toEqual([])
  })
})
