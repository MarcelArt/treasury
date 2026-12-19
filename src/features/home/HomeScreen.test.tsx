import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { makeGoldPriceSnapshot } from '#/test/factories'
import { FakeGoldPriceClient } from '#/test/fakes/fake-gold-price'
import { renderApp } from '#/test/render-app'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { deviceSettings } from '#/lib/settings/device-settings'
import { HomeScreen } from './HomeScreen'

const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')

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

/** Waits for the wallet cards, then returns the card link named `name`. */
async function walletLink(name: RegExp, region = 'Wallets') {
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
    expect(
      within(screen.getByRole('region', { name: 'Cash' })).getByText('Totals appear once you have a wallet.'),
    ).toBeInTheDocument()

    await user.click(create)
    expect(await screen.findByRole('dialog', { name: 'New wallet' })).toBeInTheDocument()
  })

  it('shows per-currency totals, active wallet cards with quick + links, and omits archived wallets', async () => {
    const { repo } = await renderApp(<HomeScreen />, { seed: seedWallets, extraPaths: ['/wallets'] })

    await walletLink(/^Personal/)
    const personal = (await repo.snapshot()).wallets.find((w) => w.name === 'Personal')!
    expect(totals('Cash')).toEqual(['IDR 1,250,000', '$12.50'])
    const cash = screen.getByRole('region', { name: 'Cash' })
    expect(within(cash).getByRole('link')).toHaveAttribute('href', '/wallets')
    expect(within(cash).getByText('3 wallets')).toBeInTheDocument()
    expect(within(cash).getByText('One total per currency, never converted')).toBeInTheDocument()

    const walletsRegion = screen.getByRole('region', { name: 'Wallets' })
    expect(within(walletsRegion).getByRole('link', { name: /^Catering/ })).toBeInTheDocument()
    expect(within(walletsRegion).getByRole('link', { name: /^Personal/ })).toBeInTheDocument()
    expect(within(walletsRegion).getByRole('link', { name: /^Savings USD/ })).toBeInTheDocument()
    expect(screen.queryByText('Arisan 2025')).not.toBeInTheDocument()

    const quickAdd = within(walletsRegion).getByRole('link', { name: 'Add entry to Personal' })
    expect(quickAdd).toHaveAttribute('href', `/wallets/${personal.id}?add=expense`)
  })

  it('formats totals in Indonesian', async () => {
    await renderApp(<HomeScreen />, { seed: seedWallets, language: 'id' })

    await walletLink(/^Personal/, 'Dompet')
    expect(totals('Kas')).toEqual(['Rp 1.250.000', 'US$12,50'])
  })

  it('shows a wallet below zero in the expense ink with a warning badge', async () => {
    await renderApp(<HomeScreen />, {
      seed: async (repo) => {
        const rent = await repo.createWallet({ name: 'Sewa rumah', currency: 'IDR' })
        await repo.addEntry({ walletId: rent.id, kind: 'expense', amount: 50_000_000, description: 'Deposit', tags: [] })
      },
    })

    const link = await walletLink(/^Sewa rumah/)
    const card = link.closest('.relative')!
    const balance = card.querySelector('[data-sign]')
    expect(balance).toHaveAttribute('data-sign', 'negative')
    expect(balance).toHaveClass('text-expense')
    expect(plain(balance?.textContent ?? null)).toBe('−IDR 500,000')
    expect(within(card as HTMLElement).getByText('Below zero')).toBeInTheDocument()
    expect(totals('Cash')).toEqual(['−IDR 500,000'])
  })

  it('updates the totals when an entry is added', async () => {
    const { repo } = await renderApp(<HomeScreen />, { seed: seedWallets })

    await walletLink(/^Personal/)
    const usd = (await repo.snapshot()).wallets.find((w) => w.currency === 'USD')!
    await repo.addEntry({ walletId: usd.id, kind: 'expense', amount: 250, description: 'Fee', tags: [] })

    await waitFor(() => expect(totals('Cash')).toEqual(['IDR 1,250,000', '$10']))
  })

  it('lists the 5 most recent entries newest first, opens EditEntryOverlay on click, and links to History', async () => {
    const user = userEvent.setup()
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
    expect(rows).toHaveLength(5)
    expect(rows.map((row) => row.querySelector('button > span > span')?.textContent)).toEqual(
      [12, 11, 10, 9, 8].map((day) => `Entry ${day}`),
    )
    expect(within(recent).getByRole('link', { name: 'See all' })).toHaveAttribute('href', '/history')
    expect(totals('Cash')).toEqual(['−IDR 12,000'])

    await user.click(within(recent).getByRole('button', { name: /Entry 12/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' })
    expect(await within(dialog).findByRole('textbox', { name: 'Description' })).toHaveValue('Entry 12')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    const wallet = (await repo.snapshot()).wallets[0]
    await repo.addEntry({ walletId: wallet.id, kind: 'income', amount: 10_000, description: 'Refund', tags: [] })

    await waitFor(() => expect(totals('Cash')).toEqual(['−IDR 11,900']))
    expect(within(recent).getAllByRole('listitem')).toHaveLength(5)
    expect(within(recent).getByText('Refund')).toBeInTheDocument()
  })

  it('masks balances, totals, and Below zero warning in privacy mode while keeping names and descriptions visible', async () => {
    deviceSettings.update({ privacyMode: true })
    await renderApp(<HomeScreen />, {
      seed: async (repo) => {
        const rent = await repo.createWallet({ name: 'Sewa rumah', currency: 'IDR' })
        await repo.addEntry({
          walletId: rent.id,
          kind: 'expense',
          amount: 50_000_000,
          description: 'Deposit bulan depan',
          tags: [],
        })
      },
    })

    const link = await walletLink(/^Sewa rumah/)
    const card = link.closest('.relative') as HTMLElement
    const balance = card.querySelector('[data-sign]')
    expect(balance).toHaveAttribute('data-sign', 'masked')
    expect(balance).toHaveAttribute('data-masked', 'true')
    expect(balance).toHaveTextContent('••••••')
    expect(balance).not.toHaveClass('text-expense')
    expect(within(card).queryByText('Below zero')).not.toBeInTheDocument()
    expect(totals('Cash')).toEqual(['••••••'])

    const recent = screen.getByRole('region', { name: 'Recent entries' })
    expect(within(recent).getByText('Deposit bulan depan')).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/500,000|500\.000/)
  })

  it('invites gold tracking in the Gold half when there are no active gold holdings', async () => {
    await renderApp(<HomeScreen />, { seed: seedWallets, extraPaths: ['/gold'] })

    await walletLink(/^Personal/)
    const gold = screen.getByRole('region', { name: 'Gold' })
    expect(within(gold).getByText('No gold yet')).toBeInTheDocument()
    expect(within(gold).getByRole('link')).toHaveAttribute('href', '/gold')
    expect(gold.querySelectorAll('[data-pl-badge="true"]')).toHaveLength(0)
  })

  it('offers what has no tab of its own from the Home menu', async () => {
    const user = userEvent.setup()
    await renderApp(<HomeScreen />, {
      seed: seedWallets,
      extraPaths: ['/gold', '/tags', '/settings'],
    })

    await walletLink(/^Personal/)
    const menu = screen.getByRole('navigation', { name: 'Menu' })
    const href = (name: string) => within(menu).getByRole('link', { name }).getAttribute('href')
    expect(href('Gold prices')).toBe('/gold?prices=antam')
    expect(href('Tags')).toBe('/tags')
    expect(href('Backup')).toBe('/settings#backup')
    expect(href('Settings')).toBe('/settings')
    // Wallets, Gold, History and Summary live in the navigation and the portfolio card.
    expect(within(menu).queryByRole('link', { name: 'History' })).toBeNull()

    await user.click(within(menu).getByRole('button', { name: 'Add gold' }))
    expect(await screen.findByRole('dialog', { name: 'Add gold holding' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('dialog', { name: 'Add gold holding' })).getByRole('button', { name: 'Cancel' }))

    await user.click(within(menu).getByRole('button', { name: 'New wallet' }))
    expect(await screen.findByRole('dialog', { name: 'New wallet' })).toBeInTheDocument()
  })

  it('renders the Gold half after Cash, linking to /gold when active holdings exist, and respects Privacy mode', async () => {
    const snapshot = makeGoldPriceSnapshot()
    await renderApp(<HomeScreen />, {
      extraPaths: ['/gold'],
      services: { goldPrices: new FakeGoldPriceClient(snapshot) },
      seed: async (repo) => {
        await seedWallets(repo)
        // 5g Antam: buy 7,500,000, buyback 7,900,000 -> +5.33%
        await repo.addGoldHolding({
          brand: 'antam',
          weightGrams: 5,
          buyPrice: 750_000_000,
          purchasedAt: '2026-01-10T08:00:00.000Z',
        })
      },
    })

    const goldRegion = await screen.findByRole('region', { name: 'Gold' })
    const totalsRegion = screen.getByRole('region', { name: 'Cash' })
    // Gold sits directly after Cash in DOM order
    expect(totalsRegion.compareDocumentPosition(goldRegion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

    const goldLink = within(goldRegion).getByRole('link')
    expect(goldLink).toHaveAttribute('href', '/gold')
    await waitFor(() => expect(plain(goldRegion.textContent)).toContain('IDR 7,900,000'))
    expect(within(goldRegion).getByText('5 g')).toBeInTheDocument()
    expect(within(goldRegion).getByText('+5.33%')).toBeInTheDocument()

    // Enabling privacy mode masks value & weight and hides P/L badge
    deviceSettings.update({ privacyMode: true })
    await waitFor(() => expect(goldRegion.querySelectorAll('[data-pl-badge="true"]')).toHaveLength(0))
    expect(goldRegion.textContent).not.toContain('7,900,000')
    expect(goldRegion.textContent).not.toContain('5 g')
    expect(goldRegion.querySelectorAll('[data-masked="true"]')).toHaveLength(2)
  })
})
