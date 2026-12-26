import { useState } from 'react'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { Language } from '#/lib/settings/device-settings'
import { renderApp } from '#/test/render-app'
import { SummaryScreen } from './SummaryScreen'
import type { SummarySearch } from './summary-search'

const plain = (text: string | null | undefined) => text?.replace(/\u00a0/g, ' ')

/** Mid-month, midday UTC: December 2026 in every time zone. */
const DEC = '2026-12-10T12:00:00.000Z'

interface Seeded {
  walletA: string
  walletB: string
  walletC: string
  archived: string
}

/**
 * IDR wallets A and B, USD wallet C, archived IDR wallet "Old jar".
 * December 2026: A expense 100.000 (`food`), B income 1.000.000, transfer
 * A→B 50.000, C expense 10 USD (`food`, `travel`), Old jar income 500.000 and
 * expense 20.000 (`food`).
 */
async function seed(repo: LedgerRepo): Promise<Seeded> {
  const a = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  const b = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  const c = await repo.createWallet({ name: 'Dollars', currency: 'USD' })
  await repo.addEntry({
    walletId: a.id,
    kind: 'expense',
    amount: 10_000_000,
    description: 'Groceries',
    tags: ['food'],
    occurredAt: DEC,
  })
  await repo.addEntry({
    walletId: b.id,
    kind: 'income',
    amount: 100_000_000,
    description: 'Invoice',
    tags: [],
    occurredAt: DEC,
  })
  await repo.addTransfer({
    fromWalletId: a.id,
    toWalletId: b.id,
    amount: 5_000_000,
    description: 'Top up',
    tags: [],
    occurredAt: DEC,
  })
  await repo.addEntry({
    walletId: c.id,
    kind: 'expense',
    amount: 1_000,
    description: 'Lunch abroad',
    tags: ['food', 'travel'],
    occurredAt: DEC,
  })
  const old = await repo.createWallet({ name: 'Old jar', currency: 'IDR' })
  await repo.addEntry({
    walletId: old.id,
    kind: 'income',
    amount: 50_000_000,
    description: 'Leftover',
    tags: [],
    occurredAt: DEC,
  })
  await repo.addEntry({
    walletId: old.id,
    kind: 'expense',
    amount: 2_000_000,
    description: 'Snacks',
    tags: ['food'],
    occurredAt: DEC,
  })
  await repo.updateWallet(old.id, { archived: true })
  return { walletA: a.id, walletB: b.id, walletC: c.id, archived: old.id }
}

/**
 * Renders the screen with its search kept in state, as the route keeps it in
 * the URL. `initial` may depend on the seeded ids.
 */
async function renderSummary(
  initial: (ids: Seeded) => SummarySearch,
  { language }: { language?: Language } = {},
) {
  const onSearchChange = vi.fn<(next: SummarySearch, opts?: { replace?: boolean }) => void>()
  let ids: Seeded = { walletA: '', walletB: '', walletC: '', archived: '' }
  function Harness() {
    const [search, setSearch] = useState<SummarySearch>(() => initial(ids))
    return (
      <SummaryScreen
        search={search}
        onSearchChange={(next, opts) => {
          onSearchChange(next, opts)
          setSearch(next)
        }}
      />
    )
  }
  const rendered = await renderApp(<Harness />, {
    path: '/summary',
    extraPaths: ['/history'],
    language,
    seed: async (repo) => {
      ids = await seed(repo)
    },
  })
  return { ...rendered, ids, onSearchChange }
}

/** A currency card's [term, value] pairs, NBSP as a plain space. */
async function card(currency: string) {
  const region = await screen.findByRole('region', { name: currency })
  const terms = within(region).getAllByRole('term').map((t) => t.textContent)
  const values = within(region).getAllByRole('definition').map((d) => plain(d.textContent))
  return Object.fromEntries(terms.map((t, i) => [t, values[i]]))
}

function tagRows(heading: string) {
  const section = screen.getByRole('region', { name: heading })
  return within(section)
    .getAllByRole('listitem')
    .map((li) => plain(li.textContent))
}

