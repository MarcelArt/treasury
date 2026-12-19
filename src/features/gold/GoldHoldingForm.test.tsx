import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toLocalInputValue } from '#/features/entries/occurred-at'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { Wallet } from '#/lib/ledger/types'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { GoldHoldingForm } from './GoldHoldingForm'

const FIXED_MS = Date.parse(FIXED_TIME)

const state: {
  pribadi: Wallet
  tabungan: Wallet
  usdWallet: Wallet
  archivedIdr: Wallet
  all: Wallet[]
} = {
  pribadi: null!,
  tabungan: null!,
  usdWallet: null!,
  archivedIdr: null!,
  all: [],
}

async function seed(repo: LedgerRepo) {
  state.pribadi = await repo.createWallet({ name: 'Pribadi', currency: 'IDR' })
  state.tabungan = await repo.createWallet({ name: 'Tabungan', currency: 'IDR' })
  state.usdWallet = await repo.createWallet({ name: 'USD Savings', currency: 'USD' })
  const oldIdr = await repo.createWallet({ name: 'Old IDR', currency: 'IDR' })
  await repo.updateWallet(oldIdr.id, { archived: true })
  state.archivedIdr = { ...oldIdr, archived: true }
  state.all = [state.pribadi, state.tabungan, state.usdWallet, state.archivedIdr]
}

const weightInput = () => screen.getByRole('textbox', { name: 'Weight (g)' })
const priceInput = () => screen.getByRole('textbox', { name: 'Buy price' })
const noteInput = () => screen.getByRole('textbox', { name: 'Note' })
const saveButton = () => screen.getByRole('button', { name: 'Save' })

