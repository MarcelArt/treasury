import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '#/test/render-app'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { HomeScreen } from './HomeScreen'

const plain = (text: string | null) => text?.replace(/ /g, ' ')

async function income(repo: LedgerRepo, name: string, currency: string, amount: number) {
  const wallet = await repo.createWallet({ name, currency })
  await repo.addEntry({ walletId: wallet.id, kind: 'income', amount, description: 'Opening', tags: [] })
  return wallet
}

/** IDR 1.000.000 and 250.000, USD 12.50, and an archived IDR wallet holding 999. */
async function seedWallets(repo: LedgerRepo) {
  await income(repo, 'Personal', 'IDR', 100_000_000)
  await income(repo, 'Catering', 'IDR', 25_000_000)
  await income(repo, 'Savings USD', 'USD', 1_250)
  const old = await income(repo, 'Arisan 2025', 'IDR', 99_900)
  await repo.updateWallet(old.id, { archived: true })
}

/** Waits for the wallet tiles, then returns the tile named `name`. */
async function walletCard(name: RegExp, region = 'Wallets') {
  return within(await screen.findByRole('region', { name: region })).getByRole('link', { name })
}

function totals(name: string) {
  const readout = screen.getByRole('region', { name })
  return within(readout)
    .getAllByRole('listitem')
    .map((item) => plain(item.textContent))
}

describe('HomeScreen', () => {
  it('invites the first wallet when there are none', async () => {
    const user = userEvent.setup()
    await renderApp(<HomeScreen />)

    const create = await screen.findByRole('button', { name: 'Create your first wallet' })
    expect(screen.getByRole('heading', { name: 'No wallets yet' })).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Totals' })).getByText('Totals appear once you have a wallet.')).toBeInTheDocument()

    await user.click(create)
    expect(await screen.findByRole('dialog', { name: 'New wallet' })).toBeInTheDocument()
  })

  it('shows one total per currency over active wallets, unconverted, and a card per active wallet', async () => {
    await renderApp(<HomeScreen />, { seed: seedWallets })

    await walletCard(/Personal/)
    expect(totals('Totals')).toEqual(['IDR 1,250,000', '$12.50'])

    const cards = within(screen.getByRole('region', { name: 'Wallets' })).getAllByRole('link')
    expect(cards.map((card) => plain(card.textContent))).toEqual(['CateringIDR 250,000', 'PersonalIDR 1,000,000', 'Savings USD$12.50'])
    expect(screen.queryByText('Arisan 2025')).not.toBeInTheDocument()
  })

  it('formats totals in Indonesian', async () => {
    await renderApp(<HomeScreen />, { seed: seedWallets, language: 'id' })

    await walletCard(/Personal/, 'Dompet')
    expect(totals('Total')).toEqual(['Rp 1.250.000', 'US$12,50'])
  })

  it('shows a wallet below zero in the expense ink with a warning', async () => {
    await renderApp(<HomeScreen />, {
      seed: async (repo) => {
        const rent = await repo.createWallet({ name: 'Rent', currency: 'IDR' })
        await repo.addEntry({ walletId: rent.id, kind: 'expense', amount: 50_000_000, description: 'Deposit', tags: [] })
      },
    })

    const card = await walletCard(/Rent/)
    const balance = card.querySelector('[data-sign]')
    expect(balance).toHaveAttribute('data-sign', 'negative')
    expect(balance).toHaveClass('text-expense')
    expect(plain(balance?.textContent ?? null)).toBe('−IDR 500,000')
    expect(within(card).getByText('Below zero')).toBeInTheDocument()
    expect(totals('Totals')).toEqual(['IDR −500,000'])
  })

  it('updates the totals when an entry is added', async () => {
    const { repo } = await renderApp(<HomeScreen />, { seed: seedWallets })

    await walletCard(/Personal/)
    const usd = (await repo.snapshot()).wallets.find((w) => w.currency === 'USD')!
    await repo.addEntry({ walletId: usd.id, kind: 'expense', amount: 250, description: 'Fee', tags: [] })

    expect(await screen.findByText('10')).toBeInTheDocument()
    expect(totals('Totals')).toEqual(['IDR 1,250,000', '$10'])
  })

  it('lists the 10 most recent entries, newest first, with a link to History', async () => {
    const { repo } = await renderApp(<HomeScreen />, {
      seed: async (repo) => {
        const wallet = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
        for (let day = 1; day <= 12; day++) {
          await repo.addEntry({
            walletId: wallet.id,
            kind: 'expense',
            amount: 100_000,
            description: `Entry ${day}`,
            tags: [],
            occurredAt: `2026-01-${String(day).padStart(2, '0')}T05:00:00.000Z`,
          })
        }
      },
    })

    const recent = await screen.findByRole('region', { name: 'Recent entries' })
    const rows = within(recent).getAllByRole('listitem')
    expect(rows).toHaveLength(10)
    expect(rows.map((row) => row.querySelector('a > span > span')?.textContent)).toEqual(
      [12, 11, 10, 9, 8, 7, 6, 5, 4, 3].map((day) => `Entry ${day}`),
    )
    expect(within(rows[0]).getByRole('link')).toHaveAttribute('href', expect.stringMatching(/^\/entries\/.+/))
    expect(within(recent).getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/history')
    expect(totals('Totals')).toEqual(['IDR −12,000'])

    const wallet = (await repo.snapshot()).wallets[0]
    await repo.addEntry({ walletId: wallet.id, kind: 'income', amount: 10_000, description: 'Refund', tags: [] })

    await waitFor(() => expect(totals('Totals')).toEqual(['IDR −11,900']))
    expect(within(recent).getAllByRole('listitem')).toHaveLength(10)
    expect(within(recent).getByText('Refund')).toBeInTheDocument()
  })
})
