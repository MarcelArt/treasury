import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { useEntries, useWallet } from '#/lib/db/hooks'
import { makeEntry, makeWallet } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { EntryList } from './EntryList'
import { EntryRow } from './EntryRow'

const personal = makeWallet({ name: 'Personal', currency: 'IDR' })
const catering = makeWallet({ name: 'Catering', currency: 'IDR' })

describe('EntryRow', () => {
  it('renders ⇄ and "To ‹wallet›" on the expense half, and ⇄ and "From ‹wallet›" on the income half', async () => {
    const expense = makeEntry({
      walletId: personal.id,
      kind: 'expense',
      amount: 20_000_000,
      description: 'Modal catering',
      transferId: 't1',
      occurredAt: '2026-01-15T03:00:00.000Z',
    })
    const income = makeEntry({
      walletId: catering.id,
      kind: 'income',
      amount: 20_000_000,
      description: 'Modal catering',
      transferId: 't1',
      occurredAt: '2026-01-15T02:00:00.000Z',
    })

    await renderApp(<EntryList entries={[expense, income]} wallets={[personal, catering]} showWallet />)

    const [expenseRow, incomeRow] = screen.getAllByRole('link')
    expect(within(expenseRow).getByRole('img', { name: 'Transfer' })).toBeInTheDocument()
    expect(within(expenseRow).getByText('To Catering')).toBeInTheDocument()
    expect(expenseRow.querySelector('[data-sign]')?.textContent?.replace(/\u00a0/g, ' ')).toBe('−IDR 200,000')

    expect(within(incomeRow).getByRole('img', { name: 'Transfer' })).toBeInTheDocument()
    expect(within(incomeRow).getByText('From Personal')).toBeInTheDocument()
    expect(incomeRow.querySelector('[data-sign]')?.textContent?.replace(/\u00a0/g, ' ')).toBe('+IDR 200,000')
  })

  it('renders no ⇄ marker on a normal entry', async () => {
    const normal = makeEntry({
      walletId: personal.id,
      kind: 'expense',
      amount: 5_000_000,
      description: 'Belanja pasar',
      transferId: null,
    })

    await renderApp(<EntryRow entry={normal} wallet={personal} showWallet />)

    const row = screen.getByRole('link')
    expect(within(row).queryByRole('img', { name: 'Transfer' })).not.toBeInTheDocument()
    expect(within(row).queryByText(/^(To|From) /)).not.toBeInTheDocument()
  })

  it('resolves the other wallet even when EntryList only receives one wallet’s entries', async () => {
    let cateringId = ''
    function SingleWalletList() {
      const wallet = useWallet(cateringId)
      const entries = useEntries(cateringId)
      if (!wallet || !entries) return null
      return <EntryList entries={entries} wallets={[wallet]} showWallet={false} />
    }

    await renderApp(<SingleWalletList />, {
      seed: async (repo) => {
        const src = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
        const dst = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
        cateringId = dst.id
        await repo.addTransfer({
          fromWalletId: src.id,
          toWalletId: dst.id,
          amount: 20_000_000,
          description: 'Modal catering',
          tags: [],
        })
      },
    })

    const row = await screen.findByRole('link')
    expect(await within(row).findByText('From Personal')).toBeInTheDocument()
    expect(within(row).getByRole('img', { name: 'Transfer' })).toBeInTheDocument()
  })
})
