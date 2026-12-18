import { useState } from 'react'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { TABLET_QUERY } from '#/features/shell/use-is-tablet'
import { renderApp } from '#/test/render-app'
import { HistoryScreen } from './HistoryScreen'
import type { HistoryFilters } from './history-filters'

interface SeedIds {
  walletA: string
  walletB: string
  archivedWallet: string
  kopiId: string
  incomeAId: string
}

function createHarness(initial: HistoryFilters = {}) {
  const onFiltersChange = vi.fn<(next: HistoryFilters, opts?: { replace?: boolean }) => void>()
  function Harness() {
    const [filters, setFilters] = useState<HistoryFilters>(initial)
    return (
      <HistoryScreen
        filters={filters}
        onFiltersChange={(next, opts) => {
          onFiltersChange(next, opts)
          setFilters(next)
        }}
      />
    )
  }
  return { Harness, onFiltersChange }
}

/** Seeds 250 non-deleted entries across wallet A, wallet B, and an archived wallet, including a transfer pair. */
async function seed250(repo: LedgerRepo, ids: SeedIds) {
  const walletA = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  const walletB = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  const archived = await repo.createWallet({ name: 'Old Jar', currency: 'IDR' })
  await repo.updateWallet(archived.id, { archived: true })

  ids.walletA = walletA.id
  ids.walletB = walletB.id
  ids.archivedWallet = archived.id

  // 1 transfer pair (= 2 entries: 1 expense in A + 1 income in B)
  await repo.addTransfer({
    fromWalletId: walletA.id,
    toWalletId: walletB.id,
    amount: 500_000,
    description: 'Modal katering',
    tags: ['modal'],
    occurredAt: '2026-01-15T11:00:00.000Z',
  })

  // 2 matching "kopi" expenses in A and B
  const kopi = await repo.addEntry({
    walletId: walletA.id,
    kind: 'expense',
    amount: 250_000,
    description: 'Kopi Susu Pagi',
    tags: ['minum'],
    occurredAt: '2026-01-15T10:30:00.000Z',
  })
  ids.kopiId = kopi.id

  await repo.addEntry({
    walletId: walletB.id,
    kind: 'expense',
    amount: 300_000,
    description: 'Es Americano',
    tags: ['kopi'],
    occurredAt: '2026-01-15T10:00:00.000Z',
  })

  // 2 non-transfer incomes in A
  const income1 = await repo.addEntry({
    walletId: walletA.id,
    kind: 'income',
    amount: 10_000_000,
    description: 'Salary January',
    tags: ['gaji'],
    occurredAt: '2026-01-15T09:30:00.000Z',
  })
  ids.incomeAId = income1.id

  await repo.addEntry({
    walletId: walletA.id,
    kind: 'income',
    amount: 1_500_000,
    description: 'Bonus project',
    tags: ['bonus'],
    occurredAt: '2026-01-15T09:00:00.000Z',
  })

  // 1 income in B (should be excluded when wallet=A)
  await repo.addEntry({
    walletId: walletB.id,
    kind: 'income',
    amount: 4_000_000,
    description: 'Catering invoice',
    tags: ['pesanan'],
    occurredAt: '2026-01-15T08:30:00.000Z',
  })

  // 1 expense in archived wallet
  await repo.addEntry({
    walletId: archived.id,
    kind: 'expense',
    amount: 100_000,
    description: 'Archived snack',
    tags: ['snack'],
    occurredAt: '2026-01-15T08:00:00.000Z',
  })

  // Remaining 242 plain expenses in wallet A (total = 2 + 2 + 2 + 1 + 1 + 242 = 250 entries)
  const baseMs = Date.parse('2026-01-14T12:00:00.000Z')
  await Promise.all(
    Array.from({ length: 242 }, (_, i) =>
      repo.addEntry({
        walletId: walletA.id,
        kind: 'expense',
        amount: 10_000 + i * 100,
        description: `Groceries #${i + 1}`,
        tags: ['groceries'],
        occurredAt: new Date(baseMs - i * 60_000).toISOString(),
      }),
    ),
  )
}

