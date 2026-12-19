import Dexie from 'dexie'
import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { render, renderHook, screen, waitFor } from '@testing-library/react'
import {
  useAllEntries,
  useEntries,
  useEntry,
  useGoldHolding,
  useGoldHoldings,
  useLinkedGoldHoldingsByEntryId,
  usePendingCount,
  useTags,
  useTransferPair,
  useWallet,
  useWallets,
} from './hooks'
import { LedgerProvider, useLedger } from './ledger-context'
import { LedgerDb, deleteLedgerDb } from './ledger-db'
import { LedgerRepo } from './ledger-repo'

let db: LedgerDb
let repo: LedgerRepo

beforeEach(() => {
  db = new LedgerDb(`test-${crypto.randomUUID()}`)
  repo = new LedgerRepo(db)
})

afterEach(async () => {
  await db.delete()
})

function Wrapper({ children }: { children: ReactNode }) {
  return <LedgerProvider value={{ db, repo }}>{children}</LedgerProvider>
}

function WalletNames({ includeArchived }: { includeArchived?: boolean }) {
  const wallets = useWallets({ includeArchived })
  if (!wallets) return <p>loading</p>
  return (
    <ul>
      {wallets.map((w) => (
        <li key={w.id}>{w.name}</li>
      ))}
    </ul>
  )
}

const entry = (walletId: string, description: string, occurredAt: string) =>
  repo.addEntry({ walletId, kind: 'expense', amount: 100, description, tags: [], occurredAt })

describe('useWallets', () => {
  it('shows a new wallet as soon as it is written', async () => {
    render(<WalletNames />, { wrapper: Wrapper })
    await waitFor(() => expect(screen.queryByText('loading')).not.toBeInTheDocument())
    await repo.createWallet({ name: 'Catering', currency: 'IDR' })
    expect(await screen.findByText('Catering')).toBeInTheDocument()
  })

  it('hides archived wallets unless asked, and never returns deleted ones', async () => {
    const kept = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    const archived = await repo.createWallet({ name: 'old savings', currency: 'IDR' })
    const deleted = await repo.createWallet({ name: 'Gone', currency: 'IDR' })
    await repo.updateWallet(archived.id, { archived: true })
    await repo.deleteWallet(deleted.id)

    const active = renderHook(() => useWallets(), { wrapper: Wrapper })
    await waitFor(() => expect(active.result.current?.map((w) => w.id)).toEqual([kept.id]))

    // Sorted by name, ignoring case.
    const all = renderHook(() => useWallets({ includeArchived: true }), { wrapper: Wrapper })
    await waitFor(() => expect(all.result.current?.map((w) => w.name)).toEqual(['old savings', 'Personal']))
  })
})

describe('single-record hooks', () => {
  it('return the record, then null once it is deleted', async () => {
    const w = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    const e = await entry(w.id, 'Lunch', '2026-01-02T00:00:00.000Z')
    const { result } = renderHook(() => ({ wallet: useWallet(w.id), entry: useEntry(e.id) }), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.entry?.description).toBe('Lunch'))
    expect(result.current.wallet?.name).toBe('Personal')

    await repo.deleteEntry(e.id)
    await repo.deleteWallet(w.id)
    await waitFor(() => expect(result.current).toEqual({ wallet: null, entry: null }))
  })

  it('returns null for an id that does not exist', async () => {
    const { result } = renderHook(() => useWallet('nope'), { wrapper: Wrapper })
    await waitFor(() => expect(result.current).toBeNull())
  })
})

describe('entry lists', () => {
  it('list entries newest first, per wallet or for all wallets, without tombstones', async () => {
    const a = await repo.createWallet({ name: 'A', currency: 'IDR' })
    const b = await repo.createWallet({ name: 'B', currency: 'IDR' })
    await entry(a.id, 'a-old', '2026-01-01T00:00:00.000Z')
    await entry(b.id, 'b-mid', '2026-01-02T00:00:00.000Z')
    await entry(a.id, 'a-new', '2026-01-03T00:00:00.000Z')
    const gone = await entry(a.id, 'a-gone', '2026-01-04T00:00:00.000Z')
    await repo.deleteEntry(gone.id)

    const { result } = renderHook(() => ({ all: useAllEntries(), inA: useEntries(a.id) }), { wrapper: Wrapper })
    await waitFor(() => expect(result.current.all?.map((e) => e.description)).toEqual(['a-new', 'b-mid', 'a-old']))
    await waitFor(() => expect(result.current.inA?.map((e) => e.description)).toEqual(['a-new', 'a-old']))

    await entry(a.id, 'a-newest', '2026-01-05T00:00:00.000Z')
    await waitFor(() => expect(result.current.inA?.[0].description).toBe('a-newest'))
  })
})

