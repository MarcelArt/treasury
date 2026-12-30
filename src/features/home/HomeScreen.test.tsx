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
      within(screen.getByRole('region', { name: 'Active balance' })).getByText('Totals appear once you have a wallet.'),
    ).toBeInTheDocument()

    await user.click(create)
    expect(await screen.findByRole('dialog', { name: 'New wallet' })).toBeInTheDocument()
  })

  it('shows per-currency totals, active wallet cards with quick + links, and omits archived wallets', async () => {
    const { repo } = await renderApp(<HomeScreen />, { seed: seedWallets, extraPaths: ['/wallets'] })

    await walletLink(/^Personal/)
    const personal = (await repo.snapshot()).wallets.find((w) => w.name === 'Personal')!
    expect(totals('Active balance')).toEqual(['IDR 1,250,000', '$12.50'])
    const balance = screen.getByRole('region', { name: 'Active balance' })
    expect(within(balance).getByRole('link', { name: 'Entry history' })).toHaveAttribute('href', '/history')
    expect(within(balance).getByText('3 wallets')).toBeInTheDocument()

    const walletsRegion = screen.getByRole('region', { name: 'Wallets' })
    expect(within(walletsRegion).getByRole('link', { name: 'See all wallets' })).toHaveAttribute('href', '/wallets')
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
    expect(totals('Saldo aktif')).toEqual(['Rp 1.250.000', 'US$12,50'])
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
    expect(totals('Active balance')).toEqual(['−IDR 500,000'])
  })

  it('updates the totals when an entry is added', async () => {
    const { repo } = await renderApp(<HomeScreen />, { seed: seedWallets })

    await walletLink(/^Personal/)
    const usd = (await repo.snapshot()).wallets.find((w) => w.currency === 'USD')!
    await repo.addEntry({ walletId: usd.id, kind: 'expense', amount: 250, description: 'Fee', tags: [] })

    await waitFor(() => expect(totals('Active balance')).toEqual(['IDR 1,250,000', '$10']))
  })

  it('masks balances, totals, and Below zero warning in privacy mode while keeping wallet names visible', async () => {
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
    expect(totals('Active balance')).toEqual(['••••••'])

    // Everything but the public gold prices.
    const goldPrices = screen.getByRole('region', { name: 'Gold prices' }).textContent
    expect(document.body.textContent.replace(goldPrices, '')).not.toMatch(/500,000|500\.000/)
  })

  it('invites gold tracking on the gold card when there are no active gold holdings', async () => {
    const user = userEvent.setup()
    await renderApp(<HomeScreen />, { seed: seedWallets, extraPaths: ['/gold'] })

    await walletLink(/^Personal/)
    const gold = screen.getByRole('region', { name: 'Gold' })
    expect(within(gold).getByText('No gold yet')).toBeInTheDocument()
    expect(within(gold).getByRole('link')).toHaveAttribute('href', '/gold')
    expect(gold.querySelectorAll('[data-pl-badge="true"]')).toHaveLength(0)

    await user.click(within(gold).getByRole('button', { name: 'Add gold' }))
    expect(await screen.findByRole('dialog', { name: 'Add gold holding' })).toBeInTheDocument()
  })

  it('renders the gold card after the balance, linking to /gold when active holdings exist, and respects Privacy mode', async () => {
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
    const totalsRegion = screen.getByRole('region', { name: 'Active balance' })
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

  it('keeps the privacy toggle on the balance card, and on the gold card once there is gold', async () => {
    const user = userEvent.setup()
    await renderApp(<HomeScreen />, {
      seed: async (repo) => {
        await seedWallets(repo)
        await repo.addGoldHolding({
          brand: 'antam',
          weightGrams: 5,
          buyPrice: 750_000_000,
          purchasedAt: '2026-01-10T08:00:00.000Z',
        })
      },
    })
    await walletLink(/^Personal/)

    const balance = screen.getByRole('region', { name: 'Active balance' })
    const gold = screen.getByRole('region', { name: 'Gold' })
    await user.click(within(balance).getByRole('button', { name: 'Hide amounts' }))
    expect(deviceSettings.get().privacyMode).toBe(true)
    await user.click(await within(gold).findByRole('button', { name: 'Show amounts' }))
    expect(deviceSettings.get().privacyMode).toBe(false)
  })

  it('lays out the sections in order: menu, wallets, financial notes, gold prices', async () => {
    await renderApp(<HomeScreen />, { seed: seedWallets })
    await walletLink(/^Personal/)
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Portfolio', 'Main menu', 'Wallets', 'Financial notes', 'Gold prices'])
  })
})

