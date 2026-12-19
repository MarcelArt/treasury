import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '#/test/render-app'
import type { RenderAppOptions } from '#/test/render-app'
import { makeEntry, makeWallet } from '#/test/factories'
import { SyncContext } from '#/features/sync/SyncProvider'
import type { SyncApi } from '#/features/sync/SyncProvider'
import { saveTextFile } from '#/lib/backup/download'
import { exportLedgerJson, parseLedgerJson } from '#/lib/backup/json-backup'
import { useWallets } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { BackupSection } from './BackupSection'

vi.mock('#/lib/backup/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#/lib/backup/download')>()),
  saveTextFile: vi.fn(async () => {}),
}))

/** 2026-12-12, 10:00 in Jakarta, where the tests run. */
const NOW = Date.parse('2026-12-12T03:00:00.000Z')

/** A backup with 2 wallets and 3 entries, saved on 1 December 2026. */
function backupFile(name = 'treasury-backup-2026-12-01.json') {
  const text = exportLedgerJson(
    {
      wallets: [makeWallet({ id: 'f1', name: 'Dompet' }), makeWallet({ id: 'f2', name: 'Usaha' })],
      entries: [
        makeEntry({ id: 'fe1', walletId: 'f1' }),
        makeEntry({ id: 'fe2', walletId: 'f1' }),
        makeEntry({ id: 'fe3', walletId: 'f2' }),
      ],
      goldHoldings: [],
    },
    '2026-12-01T05:00:00.000Z',
  )
  return new File([text], name, { type: 'application/json' })
}

/** Every wallet, as a list, so a test can see an import land. */
function WalletNames() {
  const wallets = useWallets({ includeArchived: true })
  return <ul aria-label="Wallet names">{wallets?.map((w) => <li key={w.id}>{w.name}</li>)}</ul>
}

async function renderBackup(opts: Pick<RenderAppOptions, 'seed' | 'language'> = {}) {
  const sync: SyncApi = {
    state: { phase: 'idle', lastSyncedAt: null, error: null },
    pending: 0,
    syncNow: vi.fn(async () => {}),
    trigger: vi.fn(async () => {}),
  }
  const rendered = await renderApp(
    <SyncContext.Provider value={sync}>
      <BackupSection />
      <WalletNames />
    </SyncContext.Provider>,
    { path: '/settings', services: { now: () => NOW }, ...opts },
  )
  return { ...rendered, sync, user: userEvent.setup() }
}

async function seedOld(repo: LedgerRepo) {
  const old = await repo.createWallet({ name: 'Old', currency: 'IDR' })
  await repo.addEntry({ walletId: old.id, kind: 'expense', amount: 1_000, description: 'Kopi', tags: [] })
}

const walletNames = () =>
  within(screen.getByRole('list', { name: 'Wallet names' }))
    .queryAllByRole('listitem')
    .map((li) => li.textContent)