describe('useTransferPair', () => {
  it('returns both halves, and null without a transfer', async () => {
    const a = await repo.createWallet({ name: 'A', currency: 'IDR' })
    const b = await repo.createWallet({ name: 'B', currency: 'IDR' })
    const pair = await repo.addTransfer({ fromWalletId: a.id, toWalletId: b.id, amount: 5, description: 'Move', tags: [] })

    const none = renderHook(() => useTransferPair(null), { wrapper: Wrapper })
    expect(none.result.current).toBeNull()

    const { result } = renderHook(() => useTransferPair(pair.transferId), { wrapper: Wrapper })
    await waitFor(() => expect(result.current?.expense.walletId).toBe(a.id))
    expect(result.current?.income.walletId).toBe(b.id)

    await repo.deleteEntry(pair.expense.id)
    await waitFor(() => expect(result.current).toBeNull())
  })
})

describe('usePendingCount and useTags', () => {
  it('follow writes live', async () => {
    const { result } = renderHook(() => ({ pending: usePendingCount(), tags: useTags() }), { wrapper: Wrapper })
    await waitFor(() => expect(result.current).toEqual({ pending: 0, tags: [] }))

    const w = await repo.createWallet({ name: 'A', currency: 'IDR' })
    await repo.addEntry({ walletId: w.id, kind: 'expense', amount: 1, description: 'x', tags: ['Food', 'snack'] })
    await repo.addEntry({ walletId: w.id, kind: 'income', amount: 1, description: 'y', tags: ['food'] })
    await repo.addGoldHolding({ brand: 'antam', weightGrams: 1, buyPrice: 1_700_000_00 })
    await waitFor(() =>
      expect(result.current).toEqual({
        pending: 4,
        tags: [
          { tag: 'food', count: 2 },
          { tag: 'snack', count: 1 },
        ],
      }),
    )
  })
})

describe('gold holding hooks', () => {
  it('reactively list holdings newest first, look up by id, and index linked holdings by entry id', async () => {
    const idr = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    const older = await repo.addGoldHolding({
      brand: 'antam',
      weightGrams: 1,
      buyPrice: 1_600_000_00,
      purchasedAt: '2026-01-01T00:00:00.000Z',
    })
    const newer = await repo.addGoldHolding({
      brand: 'ubs',
      weightGrams: 5,
      buyPrice: 8_000_000_00,
      purchasedAt: '2026-01-05T00:00:00.000Z',
      walletId: idr.id,
    })

    const { result } = renderHook(
      () => ({
        list: useGoldHoldings(),
        single: useGoldHolding(newer.id),
        missing: useGoldHolding('nope'),
        byEntry: useLinkedGoldHoldingsByEntryId(),
      }),
      { wrapper: Wrapper },
    )

    await waitFor(() => expect(result.current.list?.map((h) => h.id)).toEqual([newer.id, older.id]))
    expect(result.current.single?.id).toBe(newer.id)
    expect(result.current.missing).toBeNull()
    expect(result.current.byEntry?.get(newer.linkedEntryId!)?.id).toBe(newer.id)
    expect(result.current.byEntry?.size).toBe(1)

    // Deleting removes it from all live hooks
    await repo.deleteGoldHolding(newer.id)
    await waitFor(() => expect(result.current.list?.map((h) => h.id)).toEqual([older.id]))
    expect(result.current.single).toBeNull()
    expect(result.current.byEntry?.size).toBe(0)
  })
})

describe('LedgerProvider', () => {
  it('throws when useLedger is used outside it', () => {
    expect(() => renderHook(() => useLedger())).toThrow('<LedgerProvider>')
  })

  it("opens the account's database, survives StrictMode and closes on unmount", async () => {
    const accountId = `acc-${crypto.randomUUID()}`
    const { result, unmount } = renderHook(() => ({ ledger: useLedger(), wallets: useWallets() }), {
      wrapper: ({ children }) => (
        <StrictMode>
          <LedgerProvider accountId={accountId}>{children}</LedgerProvider>
        </StrictMode>
      ),
    })
    const { db: accountDb, accountId: given } = result.current.ledger
    expect(accountDb.name).toBe(`treasury-${accountId}`)
    expect(given).toBe(accountId)
    expect(accountDb.tables.map((t) => t.name).sort()).toEqual(['entries', 'goldHoldings', 'meta', 'wallets'])

    await result.current.ledger.repo.createWallet({ name: 'Personal', currency: 'IDR' })
    await waitFor(() => expect(result.current.wallets?.map((w) => w.name)).toEqual(['Personal']))

    unmount()
    expect(accountDb.isOpen()).toBe(false)
    expect(await Dexie.exists(`treasury-${accountId}`)).toBe(true)
    await deleteLedgerDb(accountId)
    expect(await Dexie.exists(`treasury-${accountId}`)).toBe(false)
  })

  it('opens a different database when the account changes', async () => {
    const first = `acc-${crypto.randomUUID()}`
    const second = `acc-${crypto.randomUUID()}`
    let accountId = first
    const { result, rerender, unmount } = renderHook(() => useLedger(), {
      wrapper: ({ children }) => <LedgerProvider accountId={accountId}>{children}</LedgerProvider>,
    })
    const firstDb = result.current.db
    await firstDb.open()

    accountId = second
    rerender()
    expect(result.current.db.name).toBe(`treasury-${second}`)
    expect(firstDb.isOpen()).toBe(false)

    unmount()
    await Promise.all([deleteLedgerDb(first), deleteLedgerDb(second)])
  })
})