describe('Home main menu', () => {
  const menu = () => screen.getByRole('navigation', { name: 'Main menu' })
  const items = () =>
    within(menu())
      .getAllByRole('listitem')
      .map((item) => item.textContent)

  it('starts with Wallets and Gold', async () => {
    await renderApp(<HomeScreen />, { extraPaths: ['/wallets', '/gold'] })
    await screen.findByRole('navigation', { name: 'Main menu' })
    expect(items()).toEqual(['Wallets', 'Gold'])
    expect(within(menu()).getByRole('link', { name: 'Wallets' })).toHaveAttribute('href', '/wallets')
    expect(within(menu()).getByRole('link', { name: 'Gold' })).toHaveAttribute('href', '/gold')
  })

  it('adds, reorders and removes shortcuts, keeps them on this device, and resets', async () => {
    const user = userEvent.setup()
    await renderApp(<HomeScreen />, { extraPaths: ['/wallets', '/gold', '/tags'] })
    await user.click(await screen.findByRole('button', { name: 'Edit main menu' }))
    const editor = await screen.findByRole('dialog', { name: 'Edit main menu' })
    const button = (name: string) => within(editor).getByRole('button', { name })
    const stored = () => deviceSettings.get().homeMenu

    await user.click(button('Add Tags'))
    expect(stored()).toEqual(['wallets', 'gold', 'tags'])
    // The pressed button is gone, so focus moves to its opposite.
    expect(button('Remove Tags')).toHaveFocus()

    await user.click(button('Move Tags up'))
    expect(stored()).toEqual(['wallets', 'tags', 'gold'])
    expect(button('Move Tags up')).toHaveFocus()

    await user.click(button('Move Tags up'))
    await user.click(button('Move Tags up')) // Already first: nothing happens.
    expect(stored()).toEqual(['tags', 'wallets', 'gold'])
    expect(button('Move Tags up')).toHaveAttribute('aria-disabled', 'true')

    await user.click(button('Remove Wallets'))
    expect(stored()).toEqual(['tags', 'gold'])

    await user.click(button('Done'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(items()).toEqual(['Tags', 'Gold'])

    await user.click(screen.getByRole('button', { name: 'Edit main menu' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Reset' }))
    expect(stored()).toEqual(['wallets', 'gold'])
  })

  it('opens a form from a shortcut that adds something', async () => {
    const user = userEvent.setup()
    deviceSettings.update({ homeMenu: ['new-wallet', 'gold-prices', 'backup'] })
    await renderApp(<HomeScreen />, { extraPaths: ['/gold', '/settings'] })
    await screen.findByRole('navigation', { name: 'Main menu' })
    expect(within(menu()).getByRole('link', { name: 'Gold prices' })).toHaveAttribute('href', '/gold?prices=antam')
    expect(within(menu()).getByRole('link', { name: 'Backup' })).toHaveAttribute('href', '/settings#backup')

    await user.click(within(menu()).getByRole('button', { name: 'New wallet' }))
    expect(await screen.findByRole('dialog', { name: 'New wallet' })).toBeInTheDocument()
  })

  it('says how to fill an empty menu', async () => {
    deviceSettings.update({ homeMenu: [] })
    await renderApp(<HomeScreen />)
    await screen.findByRole('navigation', { name: 'Main menu' })
    expect(within(menu()).queryByRole('list')).not.toBeInTheDocument()
    expect(within(menu()).getByRole('button', { name: 'Edit main menu' })).toBeInTheDocument()
  })
})
