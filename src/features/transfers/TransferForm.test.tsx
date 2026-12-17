import { describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import type { Wallet } from '#/lib/ledger/types'
import { deviceSettings } from '#/lib/settings/device-settings'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { TransferForm } from './TransferForm'

const state: {
  pribadi: Wallet
  katering: Wallet
  dollarSavings: Wallet
  archivedIdr: Wallet
  all: Wallet[]
} = {
  pribadi: null!,
  katering: null!,
  dollarSavings: null!,
  archivedIdr: null!,
  all: [],
}

async function seed(repo: LedgerRepo) {
  state.pribadi = await repo.createWallet({ name: 'Pribadi', currency: 'IDR' })
  state.katering = await repo.createWallet({ name: 'Katering', currency: 'IDR' })
  state.dollarSavings = await repo.createWallet({ name: 'Dollar savings', currency: 'USD' })
  const arisan = await repo.createWallet({ name: 'Arisan', currency: 'IDR' })
  await repo.updateWallet(arisan.id, { archived: true })
  state.archivedIdr = { ...arisan, archived: true }
  state.all = [state.pribadi, state.katering, state.dollarSavings, state.archivedIdr]
}

const amountInput = () => screen.getByRole('textbox', { name: 'Amount' })
const descriptionInput = () => screen.getByRole('textbox', { name: 'Description' })
const saveButton = () => screen.getByRole('button', { name: 'Save' })

describe('TransferForm (mode="add")', () => {
  it('(a) locks From to Pribadi (IDR) with no From dropdown, and offers only active same-currency To wallets', async () => {
    const user = userEvent.setup()
    function Harness() {
      return (
        <TransferForm
          mode="add"
          wallets={state.all}
          fromWalletId={state.pribadi.id}
          onKindChange={vi.fn()}
          onCancel={vi.fn()}
          onDone={vi.fn()}
        />
      )
    }
    await renderApp(<Harness />, { seed, extraPaths: ['/wallets'] })

    expect(screen.getByText('Pribadi (IDR)')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'From' })).not.toBeInTheDocument()

    const toTrigger = screen.getByRole('combobox', { name: 'To' })
    expect(toTrigger).toHaveTextContent('Katering (IDR)')

    await user.click(toTrigger)
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Katering (IDR)'])
    expect(screen.queryByRole('option', { name: /Pribadi/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Arisan/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Dollar savings/ })).not.toBeInTheDocument()
  })

  it('(b) disables Save and shows noDestination("IDR") when no other active IDR wallet exists', async () => {
    const user = userEvent.setup()
    function Harness() {
      return (
        <TransferForm
          mode="add"
          wallets={[state.pribadi, state.dollarSavings, state.archivedIdr]}
          fromWalletId={state.pribadi.id}
          onKindChange={vi.fn()}
          onCancel={vi.fn()}
          onDone={vi.fn()}
        />
      )
    }
    const { repo } = await renderApp(<Harness />, { seed, extraPaths: ['/wallets'] })

    expect(screen.queryByRole('combobox', { name: 'To' })).not.toBeInTheDocument()
    expect(screen.getByText('No other wallet uses IDR. Create one to transfer.')).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()

    await user.type(amountInput(), '50000')
    await user.type(descriptionInput(), 'Cannot move{Enter}')
    expect((await repo.snapshot()).entries).toHaveLength(0)
  })

  it('saves a linked expense and income pair, shifts wallet balances, and leaves currency total unchanged', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return (
        <TransferForm
          mode="add"
          wallets={state.all}
          fromWalletId={state.pribadi.id}
          onKindChange={vi.fn()}
          onCancel={vi.fn()}
          onDone={onDone}
        />
      )
    }
    const { repo } = await renderApp(<Harness />, { seed, extraPaths: ['/wallets'] })

    await user.type(amountInput(), '200000')
    await user.type(descriptionInput(), 'Modal catering')
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'modal{Enter}')
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(screen.getByRole('status')).toHaveTextContent('Transfer saved')

    const { entries, wallets } = await repo.snapshot()
    expect(entries).toHaveLength(2)
    const expense = entries.find((e) => e.kind === 'expense')!
    const income = entries.find((e) => e.kind === 'income')!
    expect(expense.transferId).toEqual(expect.any(String))
    expect(income.transferId).toBe(expense.transferId)
    expect(expense).toMatchObject({
      walletId: state.pribadi.id,
      amount: 20_000_000,
      description: 'Modal catering',
      tags: ['modal'],
      occurredAt: FIXED_TIME,
    })
    expect(income).toMatchObject({
      walletId: state.katering.id,
      amount: 20_000_000,
      description: 'Modal catering',
      tags: ['modal'],
      occurredAt: FIXED_TIME,
    })

    const balances = walletBalances(entries)
    expect(balances.get(state.pribadi.id)).toBe(-20_000_000)
    expect(balances.get(state.katering.id)).toBe(20_000_000)

    const activeWallets = wallets.filter((w) => !w.archived)
    const totals = totalsByCurrency(activeWallets, balances)
    expect(totals.find((t) => t.currency === 'IDR')?.total).toBe(0)
    expect(deviceSettings.get().lastWalletId).toBe(state.pribadi.id)
  })
})
