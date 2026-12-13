import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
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

    await screen.findByRole('link', { name: /Personal/ })
    expect(totals('Totals')).toEqual(['IDR 1,250,000', '$12.50'])

    const cards = within(screen.getByRole('region', { name: 'Wallets' })).getAllByRole('link')
    expect(cards.map((card) => plain(card.textContent))).toEqual(['CateringIDR 250,000', 'PersonalIDR 1,000,000', 'Savings USD$12.50'])
    expect(screen.queryByText('Arisan 2025')).not.toBeInTheDocument()
  })

  it('formats totals in Indonesian', async () => {
    await renderApp(<HomeScreen />, { seed: seedWallets, language: 'id' })

    await screen.findByRole('link', { name: /Personal/ })
    expect(totals('Total')).toEqual(['Rp 1.250.000', 'US$12,50'])
  })

  it('shows a wallet below zero in the expense ink with a warning', async () => {
    await renderApp(<HomeScreen />, {
      seed: async (repo) => {
        const rent = await repo.createWallet({ name: 'Rent', currency: 'IDR' })
        await repo.addEntry({ walletId: rent.id, kind: 'expense', amount: 50_000_000, description: 'Deposit', tags: [] })
      },
    })

    const card = await screen.findByRole('link', { name: /Rent/ })
    const balance = card.querySelector('[data-sign]')
    expect(balance).toHaveAttribute('data-sign', 'negative')
    expect(balance).toHaveClass('text-expense')
    expect(plain(balance?.textContent ?? null)).toBe('−IDR 500,000')
    expect(within(card).getByText('Below zero')).toBeInTheDocument()
    expect(totals('Totals')).toEqual(['IDR −500,000'])
  })

  it('updates the totals when an entry is added', async () => {
    const { repo } = await renderApp(<HomeScreen />, { seed: seedWallets })

    await screen.findByRole('link', { name: /Personal/ })
    const usd = (await repo.snapshot()).wallets.find((w) => w.currency === 'USD')!
    await repo.addEntry({ walletId: usd.id, kind: 'expense', amount: 250, description: 'Fee', tags: [] })

    expect(await screen.findByText('10')).toBeInTheDocument()
    expect(totals('Totals')).toEqual(['IDR 1,250,000', '$10'])
  })
})
