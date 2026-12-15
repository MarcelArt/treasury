import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { makeEntry, makeWallet } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { EntryList, groupByDay } from './EntryList'

// Tests run in Asia/Jakarta (UTC+7); the fake services' clock is the real one.
const personal = makeWallet({ name: 'Personal', currency: 'IDR' })
const savings = makeWallet({ name: 'Savings', currency: 'USD' })

describe('groupByDay', () => {
  it('groups by local day, newest first', () => {
    const late = makeEntry({ occurredAt: '2026-12-11T17:30:00.000Z' }) // 12 Dec, 00:30 local
    const early = makeEntry({ occurredAt: '2026-12-11T16:30:00.000Z' }) // 11 Dec, 23:30 local
    const noon = makeEntry({ occurredAt: '2026-12-12T05:00:00.000Z' })
    expect(groupByDay([early, late, noon])).toEqual([
      { day: '2026-12-12', entries: [noon, late] },
      { day: '2026-12-11', entries: [early] },
    ])
  })
})

describe('EntryList', () => {
  it('labels today and yesterday, and older days with the full date', async () => {
    const now = new Date()
    const at = (daysAgo: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysAgo, 9).toISOString()
    const entries = [
      makeEntry({ walletId: personal.id, description: 'Kopi', occurredAt: at(0) }),
      makeEntry({ walletId: personal.id, description: 'Parkir', occurredAt: at(1) }),
      makeEntry({ walletId: personal.id, description: 'Pulsa', occurredAt: '2026-01-15T05:00:00.000Z' }),
    ]
    await renderApp(<EntryList entries={entries} wallets={[personal]} showWallet={false} />)

    const headers = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headers).toEqual(['Today', 'Yesterday', 'Thursday, January 15, 2026'])
  })

  it('shows the description, time, wallet, tags and a signed amount, and links to the entry', async () => {
    const expense = makeEntry({
      walletId: personal.id,
      kind: 'expense',
      amount: 18_600_000,
      description: 'Belanja pasar',
      tags: ['dapur', 'pasar'],
      occurredAt: '2026-01-15T00:42:00.000Z',
    })
    const income = makeEntry({ walletId: savings.id, kind: 'income', amount: 1_250, description: 'Refund', occurredAt: '2026-01-14T05:00:00.000Z' })
    await renderApp(<EntryList entries={[income, expense]} wallets={[personal, savings]} showWallet />, { language: 'id' })

    const [first, second] = screen.getAllByRole('link')
    expect(first).toHaveAttribute('href', `/entries/${expense.id}`)
    expect(within(first).getByText('Belanja pasar')).toBeInTheDocument()
    expect(within(first).getByText('07.42')).toBeInTheDocument()
    expect(within(first).getByText('Personal')).toBeInTheDocument()
    expect(within(first).getByText('dapur')).toBeInTheDocument()
    expect(first.querySelector('[data-sign]')).toHaveTextContent('−Rp 186.000')
    expect(first.querySelector('[data-sign]')).toHaveClass('text-expense')
    expect(second.querySelector('[data-sign]')).toHaveTextContent('+US$12,50')
    expect(second.querySelector('[data-sign]')).toHaveClass('text-income')
  })

  it('marks a transfer half and leaves the wallet out when asked', async () => {
    const half = makeEntry({ walletId: personal.id, transferId: 't1', description: 'Dana atap' })
    await renderApp(<EntryList entries={[half]} wallets={[personal]} showWallet={false} />)

    const row = screen.getByRole('link')
    expect(within(row).getByRole('img', { name: 'Transfer' })).toBeInTheDocument()
    expect(within(row).queryByText('Personal')).not.toBeInTheDocument()
  })
})
