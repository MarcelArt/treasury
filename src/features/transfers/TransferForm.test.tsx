import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { totalsByCurrency, walletBalances } from '#/lib/ledger/balance'
import { deviceSettings } from '#/lib/settings/device-settings'
import { NewEntryScreen } from '#/features/entries/NewEntryScreen'
import type { EntryFormKind } from '#/features/entries/KindSwitch'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'

const ids = { personal: '', catering: '', usdCash: '', archivedIdr: '' }

/** Personal (IDR, last used), Catering (IDR), USD Cash (USD), and an archived IDR wallet. */
async function seed(repo: LedgerRepo) {
  ids.personal = (await repo.createWallet({ name: 'Personal', currency: 'IDR' })).id
  ids.catering = (await repo.createWallet({ name: 'Catering', currency: 'IDR' })).id
  ids.usdCash = (await repo.createWallet({ name: 'USD Cash', currency: 'USD' })).id
  ids.archivedIdr = (await repo.createWallet({ name: 'Arisan', currency: 'IDR' })).id
  await repo.updateWallet(ids.archivedIdr, { archived: true })
  deviceSettings.update({ lastWalletId: ids.personal })
}

function renderTransfer(onKindChange = vi.fn()) {
  return renderApp(<NewEntryScreen kind="transfer" onKindChange={onKindChange} />, {
    seed,
    path: '/entries/new',
    extraPaths: ['/', '/wallets'],
  })
}

type User = ReturnType<typeof userEvent.setup>

async function press(user: User, ...keys: string[]) {
  const keypad = screen.getByRole('group', { name: 'Amount keypad' })
  for (const key of keys) await user.click(within(keypad).getByRole('button', { name: key }))
}

const fromSelect = () => screen.findByRole('combobox', { name: 'From' })
const toSelect = () => screen.getByRole('combobox', { name: 'To' })
const description = () => screen.getByRole('textbox', { name: 'Description' })
const save = () => screen.getByRole('button', { name: 'Save' })

describe('TransferForm (add)', () => {
  it('offers only active wallets with the same currency (excluding From) as To', async () => {
    await renderTransfer()

    const from = await fromSelect()
    expect(from).toHaveValue(ids.personal)
    expect(within(from).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Catering · IDR',
      'Personal · IDR',
      'USD Cash · USD',
    ])

    const to = toSelect()
    expect(to).toHaveValue(ids.catering)
    expect(within(to).getAllByRole('option').map((o) => o.textContent)).toEqual(['Catering · IDR'])
    expect(screen.getByText('Personal → Catering')).toBeInTheDocument()
  })

  it('prevents picking the same wallet as To even after changing From', async () => {
    const user = userEvent.setup()
    await renderTransfer()

    const from = await fromSelect()
    await user.selectOptions(from, ids.catering)

    const to = toSelect()
    expect(to).toHaveValue(ids.personal)
    const optionValues = within(to).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(optionValues).toEqual([ids.personal])
    expect(optionValues).not.toContain(ids.catering)
    expect(screen.getByText('Catering → Personal')).toBeInTheDocument()
  })

  it('explains when no other wallet shares the From currency and disables Save', async () => {
    const user = userEvent.setup()
    const { repo } = await renderTransfer()

    await user.selectOptions(await fromSelect(), ids.usdCash)

    expect(screen.queryByRole('combobox', { name: 'To' })).not.toBeInTheDocument()
    expect(screen.getByText(/No other wallet uses USD/)).toHaveTextContent(
      'No other wallet uses USD. Create one to transfer.',
    )
    expect(save()).toBeDisabled()

    await press(user, '5', '0')
    await user.type(description(), 'Move dollars{Enter}')
    expect((await repo.snapshot()).entries).toHaveLength(0)
  })

  it('saves a linked expense and income pair, shifts wallet balances, and leaves currency total unchanged', async () => {
    const user = userEvent.setup()
    const { repo } = await renderTransfer()

    await fromSelect()
    await press(user, '2', '0', '0', '000')
    await user.type(description(), 'Modal catering')
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'modal{Enter}')
    await user.click(save())

    expect(await screen.findByTestId('route:/')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Transfer saved')

    const { entries, wallets } = await repo.snapshot()
    expect(entries).toHaveLength(2)
    const expense = entries.find((e) => e.kind === 'expense')!
    const income = entries.find((e) => e.kind === 'income')!
    expect(expense.transferId).toEqual(expect.any(String))
    expect(income.transferId).toBe(expense.transferId)
    expect(expense).toMatchObject({
      walletId: ids.personal,
      amount: 20_000_000,
      description: 'Modal catering',
      tags: ['modal'],
      occurredAt: FIXED_TIME,
    })
    expect(income).toMatchObject({
      walletId: ids.catering,
      amount: 20_000_000,
      description: 'Modal catering',
      tags: ['modal'],
      occurredAt: FIXED_TIME,
    })

    const balances = walletBalances(entries)
    expect(balances.get(ids.personal)).toBe(-20_000_000)
    expect(balances.get(ids.catering)).toBe(20_000_000)

    const activeWallets = wallets.filter((w) => !w.archived)
    const totals = totalsByCurrency(activeWallets, balances)
    expect(totals.find((t) => t.currency === 'IDR')?.total).toBe(0)
    expect(deviceSettings.get().lastWalletId).toBe(ids.personal)
  })

  it('carries typed amount, description and tags when switching kinds', async () => {
    const user = userEvent.setup()
    function Harness() {
      const [kind, setKind] = useState<EntryFormKind>('expense')
      return <NewEntryScreen kind={kind} onKindChange={setKind} />
    }
    await renderApp(<Harness />, { seed, path: '/entries/new', extraPaths: ['/'] })

    await screen.findByRole('combobox', { name: 'Wallet' })
    await press(user, '7', '5', '000')
    await user.type(description(), 'Dana darurat')
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'cadangan{Enter}')

    await user.click(screen.getByRole('radio', { name: 'Transfer' }))
    expect(await fromSelect()).toHaveValue(ids.personal)
    expect(screen.getByRole('status', { name: 'Amount' }).textContent?.replace(/\u00a0/g, ' ')).toBe('IDR 75,000')
    expect(description()).toHaveValue('Dana darurat')
    expect(screen.getByRole('button', { name: 'Remove cadangan' })).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Income' }))
    expect(await screen.findByRole('combobox', { name: 'Wallet' })).toHaveValue(ids.personal)
    expect(screen.getByRole('status', { name: 'Amount' }).textContent?.replace(/\u00a0/g, ' ')).toBe('+IDR 75,000')
    expect(description()).toHaveValue('Dana darurat')
    expect(screen.getByRole('button', { name: 'Remove cadangan' })).toBeInTheDocument()
  })
})
