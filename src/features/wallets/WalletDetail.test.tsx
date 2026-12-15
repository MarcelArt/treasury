import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '#/test/render-app'
import { useWallets } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { WalletDetail } from './WalletDetail'
import { WalletList } from './WalletList'

/** The tablet arrangement: the list beside the detail of the wallet named `name`. */
function ListAndDetail({ name, onDeleted }: { name: string; onDeleted?: () => void }) {
  const wallets = useWallets({ includeArchived: true })
  const wallet = wallets?.find((w) => w.name === name)
  return (
    <>
      <WalletList />
      {wallet && <WalletDetail walletId={wallet.id} onDeleted={onDeleted} />}
    </>
  )
}

/** Rent: income 1.000.000, expense 1.250.000 → −250.000. Spare: no entries. */
async function seed(repo: LedgerRepo) {
  const rent = await repo.createWallet({ name: 'Rent', currency: 'IDR' })
  await repo.addEntry({ walletId: rent.id, kind: 'income', amount: 100_000_000, description: 'Transfer in', tags: [] })
  await repo.addEntry({ walletId: rent.id, kind: 'expense', amount: 125_000_000, description: 'December rent', tags: [] })
  await repo.createWallet({ name: 'Spare', currency: 'USD' })
}

const plain = (text: string | null) => text?.replace(/ /g, ' ')

describe('WalletDetail', () => {
  it('shows a balance below zero as negative, with a warning', async () => {
    await renderApp(<ListAndDetail name="Rent" />, { seed })

    const article = await screen.findByRole('article', { name: 'Rent' })
    const readout = within(article).getByRole('region', { name: 'Balance' })
    const amount = readout.querySelector('[data-sign]')
    expect(amount).toHaveAttribute('data-sign', 'negative')
    expect(plain(amount?.textContent ?? null)).toBe('IDR −250,000')
    expect(within(readout).getByText('Below zero')).toBeInTheDocument()
  })

  it('disables Delete on a wallet with entries and says to archive instead', async () => {
    const user = userEvent.setup()
    await renderApp(<ListAndDetail name="Rent" />, { seed })

    const article = await screen.findByRole('article', { name: 'Rent' })
    const remove = within(article).getByRole('button', { name: 'Delete' })
    expect(remove).toHaveAttribute('aria-disabled', 'true')
    expect(remove).toHaveAccessibleDescription('Wallets with entries can be archived instead.')

    await user.click(remove)
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('archives a wallet into "Archived (1)" and unarchives it back', async () => {
    const user = userEvent.setup()
    const { repo } = await renderApp(<ListAndDetail name="Rent" />, { seed })

    const article = await screen.findByRole('article', { name: 'Rent' })
    await user.click(within(article).getByRole('button', { name: 'Archive' }))

    const toggle = await screen.findByRole('button', { name: 'Archived (1)' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(within(screen.getByRole('list', { name: 'Wallets' })).queryByRole('link', { name: /Rent/ })).not.toBeInTheDocument()
    await user.click(toggle)
    expect(within(screen.getByRole('list', { name: 'Archived (1)' })).getByRole('link', { name: /Rent/ })).toBeInTheDocument()
    expect((await repo.snapshot()).wallets.find((w) => w.name === 'Rent')?.archived).toBe(true)

    await user.click(within(article).getByRole('button', { name: 'Unarchive' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Archived/ })).not.toBeInTheDocument())
    expect(within(screen.getByRole('list', { name: 'Wallets' })).getByRole('link', { name: /Rent/ })).toBeInTheDocument()
  })

  it('deletes an empty wallet after confirmation', async () => {
    const user = userEvent.setup()
    const onDeleted = vi.fn()
    const { repo } = await renderApp(<ListAndDetail name="Spare" onDeleted={onDeleted} />, { seed })

    const article = await screen.findByRole('article', { name: 'Spare' })
    await user.click(within(article).getByRole('button', { name: 'Delete' }))
    const confirm = await screen.findByRole('alertdialog', { name: 'Delete “Spare”?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('link', { name: /Spare/ })).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: /Rent/ })).toBeInTheDocument()
    expect((await repo.snapshot()).wallets.find((w) => w.name === 'Spare')?.deleted).toBe(true)
  })

  it('keeps the wallet when the confirmation is cancelled', async () => {
    const user = userEvent.setup()
    const { repo } = await renderApp(<ListAndDetail name="Spare" />, { seed })

    await user.click(within(await screen.findByRole('article', { name: 'Spare' })).getByRole('button', { name: 'Delete' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect((await repo.snapshot()).wallets.every((w) => !w.deleted)).toBe(true)
  })

  it('renames the wallet from Edit', async () => {
    const user = userEvent.setup()
    await renderApp(<ListAndDetail name="Spare" />, { seed })

    await user.click(within(await screen.findByRole('article', { name: 'Spare' })).getByRole('button', { name: 'Edit' }))
    const name = within(await screen.findByRole('dialog', { name: 'Edit wallet' })).getByRole('textbox', { name: 'Name' })
    await user.clear(name)
    await user.type(name, 'Spare cash')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('link', { name: /Spare cash/ })).toBeInTheDocument()
  })

  it('shows a not-found message with a way back for a missing wallet', async () => {
    await renderApp(<WalletDetail walletId="missing" />)

    expect(await screen.findByText("This wallet doesn't exist or was deleted.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Wallets' })).toHaveAttribute('href', '/wallets')
  })

  it("lists the wallet's entries by day, or says there are none", async () => {
    await renderApp(<ListAndDetail name="Rent" />, { seed })

    const article = await screen.findByRole('article', { name: 'Rent' })
    const entries = within(article).getByRole('region', { name: 'Entries' })
    const rows = within(entries).getAllByRole('link')
    expect(rows.map((row) => row.querySelector('[data-sign]')?.textContent?.replace(/\u00a0/g, ' '))).toEqual(
      expect.arrayContaining(['−IDR 1,250,000', '+IDR 1,000,000']),
    )
    expect(within(entries).getByText('December rent')).toBeInTheDocument()
  })

  it('says a wallet without entries has none', async () => {
    await renderApp(<ListAndDetail name="Spare" />, { seed })

    const article = await screen.findByRole('article', { name: 'Spare' })
    expect(within(article).getByText('No entries in this wallet yet.')).toBeInTheDocument()
  })
})