describe('GoldHoldingForm', () => {
  it('defaults to Antam, Now, and Standalone, and submits quick-pick 5g holding standalone', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return <GoldHoldingForm idrWallets={state.all} onCancel={vi.fn()} onDone={onDone} />
    }

    const { repo } = await renderApp(<Harness />, { seed, services: { now: () => FIXED_MS } })

    expect(screen.getByRole('radio', { name: 'Antam' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'UBS' })).not.toBeChecked()
    expect(screen.getByText('Now')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Also record as wallet expense' })).toHaveTextContent(
      'Standalone (no wallet)',
    )

    const addSpy = vi.spyOn(repo, 'addGoldHolding')

    await user.click(screen.getByRole('button', { name: '5g' }))
    expect(weightInput()).toHaveValue('5')

    await user.type(priceInput(), '7500000')
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(addSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        brand: 'antam',
        weightGrams: 5,
        buyPrice: 750_000_000,
        walletId: undefined,
      }),
    )

    const snapshot = await repo.snapshot()
    expect(snapshot.goldHoldings).toHaveLength(1)
    expect(snapshot.goldHoldings[0]).toMatchObject({
      brand: 'antam',
      weightGrams: 5,
      buyPrice: 750_000_000,
      purchasedAt: FIXED_TIME,
      linkedEntryId: null,
    })
    expect(snapshot.entries).toHaveLength(0)
    expect(screen.getByRole('status')).toHaveTextContent('Gold holding saved')
  })

  it('rejects future purchasedAt with inline error and allows backdating to a past timestamp', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return <GoldHoldingForm idrWallets={state.all} onCancel={vi.fn()} onDone={onDone} />
    }

    const { repo } = await renderApp(<Harness />, { seed, services: { now: () => FIXED_MS } })

    await user.click(screen.getByRole('radio', { name: 'UBS' }))
    await user.type(weightInput(), '1,5')
    await user.type(priceInput(), '2500000')
    await user.type(noteInput(), 'Toko Emas')

    await user.click(screen.getByRole('button', { name: 'Change time' }))
    const when = screen.getByLabelText('Purchased')
    expect(when).toHaveAttribute('max', toLocalInputValue(FIXED_TIME))

    // Future timestamp (1 day ahead of FIXED_TIME)
    const futureIso = new Date(FIXED_MS + 24 * 60 * 60 * 1000).toISOString()
    fireEvent.change(when, { target: { value: toLocalInputValue(futureIso) } })
    await user.click(saveButton())

    expect(await screen.findByText("Purchased time can't be in the future")).toBeInTheDocument()
    expect(when).toHaveAttribute('aria-invalid', 'true')
    expect(onDone).not.toHaveBeenCalled()
    expect((await repo.snapshot()).goldHoldings).toHaveLength(0)

    // Backdate to a past timestamp
    const pastIso = '2026-01-10T08:15:00.000Z'
    fireEvent.change(when, { target: { value: toLocalInputValue(pastIso) } })
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    const [holding] = (await repo.snapshot()).goldHoldings
    expect(holding).toMatchObject({
      brand: 'ubs',
      weightGrams: 1.5,
      buyPrice: 250_000_000,
      purchasedAt: pastIso,
      note: 'Toko Emas',
      linkedEntryId: null,
    })
  })

  it('filters wallet picker to active IDR wallets only and creates a linked IDR expense when selected', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return <GoldHoldingForm idrWallets={state.all} onCancel={vi.fn()} onDone={onDone} />
    }

    const { repo } = await renderApp(<Harness />, { seed, services: { now: () => FIXED_MS } })

    const walletTrigger = screen.getByRole('combobox', { name: 'Also record as wallet expense' })
    await user.click(walletTrigger)

    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Standalone (no wallet)', 'Pribadi', 'Tabungan'])
    expect(screen.queryByRole('option', { name: /USD Savings/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('option', { name: /Old IDR/ })).not.toBeInTheDocument()

    await user.click(screen.getByRole('option', { name: 'Pribadi' }))

    await user.click(screen.getByRole('button', { name: '5g' }))
    await user.type(priceInput(), '7500000')
    await user.type(noteInput(), 'Butik Antam')
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    const snapshot = await repo.snapshot()
    expect(snapshot.goldHoldings).toHaveLength(1)
    expect(snapshot.entries).toHaveLength(1)

    const [holding] = snapshot.goldHoldings
    const [entry] = snapshot.entries
    expect(holding.linkedEntryId).toBe(entry.id)
    expect(entry).toMatchObject({
      walletId: state.pribadi.id,
      kind: 'expense',
      amount: 750_000_000,
      description: 'Gold purchase: Antam 5g — Butik Antam',
      tags: ['gold'],
      occurredAt: FIXED_TIME,
    })
  })

  it('shows muted hint when no active IDR wallets exist while keeping standalone save enabled', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return <GoldHoldingForm idrWallets={[state.usdWallet, state.archivedIdr]} onCancel={vi.fn()} onDone={onDone} />
    }

    const { repo } = await renderApp(<Harness />, { seed, services: { now: () => FIXED_MS } })

    expect(screen.queryByRole('combobox', { name: 'Also record as wallet expense' })).not.toBeInTheDocument()
    expect(
      screen.getByText('No active IDR wallets available. Holdings can still be saved standalone.'),
    ).toBeInTheDocument()
    expect(saveButton()).toBeEnabled()

    await user.click(screen.getByRole('button', { name: '1g' }))
    await user.type(priceInput(), '1700000')
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect((await repo.snapshot()).goldHoldings).toHaveLength(1)
  })

  it('validates weight required, max 4 decimals, and buy price required', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return <GoldHoldingForm idrWallets={state.all} onCancel={vi.fn()} onDone={onDone} />
    }

    const { repo } = await renderApp(<Harness />, { seed, services: { now: () => FIXED_MS } })

    // Empty submit
    await user.click(saveButton())
    expect(screen.getByText('Enter a weight greater than 0')).toBeInTheDocument()
    expect(screen.getByText('Enter a buy price greater than 0')).toBeInTheDocument()
    expect(weightInput()).toHaveFocus()

    // > 4 decimals
    await user.type(weightInput(), '1.12345')
    await user.click(saveButton())
    expect(screen.getByText('Use at most 4 decimal places')).toBeInTheDocument()
    expect(onDone).not.toHaveBeenCalled()
    expect((await repo.snapshot()).goldHoldings).toHaveLength(0)
  })
})