function mockTabletMatchMedia() {
  const original = window.matchMedia
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: query === TABLET_QUERY,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })
  onTestFinished(() => {
    window.matchMedia = original
  })
}

describe('HistoryScreen', () => {
  it('(a) renders 100 rows at first, grows to 200 on "Show more", and resets limit when filters change', async () => {
    const ids: SeedIds = { walletA: '', walletB: '', archivedWallet: '', kopiId: '', incomeAId: '' }
    const user = userEvent.setup()
    const { Harness } = createHarness()

    await renderApp(<Harness />, {
      seed: (repo) => seed250(repo, ids),
    })

    expect(await screen.findByText('250 entries')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(100)
    expect(screen.getByText('Showing 100 of 250')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Show more' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(200)
    expect(screen.getByText('Showing 200 of 250')).toBeInTheDocument()

    // Changing any filter resets the pagination limit back to 100.
    await user.click(screen.getByRole('button', { name: 'Filters' }))
    const dialog = await screen.findByRole('dialog', { name: 'Filters' })
    await user.click(within(dialog).getByRole('radio', { name: 'Expense' }))
    await user.click(within(dialog).getByRole('button', { name: 'Clear all' }))
    await user.click(within(dialog).getByRole('button', { name: 'Show 250 entries' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(100)
  })

  it('(b) debounces search input by 250 ms with { replace: true } and narrows the list', async () => {
    const ids: SeedIds = { walletA: '', walletB: '', archivedWallet: '', kopiId: '', incomeAId: '' }
    const { Harness, onFiltersChange } = createHarness()

    await renderApp(<Harness />, {
      seed: (repo) => seed250(repo, ids),
    })

    expect(await screen.findByText('250 entries')).toBeInTheDocument()

    vi.useFakeTimers()
    onTestFinished(() => {
      vi.useRealTimers()
    })

    const searchBox = screen.getByRole('searchbox', { name: 'Search descriptions and tags' })
    fireEvent.change(searchBox, { target: { value: 'k' } })
    act(() => {
      vi.advanceTimersByTime(100)
    })
    fireEvent.change(searchBox, { target: { value: 'ko' } })
    fireEvent.change(searchBox, { target: { value: 'kop' } })
    fireEvent.change(searchBox, { target: { value: 'kopi' } })

    expect(onFiltersChange).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(250)
    })

    expect(onFiltersChange).toHaveBeenCalledTimes(1)
    expect(onFiltersChange).toHaveBeenCalledWith({ q: 'kopi' }, { replace: true })

    expect(screen.getByText('2 entries')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByText('Kopi Susu Pagi')).toBeInTheDocument()
    expect(screen.getByText('Es Americano')).toBeInTheDocument()
  })

  it('(c) picking type Transfer in the mobile filter drawer shows a Transfer chip, and removing it drops type', async () => {
    const ids: SeedIds = { walletA: '', walletB: '', archivedWallet: '', kopiId: '', incomeAId: '' }
    const user = userEvent.setup()
    const { Harness, onFiltersChange } = createHarness()

    await renderApp(<Harness />, {
      seed: (repo) => seed250(repo, ids),
    })

    expect(await screen.findByText('250 entries')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Filters' }))
    const dialog = await screen.findByRole('dialog', { name: 'Filters' })

    // Archived wallet is included and marked "(archived)"
    expect(within(dialog).getByRole('button', { name: 'Old Jar (archived)' })).toBeInTheDocument()

    await user.click(within(dialog).getByRole('radio', { name: 'Transfer' }))
    expect(onFiltersChange).toHaveBeenLastCalledWith({ type: 'transfer' }, undefined)

    await user.click(within(dialog).getByRole('button', { name: 'Show 2 entries' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    expect(screen.getByText('2 entries')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)

    const chip = screen.getByRole('button', { name: 'Transfer' })
    await user.click(chip)

    expect(onFiltersChange).toHaveBeenLastCalledWith({}, undefined)
    expect('type' in onFiltersChange.mock.lastCall![0]).toBe(false)
    expect(screen.getByText('250 entries')).toBeInTheDocument()
  })

  it('(d) applies initial filters on first render: { type: "income", wallet: A } lists only A non-transfer incomes', async () => {
    const ids: SeedIds = { walletA: '', walletB: '', archivedWallet: '', kopiId: '', incomeAId: '' }
    let HarnessComponent = () => <div />

    await renderApp(<Wrapper />, {
      seed: async (repo) => {
        await seed250(repo, ids)
        const { Harness } = createHarness({ type: 'income', wallet: ids.walletA })
        HarnessComponent = Harness
      },
    })

    function Wrapper() {
      return <HarnessComponent />
    }

    expect(await screen.findByText('2 entries')).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(screen.getByText('Salary January')).toBeInTheDocument()
    expect(screen.getByText('Bonus project')).toBeInTheDocument()
    expect(screen.queryByText('Modal katering')).not.toBeInTheDocument()
    expect(screen.queryByText('Catering invoice')).not.toBeInTheDocument()
  })

  it('(e) on tablet/desktop, renders 5 cross-wallet columns without Balance and opens EditEntryOverlay on click', async () => {
    mockTabletMatchMedia()
    const ids: SeedIds = { walletA: '', walletB: '', archivedWallet: '', kopiId: '', incomeAId: '' }
    const user = userEvent.setup()
    const { Harness, onFiltersChange } = createHarness()

    await renderApp(<Harness />, {
      seed: (repo) => seed250(repo, ids),
    })

    expect(await screen.findByText('250 entries')).toBeInTheDocument()

    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Date', 'Wallet', 'Description', 'Debit', 'Credit'])
    expect(screen.queryByRole('columnheader', { name: 'Balance' })).not.toBeInTheDocument()

    const kopiButton = screen.getByRole('button', { name: 'Kopi Susu Pagi' })
    await user.click(kopiButton)

    expect(onFiltersChange).toHaveBeenLastCalledWith({ entry: ids.kopiId }, undefined)
    expect(kopiButton).toHaveAttribute('aria-current', 'true')

    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' })
    const descField = await within(dialog).findByRole('textbox', { name: 'Description' })
    expect(descField).toHaveValue('Kopi Susu Pagi')
    expect(within(dialog).getByRole('textbox', { name: 'Amount' })).toHaveValue('2500')
    expect(within(dialog).queryByRole('group', { name: 'Amount keypad' })).not.toBeInTheDocument()

    await user.clear(descField)
    await user.type(descField, 'Kopi Susu Sore')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit entry' })).not.toBeInTheDocument())
    expect(onFiltersChange).toHaveBeenLastCalledWith({}, { replace: true })
    await waitFor(() => expect(screen.getByText('Kopi Susu Sore')).toBeInTheDocument(), {
      interval: 150,
      timeout: 5000,
    })
  })

  it('shows the empty-filter state and clears all filters when nothing matches', async () => {
    const ids: SeedIds = { walletA: '', walletB: '', archivedWallet: '', kopiId: '', incomeAId: '' }
    const user = userEvent.setup()
    const { Harness, onFiltersChange } = createHarness({ q: 'nonexistent-xyz', type: 'income' })

    await renderApp(<Harness />, {
      seed: (repo) => seed250(repo, ids),
    })

    expect(await screen.findByText('No entries match these filters.')).toBeInTheDocument()
    const clearButtons = screen.getAllByRole('button', { name: 'Clear all' })
    await user.click(clearButtons[clearButtons.length - 1])

    expect(onFiltersChange).toHaveBeenLastCalledWith({}, undefined)
    expect(await screen.findByText('250 entries')).toBeInTheDocument()
  })
})
