import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { deviceSettings } from '#/lib/settings/device-settings'
import { renderApp } from '#/test/render-app'
import { HomeScreen } from './HomeScreen'

const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')

/** Today, for the section's current month. */
const services = { now: () => Date.parse('2026-01-20T05:00:00.000Z') }

/** January 2026 over two IDR wallets, one USD wallet, and a transfer between the first two. */
async function seed(repo: LedgerRepo) {
  const personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  const catering = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  const usd = await repo.createWallet({ name: 'Dollars', currency: 'USD' })
  const occurredAt = '2026-01-10T05:00:00.000Z'
  const add = (walletId: string, kind: 'income' | 'expense', amount: number, tags: string[], at = occurredAt) =>
    repo.addEntry({ walletId, kind, amount: amount * 100, description: 'x', tags, occurredAt: at })
  await add(personal.id, 'income', 800_000, ['salary'])
  await add(catering.id, 'income', 200_000, ['orders'])
  await add(personal.id, 'expense', 150_000, ['food'])
  await add(catering.id, 'expense', 100_000, [])
  await add(usd.id, 'expense', 12, ['domain'])
  await add(personal.id, 'expense', 70_000, ['gifts'], '2025-12-10T05:00:00.000Z')
}

async function notes() {
  return screen.findByRole('region', { name: 'Financial notes' })
}

const rows = (region: HTMLElement, list: string) =>
  within(within(region).getByRole('list', { name: list }))
    .getAllByRole('button')
    .map((row) => plain(row.textContent))

describe('Financial notes', () => {
  it('adds up the month over all active wallets, IDR first, and splits it by tag', async () => {
    const user = userEvent.setup()
    await renderApp(<HomeScreen />, { seed, services, extraPaths: ['/summary'] })
    const region = await notes()

    expect(within(region).getByText('Net').nextElementSibling).toHaveTextContent('+IDR 750,000')
    expect(rows(region, 'Cashflow')).toEqual(['Income80%+IDR 1,000,000', 'Expense20%−IDR 250,000'])
    expect(region.querySelectorAll('[data-slice]')).toHaveLength(2)

    await user.click(within(region).getByRole('radio', { name: 'Expense' }))
    expect(rows(region, 'Expense')).toEqual(['food60%IDR 150,000', 'Untagged40%IDR 100,000'])

    const food = within(region).getByRole('button', { name: /^food/ })
    await user.click(food)
    await user.unhover(food)
    expect(food).toHaveAttribute('aria-pressed', 'true')
    expect(within(region).queryByText('Total expense')).not.toBeInTheDocument()
    await user.click(food)
    await user.unhover(food)
    expect(within(region).getByText('Total expense')).toBeInTheDocument()

    expect(within(region).getByRole('link', { name: 'See cashflow details' })).toHaveAttribute(
      'href',
      '/summary?currency=IDR',
    )
  })

  it('leaves an archived wallet out, and says so when the month has nothing', async () => {
    await renderApp(<HomeScreen />, {
      services,
      seed: async (repo) => {
        const wallet = await repo.createWallet({ name: 'Old', currency: 'IDR' })
        await repo.addEntry({ walletId: wallet.id, kind: 'income', amount: 100, description: 'x', tags: [] })
        await repo.updateWallet(wallet.id, { archived: true })
      },
    })
    expect(await within(await notes()).findByText('No income or expenses in January 2026')).toBeInTheDocument()
  })

  it('hides figures and shares in privacy mode', async () => {
    deviceSettings.update({ privacyMode: true })
    await renderApp(<HomeScreen />, { seed, services })
    const region = await notes()
    expect(rows(region, 'Cashflow')).toEqual(['Income••••••', 'Expense••••••'])
    expect(region.textContent).not.toMatch(/\d%|000/)
  })
})

describe('Gold prices on Home', () => {
  it('lists common weights per brand, and stays readable in privacy mode', async () => {
    const user = userEvent.setup()
    deviceSettings.update({ privacyMode: true })
    await renderApp(<HomeScreen />, { extraPaths: ['/gold'] })
    const region = await screen.findByRole('region', { name: 'Gold prices' })
    const row = async (name: RegExp) => plain((await within(region).findByRole('row', { name })).textContent)

    expect(await row(/^1 g/)).toMatch(/^1 gIDR 1,700,000IDR 1,600,000$/)
    await user.click(within(region).getByRole('radio', { name: 'UBS' }))
    expect(await row(/^1 g/)).toMatch(/^1 gIDR 1,680,000IDR 1,570,000$/)
    expect(within(region).getByRole('link')).toHaveAttribute('href', '/gold?prices=ubs')
  })
})