describe('BackupSection', () => {
  it('(a) exports the complete ledger as treasury-backup-<local date>.json', async () => {
    const { user } = await renderBackup({ seed: seedOld })

    await user.click(screen.getByRole('button', { name: /^Export JSON/ }))

    await waitFor(() => expect(saveTextFile).toHaveBeenCalledTimes(1))
    const [name, text, mime] = vi.mocked(saveTextFile).mock.calls[0]
    expect(name).toBe('treasury-backup-2026-12-12.json')
    expect(mime).toBe('application/json')
    const doc = parseLedgerJson(text)
    expect(doc.savedAt).toBe('2026-12-12T03:00:00.000Z')
    expect(doc.wallets.map((w) => w.name)).toEqual(['Old'])
    expect(doc.entries).toHaveLength(1)
  })

  it('exports the entries as treasury-entries-<local date>.csv', async () => {
    const { user } = await renderBackup({ seed: seedOld })

    await user.click(screen.getByRole('button', { name: /^Export CSV/ }))

    await waitFor(() => expect(saveTextFile).toHaveBeenCalledTimes(1))
    const [name, text, mime] = vi.mocked(saveTextFile).mock.calls[0]
    expect(name).toBe('treasury-entries-2026-12-12.csv')
    expect(mime).toBe('text/csv;charset=utf-8')
    expect(text).toMatch(/^﻿entry_id,wallet_id,/)
    expect(text).toContain(',Old,IDR,expense,10,Kopi,')
  })

  it('(b) previews a JSON backup, merges it on Merge, reports in a toast and syncs', async () => {
    const { user, sync } = await renderBackup()

    await user.upload(screen.getByLabelText('Import a backup…'), backupFile())

    const sheet = await screen.findByRole('dialog', { name: 'Import backup' })
    expect(within(sheet).getByText('treasury-backup-2026-12-01.json')).toBeInTheDocument()
    expect(await within(sheet).findByText('2 wallets, 3 entries, exported December 1, 2026')).toBeInTheDocument()
    expect(within(sheet).getByRole('group', { name: 'How should this file be imported?' })).toBeInTheDocument()

    await user.click(within(sheet).getByRole('button', { name: /^Merge/ }))

    expect(await screen.findByText('Imported: 2 wallets added and 3 entries added.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(walletNames()).toEqual(['Dompet', 'Usaha']))
    expect(sync.trigger).toHaveBeenCalledWith('manual')
  })

  it('(c) asks before Replace, then makes the ledger the file', async () => {
    const { user, sync, repo } = await renderBackup({ seed: seedOld })
    await waitFor(() => expect(walletNames()).toEqual(['Old']))

    await user.upload(screen.getByLabelText('Import a backup…'), backupFile())
    const sheet = await screen.findByRole('dialog', { name: 'Import backup' })
    await user.click(await within(sheet).findByRole('button', { name: /^Replace everything/ }))

    const confirm = await screen.findByRole('alertdialog', { name: 'Replace your whole ledger?' })
    expect(confirm).toHaveAccessibleDescription(
      "This removes 1 wallet and 1 entry that aren't in the file, on this device and in Drive at the next sync.",
    )
    expect((await repo.snapshot()).wallets.map((w) => w.name)).toEqual(['Old'])

    // Cancel goes back to the choice; nothing was written.
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    const again = await screen.findByRole('dialog', { name: 'Import backup' })
    await user.click(within(again).getByRole('button', { name: /^Replace everything/ }))
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Replace everything' }),
    )

    expect(
      await screen.findByText('Imported: 2 wallets added, 3 entries added, 1 wallet removed, and 1 entry removed.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(walletNames()).toEqual(['Dompet', 'Usaha']))
    expect(sync.trigger).toHaveBeenCalledTimes(1)
    expect(sync.trigger).toHaveBeenCalledWith('manual')
  })

  it('(d) lists the problems of an invalid CSV, at most five, and writes nothing', async () => {
    const { user, sync, repo } = await renderBackup({ seed: seedOld })
    const before = await repo.snapshot()
    const rows = Array.from({ length: 7 }, (_, i) => `refund,${i + 1},Kopi,2026-01-02T03:04:05Z,Personal,IDR`)
    const csv = ['kind,amount,description,occurred_at,wallet_name,wallet_currency', ...rows].join('\n')

    await user.upload(screen.getByLabelText('Import a backup…'), new File([csv], 'mine.csv', { type: 'text/csv' }))

    const alert = await within(await screen.findByRole('dialog', { name: 'Import backup' })).findByRole('alert')
    expect(alert).toHaveTextContent("This file can't be imported")
    expect(alert).toHaveTextContent('Nothing was changed.')
    const items = within(alert).getAllByRole('listitem').map((li) => li.textContent)
    expect(items).toHaveLength(5)
    expect(items[0]).toBe('Row 2: Kind “refund” must be income or expense.')
    expect(alert).toHaveTextContent('+2 more')
    expect(screen.queryByRole('button', { name: /^Merge/ })).not.toBeInTheDocument()

    // The × key in the header; the wide key at the bottom closes too.
    await user.click(screen.getAllByRole('button', { name: 'Close' })[0])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await repo.snapshot()).toEqual(before)
    expect(sync.trigger).not.toHaveBeenCalled()
  })

  it('detects JSON by its content when the file has no extension, and speaks Indonesian', async () => {
    const { user } = await renderBackup({ language: 'id' })

    await user.upload(screen.getByLabelText('Impor cadangan…'), backupFile('cadangan'))

    const sheet = await screen.findByRole('dialog', { name: 'Impor cadangan' })
    expect(await within(sheet).findByText('2 dompet, 3 entri, diekspor 1 Desember 2026')).toBeInTheDocument()
  })

  it('names Indonesian rows in an invalid file', async () => {
    const { user } = await renderBackup({ language: 'id' })
    const csv = 'kind,amount,description,occurred_at,wallet_name,wallet_currency\nexpense,abc,Kopi,2026-01-02,Personal,IDR'

    await user.upload(screen.getByLabelText('Impor cadangan…'), new File([csv], 'x.csv', { type: 'text/csv' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('listitem')).toHaveTextContent(
      'Baris 2: Jumlah “abc” harus angka positif dengan paling banyak 2 desimal, seperti 1250000.50.',
    )
  })
})
