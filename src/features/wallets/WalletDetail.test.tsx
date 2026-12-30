import { useState } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '#/test/render-app'
import { useWallets } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { WalletLedgerSearch } from '#/lib/ledger/accounting'
import { DESKTOP_QUERY, TABLET_QUERY } from '#/features/shell/use-is-tablet'
import { WalletDetail } from './WalletDetail'
import { WalletList } from './WalletList'

const plain = (text: string | null | undefined) => text?.replace(/\u00a0/g, ' ').trim()

function mockViewport(tier: 'phone' | 'tablet' | 'desktop') {
  const original = window.matchMedia
  window.matchMedia = (query: string): MediaQueryList => ({
    matches:
      (query === TABLET_QUERY && (tier === 'tablet' || tier === 'desktop')) ||
      (query === DESKTOP_QUERY && tier === 'desktop'),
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

/** Harness that keeps WalletList beside WalletDetail to verify wallet mutations. */
function ListAndDetail({ name, onDeleted }: { name: string; onDeleted?: () => void }) {
  const wallets = useWallets({ includeArchived: true })
  const [lockedId, setLockedId] = useState<string | null>(null)
  const foundId = lockedId ?? wallets?.find((w) => w.name === name)?.id ?? null
  if (lockedId === null && foundId !== null) setLockedId(foundId)
  return (
    <>
      <WalletList />
      {foundId && <WalletDetail walletId={foundId} onDeleted={onDeleted} />}
    </>
  )
}

/** Controlled URL-search harness wrapping WalletDetail by wallet name. */
function ControlledWalletDetail({
  name,
  initialSearch = {},
  onSearchChangeSpy,
}: {
  name: string
  initialSearch?: WalletLedgerSearch
  onSearchChangeSpy?: (next: WalletLedgerSearch, opts?: { replace?: boolean }) => void
}) {
  const wallets = useWallets({ includeArchived: true })
  const wallet = wallets?.find((w) => w.name === name)
  const [search, setSearch] = useState<WalletLedgerSearch>(initialSearch)
  if (!wallet) return null
  return (
    <WalletDetail
      walletId={wallet.id}
      search={search}
      onSearchChange={(next, opts) => {
        onSearchChangeSpy?.(next, opts)
        setSearch(next)
      }}
    />
  )
}

/**
 * Seeds a multi-wallet ledger for accounting tests:
 * - Main (IDR):
 *   - 2026-01-05 08:00 UTC: income  1,000,000  "Opening salary"    []         -> bal  1,000,000
 *   - 2026-01-12 09:00 UTC: expense   250,000  "Belanja dapur"     ['dapur']  -> bal    750,000
 *   - 2026-01-15 10:00 UTC: income    500,000  "Jual kue"          ['dapur']  -> bal  1,250,000
 *   - 2026-01-18 11:00 UTC: transfer  200,000  "Move to Savings"   -> Savings -> bal  1,050,000
 * - Savings (IDR): receives the 200,000 transfer from Main.
 * - Rent (IDR): income 1,000,000, expense 1,250,000 -> -250,000.
 * - Spare (USD): empty wallet (0 entries).
 * - Old Jar (IDR, archived): 1 expense of 50,000 ("Old snack").
 */
async function seedLedger(repo: LedgerRepo) {
  const main = await repo.createWallet({ name: 'Main', currency: 'IDR' })
  const savings = await repo.createWallet({ name: 'Savings', currency: 'IDR' })
  const rent = await repo.createWallet({ name: 'Rent', currency: 'IDR' })
  await repo.createWallet({ name: 'Spare', currency: 'USD' })
  const oldJar = await repo.createWallet({ name: 'Old Jar', currency: 'IDR' })

  await repo.addEntry({
    walletId: main.id,
    kind: 'income',
    amount: 100_000_000,
    description: 'Opening salary',
    tags: [],
    occurredAt: '2026-01-05T08:00:00.000Z',
  })
  await repo.addEntry({
    walletId: main.id,
    kind: 'expense',
    amount: 25_000_000,
    description: 'Belanja dapur',
    tags: ['dapur'],
    occurredAt: '2026-01-12T09:00:00.000Z',
  })
  await repo.addEntry({
    walletId: main.id,
    kind: 'income',
    amount: 50_000_000,
    description: 'Jual kue',
    tags: ['dapur'],
    occurredAt: '2026-01-15T10:00:00.000Z',
  })
  await repo.addTransfer({
    fromWalletId: main.id,
    toWalletId: savings.id,
    amount: 20_000_000,
    description: 'Move to Savings',
    tags: [],
    occurredAt: '2026-01-18T11:00:00.000Z',
  })

  await repo.addEntry({
    walletId: rent.id,
    kind: 'income',
    amount: 100_000_000,
    description: 'Transfer in',
    tags: [],
    occurredAt: '2026-01-10T08:00:00.000Z',
  })
  await repo.addEntry({
    walletId: rent.id,
    kind: 'expense',
    amount: 125_000_000,
    description: 'December rent',
    tags: [],
    occurredAt: '2026-01-11T08:00:00.000Z',
  })

  await repo.addEntry({
    walletId: oldJar.id,
    kind: 'expense',
    amount: 5_000_000,
    description: 'Old snack',
    tags: ['snack'],
    occurredAt: '2026-01-02T08:00:00.000Z',
  })
  await repo.updateWallet(oldJar.id, { archived: true })
}

describe('WalletDetail', () => {
  it('(a) Desktop: renders 7 accounting columns, Debit/Credit split, transfer badge, running balances, and Period Summary', async () => {
    mockViewport('desktop')
    await renderApp(<ControlledWalletDetail name="Main" />, { seed: seedLedger })

    const table = await screen.findByRole('table')
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((th) => plain(th.textContent))
    expect(headers).toEqual(['Date', 'Description', 'Tags', 'Transfer', 'Debit', 'Credit', 'Balance'])

    // Wait for Dexie transfer counterpart resolution ("To Savings")
    await within(table).findByText('To Savings')

    const bodyRows = within(table).getAllByRole('row').slice(1)
    expect(bodyRows).toHaveLength(4)

    // Newest first: Transfer out (200k), Income (500k), Expense (250k), Opening income (1,000k)
    const cells = (row: HTMLElement) => within(row).getAllByRole('cell').map((td) => plain(td.textContent))

    // Row 0: Move to Savings (expense transfer half, credit 200k, balance 1,050k)
    expect(cells(bodyRows[0]).slice(1)).toEqual([
      'Move to Savings',
      '—',
      'To Savings',
      '—',
      'IDR 200,000',
      'IDR 1,050,000',
    ])

    // Row 1: Jual kue (income, debit 500k, balance 1,250k)
    expect(cells(bodyRows[1]).slice(1)).toEqual([
      'Jual kue',
      'dapur',
      '—',
      'IDR 500,000',
      '—',
      'IDR 1,250,000',
    ])

    // Row 2: Belanja dapur (expense, credit 250k, balance 750k)
    expect(cells(bodyRows[2]).slice(1)).toEqual([
      'Belanja dapur',
      'dapur',
      '—',
      '—',
      'IDR 250,000',
      'IDR 750,000',
    ])

    // Row 3: Opening salary (income, debit 1,000k, balance 1,000k)
    expect(cells(bodyRows[3]).slice(1)).toEqual([
      'Opening salary',
      '—',
      '—',
      'IDR 1,000,000',
      '—',
      'IDR 1,000,000',
    ])

    // Period summary totals: debit 1,500,000, credit 450,000, closing 1,050,000
    const summary = document.querySelector('[data-slot="period-summary"]') as HTMLElement
    expect(summary).toBeInTheDocument()
    expect(plain(summary.textContent)).toContain('4 entries')
    expect(plain(summary.textContent)).toContain('Total debit')
    expect(plain(summary.textContent)).toContain('IDR 1,500,000')
    expect(plain(summary.textContent)).toContain('Total credit')
    expect(plain(summary.textContent)).toContain('IDR 450,000')
    expect(plain(summary.textContent)).toContain('Closing balance')
    expect(plain(summary.textContent)).toContain('IDR 1,050,000')
  })

  it('(b) Date-range filter shows Brought-forward balance row and closing balance = broughtForward + debit - credit', async () => {
    mockViewport('desktop')
    await renderApp(
      <ControlledWalletDetail name="Main" initialSearch={{ from: '2026-01-10', to: '2026-01-20' }} />,
      { seed: seedLedger },
    )

    const table = await screen.findByRole('table')
    await within(table).findByText('To Savings')

    // 3 in-range rows + 1 Brought-forward row at the bottom (newest-first)
    const bodyRows = within(table).getAllByRole('row').slice(1)
    expect(bodyRows).toHaveLength(4)

    const broughtForwardRow = bodyRows[3]
    expect(broughtForwardRow).toHaveAttribute('data-slot', 'brought-forward-row')
    expect(plain(broughtForwardRow.textContent)).toContain('Brought-forward balance')
    expect(plain(broughtForwardRow.textContent)).toContain('IDR 1,000,000')

    // In-window: debit 500,000, credit 450,000, broughtForward 1,000,000 -> closing 1,050,000
    const summary = document.querySelector('[data-slot="period-summary"]') as HTMLElement
    expect(plain(summary.textContent)).toContain('3 entries')
    expect(plain(summary.textContent)).toContain('IDR 500,000')
    expect(plain(summary.textContent)).toContain('IDR 450,000')
    expect(plain(summary.textContent)).toContain('Closing balance')
    expect(plain(summary.textContent)).toContain('IDR 1,050,000')
  })

  it('(c) Subset filter hides Brought-forward balance, dashes every row Balance to —, and shows subsetBalanceNote', async () => {
    mockViewport('desktop')
    await renderApp(
      <ControlledWalletDetail
        name="Main"
        initialSearch={{ from: '2026-01-10', to: '2026-01-20', tags: ['dapur'] }}
      />,
      { seed: seedLedger },
    )

    const table = await screen.findByRole('table')
    expect(screen.getByText('Balance dashed while filters hide intermediate rows')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="brought-forward-row"]')).not.toBeInTheDocument()

    const bodyRows = within(table).getAllByRole('row').slice(1)
    expect(bodyRows).toHaveLength(2)
    for (const row of bodyRows) {
      const cells = within(row).getAllByRole('cell')
      expect(plain(cells[6].textContent)).toBe('—')
    }

    const summary = document.querySelector('[data-slot="period-summary"]') as HTMLElement
    expect(plain(summary.textContent)).toContain('Filtered net')
    expect(plain(summary.textContent)).toContain('IDR 250,000')
  })

  it('(d) Clicking Date sort header calls onSearchChange with sort: asc and reverses row order', async () => {
    mockViewport('desktop')
    const user = userEvent.setup()
    const spy = vi.fn()
    await renderApp(<ControlledWalletDetail name="Main" onSearchChangeSpy={spy} />, { seed: seedLedger })

    const table = await screen.findByRole('table')
    const getDescriptions = () =>
      within(table)
        .getAllByRole('row')
        .slice(1)
        .map((row) => plain(within(row).getAllByRole('cell')[1].textContent))

    expect(getDescriptions()).toEqual(['Move to Savings', 'Jual kue', 'Belanja dapur', 'Opening salary'])

    await user.click(within(table).getByRole('button', { name: 'Date' }))

    expect(spy).toHaveBeenCalledWith({ sort: 'asc' }, undefined)
    expect(getDescriptions()).toEqual(['Opening salary', 'Belanja dapur', 'Jual kue', 'Move to Savings'])
  })

  it('(e) Phone: renders stacked rows with signed amounts & balances, opens mobile filter Drawer, and opens AddEntryOverlay Drawer', async () => {
    mockViewport('phone')
    const user = userEvent.setup()
    const spy = vi.fn()
    const jan2026Now = () => new Date('2026-01-20T12:00:00.000Z').getTime()

    await renderApp(<ControlledWalletDetail name="Main" onSearchChangeSpy={spy} />, {
      seed: seedLedger,
      services: { now: jan2026Now },
    })

    const article = await screen.findByRole('article', { name: 'Main' })
    expect(within(article).queryByRole('table')).not.toBeInTheDocument()

    // Stacked row shows description, signed amount, and running balance
    const belanjaRow = within(article).getByRole('button', { name: /Belanja dapur/ })
    expect(plain(belanjaRow.textContent)).toContain('−IDR 250,000')
    expect(plain(belanjaRow.textContent)).toContain('IDR 750,000')

    // Open mobile filter Drawer and pick "This month"
    await user.click(within(article).getByRole('button', { name: 'Filters' }))
    const filterDrawer = await screen.findByRole('dialog', { name: 'Filters' })
    const thisMonth = within(filterDrawer).getByRole('radio', { name: 'This month' })
    await user.click(thisMonth)
    expect(spy).toHaveBeenLastCalledWith({ from: '2026-01-01', to: '2026-01-31' }, undefined)
    expect(thisMonth).toBeChecked()
    // Pressing it again clears the range.
    await user.click(thisMonth)
    expect(spy).toHaveBeenLastCalledWith({}, undefined)
    expect(thisMonth).not.toBeChecked()
    await user.click(thisMonth)
    await user.click(within(filterDrawer).getByRole('button', { name: 'Show 4 entries' }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filters' })).not.toBeInTheDocument())

    // Click the floating Add entry button -> opens AddEntryOverlay Drawer locked to Main
    const addEntry = within(article).getByRole('button', { name: 'Add entry' })
    expect(addEntry).toHaveAttribute('data-fab')
    await user.click(addEntry)
    const addTitle = await screen.findByText('Add entry to Main')
    expect(addTitle).toHaveAttribute('data-slot', 'drawer-title')
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
  })

  it('Phone: an archived wallet has no floating Add entry button', async () => {
    mockViewport('phone')
    await renderApp(<ControlledWalletDetail name="Old Jar" />, { seed: seedLedger })

    const article = await screen.findByRole('article', { name: 'Old Jar' })
    expect(within(article).getByText('Archived')).toBeInTheDocument()
    expect(within(article).queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument()
  })

  it('Tablet: Add entry sits in the title row, not floating', async () => {
    mockViewport('tablet')
    await renderApp(<ControlledWalletDetail name="Main" />, { seed: seedLedger })

    const article = await screen.findByRole('article', { name: 'Main' })
    expect(within(article).getByRole('button', { name: 'Add entry' })).not.toHaveAttribute('data-fab')
  })

  it('(f) Archived wallet hides + Add entry, shows Archived badge and Unarchive, and clicking a row opens EditEntryOverlay', async () => {
    mockViewport('desktop')
    const user = userEvent.setup()
    await renderApp(<ControlledWalletDetail name="Old Jar" />, { seed: seedLedger })

    const article = await screen.findByRole('article', { name: 'Old Jar' })
    expect(within(article).queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument()
    expect(within(article).getByText('Archived')).toBeInTheDocument()
    expect(within(article).getByRole('button', { name: 'Unarchive' })).toBeInTheDocument()

    // Clicking existing row still opens EditEntryOverlay
    await user.click(within(article).getByRole('button', { name: 'Old snack' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' })
    expect(within(dialog).getByRole('textbox', { name: 'Description' })).toHaveValue('Old snack')
  })

  it('(g) Negative balance warning, edit, archive/unarchive, empty-only delete, empty state, and not-found continue to work', async () => {
    mockViewport('desktop')
    const user = userEvent.setup()
    const { repo, unmount } = await renderApp(<ListAndDetail name="Rent" />, { seed: seedLedger })

    const rentArticle = await screen.findByRole('article', { name: 'Rent' })
    const balanceRegion = within(rentArticle).getByRole('region', { name: 'Balance' })
    const amount = balanceRegion.querySelector('[data-sign]')
    expect(amount).toHaveAttribute('data-sign', 'negative')
    expect(plain(amount?.textContent)).toBe('−IDR 250,000')
    expect(within(balanceRegion).getByText('Below zero')).toBeInTheDocument()

    // Delete is disabled on a wallet with entries and explains to archive instead
    const disabledDelete = within(rentArticle).getByRole('button', { name: 'Delete' })
    expect(disabledDelete).toHaveAttribute('aria-disabled', 'true')
    expect(disabledDelete).toHaveAccessibleDescription('Wallets with entries can be archived instead.')
    await user.click(disabledDelete)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    // Archive and unarchive Rent
    await user.click(within(rentArticle).getByRole('button', { name: 'Archive' }))
    const archivedToggle = await screen.findByRole('button', { name: 'Archived (2)' })
    expect(archivedToggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(screen.getByRole('list', { name: 'Wallets' })).queryByRole('link', { name: /Rent/ })).not.toBeInTheDocument()
    await user.click(archivedToggle)
    expect(within(screen.getByRole('list', { name: 'Archived (2)' })).getByRole('link', { name: /Rent/ })).toBeInTheDocument()
    expect((await repo.snapshot()).wallets.find((w) => w.name === 'Rent')?.archived).toBe(true)

    await user.click(within(rentArticle).getByRole('button', { name: 'Unarchive' }))
    await screen.findByRole('button', { name: 'Archived (1)' })
    expect(within(screen.getByRole('list', { name: 'Wallets' })).getByRole('link', { name: /^Rent/ })).toBeInTheDocument()
    unmount()

    // Empty wallet: shows empty message, renames via Edit, cancels delete, then deletes after confirmation
    const onDeleted = vi.fn()
    const spareView = await renderApp(<ListAndDetail name="Spare" onDeleted={onDeleted} />, { seed: seedLedger })

    const spareArticle = await screen.findByRole('article', { name: 'Spare' })
    expect(within(spareArticle).getByText('No entries in this wallet yet.')).toBeInTheDocument()

    await user.click(within(spareArticle).getByRole('button', { name: 'Edit' }))
    const editDialog = await screen.findByRole('dialog', { name: 'Edit wallet' })
    const nameInput = within(editDialog).getByRole('textbox', { name: 'Name' })
    await user.clear(nameInput)
    await user.type(nameInput, 'Spare cash')
    await user.click(within(editDialog).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('link', { name: /^Spare cash/ })).toBeInTheDocument()

    // Cancel delete keeps wallet
    await user.click(within(await screen.findByRole('article', { name: 'Spare cash' })).getByRole('button', { name: 'Delete' }))
    const cancelDialog = await screen.findByRole('alertdialog', { name: 'Delete “Spare cash”?' })
    await user.click(within(cancelDialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    // Confirm delete removes wallet
    await user.click(within(await screen.findByRole('article', { name: 'Spare cash' })).getByRole('button', { name: 'Delete' }))
    const confirmDialog = await screen.findByRole('alertdialog', { name: 'Delete “Spare cash”?' })
    await user.click(within(confirmDialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1))
    expect((await spareView.repo.snapshot()).wallets.find((w) => w.name === 'Spare cash')?.deleted).toBe(true)
    spareView.unmount()

    // Missing wallet shows not-found message with link back to /wallets
    await renderApp(<WalletDetail walletId="missing" />)
    expect(await screen.findByText("This wallet doesn't exist or was deleted.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Wallets' })).toHaveAttribute('href', '/wallets')
  })

  it('(h) renders a gold badge on entries linked to a gold holding and unlinks the holding when deleted from the wallet', async () => {
    mockViewport('desktop')
    const user = userEvent.setup()

    const { repo, unmount } = await renderApp(<ControlledWalletDetail name="Main" />, {
      seed: async (r) => {
        const main = await r.createWallet({ name: 'Main', currency: 'IDR' })
        await r.addGoldHolding({
          brand: 'antam',
          weightGrams: 5,
          buyPrice: 750_000_000,
          purchasedAt: '2026-01-10T08:00:00.000Z',
          note: 'Butik Antam',
          walletId: main.id,
        })
      },
    })

    const table = await screen.findByRole('table')
    expect(await within(table).findByText('Antam 5g')).toBeInTheDocument()

    // Click the linked expense row -> EditEntryOverlay -> Delete
    await user.click(within(table).getByRole('button', { name: /Gold purchase: Antam 5g/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit entry' })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByText('No entries in this wallet yet.')).toBeInTheDocument())

    const snapshot = await repo.snapshot()
    expect(snapshot.entries[0].deleted).toBe(true)
    expect(snapshot.goldHoldings[0].deleted).toBe(false)
    expect(snapshot.goldHoldings[0].linkedEntryId).toBeNull()
    unmount()

    // Phone mobile list also renders the gold badge
    mockViewport('phone')
    await renderApp(<ControlledWalletDetail name="Main" />, {
      seed: async (r) => {
        const main = await r.createWallet({ name: 'Main', currency: 'IDR' })
        await r.addGoldHolding({
          brand: 'ubs',
          weightGrams: 2.5,
          buyPrice: 400_000_000,
          purchasedAt: '2026-01-11T09:00:00.000Z',
          walletId: main.id,
        })
      },
    })

    const article = await screen.findByRole('article', { name: 'Main' })
    expect(await within(article).findByText('UBS 2.5g')).toBeInTheDocument()
  })
})
