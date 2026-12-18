import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '#/test/render-app'
import { useWallets } from '#/lib/db/hooks'
import { CurrencyLockedError } from '#/lib/db/ledger-repo'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { TABLET_QUERY } from '#/features/shell/use-is-tablet'
import { WalletForm } from './WalletForm'

/** The edit form for the only wallet, once it has loaded. */
function EditOnlyWallet({ onClose }: { onClose: () => void }) {
  const wallets = useWallets()
  return wallets?.[0] ? <WalletForm wallet={wallets[0]} onClose={onClose} /> : null
}

const LOCK_MESSAGE = "Currency can't change after the first entry. This wallet already has entries in this currency."

async function seedWallet(repo: LedgerRepo, { withEntry = false } = {}) {
  const wallet = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  if (withEntry) {
    await repo.addEntry({ walletId: wallet.id, kind: 'income', amount: 100_000, description: 'DP', tags: [] })
  }
}

describe('WalletForm', () => {
  it('creates a wallet in IDR by default', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { repo } = await renderApp(<WalletForm onClose={onClose} />)

    const sheet = await screen.findByRole('dialog', { name: 'New wallet' })
    const name = within(sheet).getByRole('textbox', { name: 'Name' })
    expect(name).toHaveFocus()
    await user.type(name, '  Catering ')
    await user.click(within(sheet).getByRole('button', { name: 'Create wallet' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    const { wallets } = await repo.snapshot()
    expect(wallets).toHaveLength(1)
    expect(wallets[0]).toMatchObject({ name: 'Catering', currency: 'IDR', archived: false, deleted: false })
  })

  it('creates a wallet in the chosen currency', async () => {
    const user = userEvent.setup()
    const { repo } = await renderApp(<WalletForm onClose={vi.fn()} />)

    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Savings USD')
    await user.click(screen.getByRole('button', { name: /Currency/ }))
    await user.type(screen.getByRole('searchbox', { name: 'Search currencies' }), 'usd')
    await user.click(screen.getByRole('option', { name: 'US Dollar (USD)' }))
    await user.click(screen.getByRole('button', { name: 'Create wallet' }))

    await waitFor(async () => expect((await repo.snapshot()).wallets).toHaveLength(1))
    expect((await repo.snapshot()).wallets[0]).toMatchObject({ name: 'Savings USD', currency: 'USD' })
  })

  it.each([[''], ['   ']])('refuses the name %j and saves nothing', async (typed) => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { repo } = await renderApp(<WalletForm onClose={onClose} />)

    const name = await screen.findByRole('textbox', { name: 'Name' })
    if (typed) await user.type(name, typed)
    await user.click(screen.getByRole('button', { name: 'Create wallet' }))

    expect(await screen.findByText('Give the wallet a name')).toBeInTheDocument()
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveAccessibleDescription('Give the wallet a name')
    expect(onClose).not.toHaveBeenCalled()
    expect((await repo.snapshot()).wallets).toEqual([])
  })

  it('locks the currency of a wallet that has an entry, and still renames it', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { repo } = await renderApp(<EditOnlyWallet onClose={onClose} />, {
      seed: (r) => seedWallet(r, { withEntry: true }),
    })

    const sheet = await screen.findByRole('dialog', { name: 'Edit wallet' })
    expect(await within(sheet).findByText(LOCK_MESSAGE)).toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: /Currency/ })).not.toBeInTheDocument()

    const name = within(sheet).getByRole('textbox', { name: 'Name' })
    await user.clear(name)
    await user.type(name, 'Katering')
    await user.click(within(sheet).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect((await repo.snapshot()).wallets[0]).toMatchObject({ name: 'Katering', currency: 'IDR' })
  })

  it('locks the currency as soon as the first entry arrives', async () => {
    const { repo } = await renderApp(<EditOnlyWallet onClose={vi.fn()} />, { seed: (r) => seedWallet(r) })

    expect(await screen.findByRole('button', { name: /Currency/ })).toBeInTheDocument()
    const [wallet] = (await repo.snapshot()).wallets
    await repo.addEntry({ walletId: wallet.id, kind: 'expense', amount: 5_000, description: 'Gas', tags: [] })

    expect(await screen.findByText(LOCK_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Currency/ })).not.toBeInTheDocument()
  })

  it('changes the currency of a wallet without entries', async () => {
    const user = userEvent.setup()
    const { repo } = await renderApp(<EditOnlyWallet onClose={vi.fn()} />, { seed: (r) => seedWallet(r) })

    await user.click(await screen.findByRole('button', { name: /Currency/ }))
    await user.type(screen.getByRole('searchbox', { name: 'Search currencies' }), 'myr')
    await user.click(screen.getByRole('option', { name: 'Malaysian Ringgit (MYR)' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(async () => expect((await repo.snapshot()).wallets[0].currency).toBe('MYR'))
  })

  it('shows the lock message when the repository refuses a currency change', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const { repo } = await renderApp(<EditOnlyWallet onClose={onClose} />, { seed: (r) => seedWallet(r) })
    // An entry for this wallet arrived by sync after the form opened.
    vi.spyOn(repo, 'updateWallet').mockImplementationOnce(async (id) => {
      throw new CurrencyLockedError(id)
    })

    await user.click(await screen.findByRole('button', { name: /Currency/ }))
    await user.type(screen.getByRole('searchbox', { name: 'Search currencies' }), 'usd')
    await user.click(screen.getByRole('option', { name: 'US Dollar (USD)' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText(LOCK_MESSAGE)).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Currency' })).toHaveTextContent('IDR Indonesian Rupiah')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('renders a Dialog on tablet/desktop (>= 768px) and a Drawer on phone (< 768px)', async () => {
    const original = window.matchMedia
    const setTablet = (isTablet: boolean) => {
      window.matchMedia = (query: string): MediaQueryList => ({
        matches: isTablet && query === TABLET_QUERY,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      })
    }
    onTestFinished(() => {
      window.matchMedia = original
    })

    setTablet(false)
    const phone = await renderApp(<WalletForm onClose={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'New wallet' })).toHaveAttribute('data-slot', 'drawer-title')
    phone.unmount()

    setTablet(true)
    await renderApp(<WalletForm onClose={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'New wallet' })).toHaveAttribute('data-slot', 'dialog-title')
  })
})