describe('SummaryScreen', () => {
  it('(a) all wallets: per-currency cards without the transfer', async () => {
    await renderSummary(() => ({ month: '2026-12' }))

    expect(await card('IDR')).toEqual({ Income: 'IDR 1,000,000', Expense: 'IDR 100,000', Net: '+IDR 900,000' })
    expect(await card('USD')).toEqual({ Income: '$0', Expense: '$10', Net: '−$10' })
    expect(screen.getByText("Transfers between wallets aren't counted here.")).toBeInTheDocument()

    const net = within(screen.getByRole('region', { name: 'IDR' })).getByText(/900,000/)
    expect(net).toHaveAttribute('data-sign', 'positive')
    expect(net).toHaveClass('text-income')
  })

  it('(b) one wallet: the transfer counts, and only that wallet’s currency shows', async () => {
    await renderSummary((ids) => ({ month: '2026-12', wallet: ids.walletA }))

    expect(await card('IDR')).toEqual({ Income: 'IDR 0', Expense: 'IDR 150,000', Net: '−IDR 150,000' })
    expect(screen.queryByRole('region', { name: 'USD' })).not.toBeInTheDocument()
    expect(screen.getByText('Transfers in and out of this wallet are included.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Wallet' })).toHaveTextContent('Personal · IDR')
  })

  it('(c) lists expenses by tag per currency, largest first, with the overlap footnote', async () => {
    await renderSummary(() => ({ month: '2026-12' }))
    await card('IDR')

    expect(tagRows('Expenses by tag, IDR')).toEqual(['foodIDR 100,000'])
    expect(tagRows('Expenses by tag, USD')).toEqual(['food$10', 'travel$10'])
    expect(screen.getByText(/can add up to more than the expense total/)).toBeInTheDocument()
  })

  it('(d) a tag row links to History filtered to that tag’s expenses in the month', async () => {
    const user = userEvent.setup()
    const { router, ids } = await renderSummary((seeded) => ({ month: '2026-12', wallet: seeded.walletA }))
    await card('IDR')

    const food = within(screen.getByRole('region', { name: 'Expenses by tag, IDR' })).getByRole('link', {
      name: /food/,
    })
    const href = new URL(food.getAttribute('href')!, 'http://localhost')
    expect(href.pathname).toBe('/history')
    expect(JSON.parse(href.searchParams.get('tags')!)).toEqual(['food'])
    expect(href.searchParams.get('from')).toBe('2026-12-01')
    expect(href.searchParams.get('to')).toBe('2026-12-31')
    expect(href.searchParams.get('type')).toBe('expense')
    expect(href.searchParams.get('wallet')).toBe(ids.walletA)

    await user.click(food)
    expect(await screen.findByTestId('route:/history')).toBeInTheDocument()
    expect(router.state.location.search).toEqual({
      tags: ['food'],
      type: 'expense',
      from: '2026-12-01',
      to: '2026-12-31',
      wallet: ids.walletA,
    })
  })

  it('(e) the previous-month button moves the month back and shows the empty month', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = await renderSummary(() => ({ month: '2026-12' }))
    await card('IDR')

    await user.click(screen.getByRole('button', { name: 'Previous month' }))

    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-11' }, undefined)
    expect(await screen.findByText('No income or expenses in November 2026')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'IDR' })).not.toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('(f) speaks Indonesian', async () => {
    await renderSummary(() => ({ month: '2026-12' }), { language: 'id' })

    expect(await card('IDR')).toEqual({ Pemasukan: 'Rp 1.000.000', Pengeluaran: 'Rp 100.000', Bersih: '+Rp 900.000' })
    expect(screen.getByRole('group', { name: 'Bulan' })).toHaveTextContent('Desember 2026')
    expect(screen.getByText('Transfer antardompet tidak dihitung di sini.')).toBeInTheDocument()
  })

  it('switches the chart currency in place and picks a wallet', async () => {
    const user = userEvent.setup()
    const { onSearchChange, ids } = await renderSummary(() => ({ month: '2026-12' }))
    await card('IDR')

    const chart = screen.getByRole('img')
    expect(chart).toHaveAccessibleName(/in IDR/)
    await user.click(screen.getByRole('radio', { name: 'USD' }))
    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-12', currency: 'USD' }, { replace: true })
    expect(screen.getByRole('img')).toHaveAccessibleName(/in USD/)

    await user.click(screen.getByRole('combobox', { name: 'Wallet' }))
    await user.click(await screen.findByRole('option', { name: 'Catering · IDR' }))
    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-12', wallet: ids.walletB }, undefined)
    await waitFor(() => expect(screen.queryByRole('region', { name: 'USD' })).not.toBeInTheDocument())
    expect(screen.queryByRole('group', { name: 'Chart currency' })).not.toBeInTheDocument()
  })

  it('leaves archived wallets out by default and brings them back with the checkbox', async () => {
    const user = userEvent.setup()
    const { onSearchChange, ids } = await renderSummary(() => ({ month: '2026-12' }))
    expect(await card('IDR')).toEqual({ Income: 'IDR 1,000,000', Expense: 'IDR 100,000', Net: '+IDR 900,000' })

    await user.click(screen.getByRole('combobox', { name: 'Wallet' }))
    expect(screen.queryByRole('option', { name: /Old jar/ })).not.toBeInTheDocument()
    await user.keyboard('{Escape}')

    const include = screen.getByRole('checkbox', { name: 'Include archived wallets' })
    expect(include).not.toBeChecked()
    await user.click(include)
    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-12', archived: true }, undefined)
    await waitFor(async () =>
      expect(await card('IDR')).toEqual({ Income: 'IDR 1,500,000', Expense: 'IDR 120,000', Net: '+IDR 1,380,000' }),
    )

    await user.click(screen.getByRole('combobox', { name: 'Wallet' }))
    await user.click(await screen.findByRole('option', { name: 'Old jar · IDR (archived)' }))
    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-12', archived: true, wallet: ids.archived }, undefined)

    // Hiding archived wallets again drops the archived wallet from the scope.
    await user.click(screen.getByRole('checkbox', { name: 'Include archived wallets' }))
    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-12' }, undefined)
    await waitFor(async () =>
      expect(await card('IDR')).toEqual({ Income: 'IDR 1,000,000', Expense: 'IDR 100,000', Net: '+IDR 900,000' }),
    )
  })

  it('selecting a month in the chart moves the whole screen, and Back to this month returns', async () => {
    const user = userEvent.setup()
    const { onSearchChange } = await renderSummary(() => ({ month: '2026-12' }), {})
    await card('IDR')

    await user.click(screen.getByRole('button', { name: /^October 2026:/ }))
    expect(onSearchChange).toHaveBeenLastCalledWith({ month: '2026-10' }, undefined)
    expect(await screen.findByText('No income or expenses in October 2026')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Back to this month' }))
    const current = onSearchChange.mock.lastCall![0].month
    expect(current).toMatch(/^\d{4}-\d{2}$/)
    expect(screen.queryByRole('button', { name: 'Back to this month' })).not.toBeInTheDocument()
  })
})
