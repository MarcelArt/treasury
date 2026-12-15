import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { deviceSettings } from '#/lib/settings/device-settings'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { NewEntryScreen } from './NewEntryScreen'

const ids = { catering: '', personal: '', arisan: '' }

/**
 * Two IDR wallets, Catering (first by name) and Personal (created second and
 * used last), plus an archived Arisan.
 */
async function seed(repo: LedgerRepo) {
  ids.catering = (await repo.createWallet({ name: 'Catering', currency: 'IDR' })).id
  ids.personal = (await repo.createWallet({ name: 'Personal', currency: 'IDR' })).id
  ids.arisan = (await repo.createWallet({ name: 'Arisan', currency: 'IDR' })).id
  await repo.updateWallet(ids.arisan, { archived: true })
  deviceSettings.update({ lastWalletId: ids.personal })
}

function renderNewEntry(options: { seed?: (repo: LedgerRepo) => Promise<void> } = { seed }) {
  return renderApp(<NewEntryScreen kind="expense" onKindChange={vi.fn()} />, {
    path: '/entries/new',
    extraPaths: ['/', '/wallets'],
    ...options,
  })
}

type User = ReturnType<typeof userEvent.setup>

async function press(user: User, ...keys: string[]) {
  const keypad = screen.getByRole('group', { name: 'Amount keypad' })
  for (const key of keys) await user.click(within(keypad).getByRole('button', { name: key }))
}

const description = () => screen.getByRole('textbox', { name: 'Description' })
const save = () => screen.getByRole('button', { name: 'Save' })

describe('EntryForm (add)', () => {
  it('preselects the last wallet used', async () => {
    await renderNewEntry()
    expect(await screen.findByRole('combobox', { name: 'Wallet' })).toHaveValue(ids.personal)
    expect(screen.getByRole('heading', { name: 'Add entry' })).toBeInTheDocument()
  })

  it('saves an expense from the keypad, description and a tag, then goes back', async () => {
    const user = userEvent.setup()
    const { repo } = await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })

    await press(user, '5', '0', '000')
    await user.type(description(), 'Belanja pasar')
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'pasar{Enter}')
    await user.click(save())

    expect(await screen.findByTestId('route:/')).toBeInTheDocument()
    const { entries } = await repo.snapshot()
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      kind: 'expense',
      amount: 5_000_000,
      description: 'Belanja pasar',
      tags: ['pasar'],
      occurredAt: FIXED_TIME,
      walletId: ids.personal,
    })
    expect(deviceSettings.get().lastWalletId).toBe(ids.personal)
    expect(screen.getByRole('status')).toHaveTextContent('Entry saved')
  })

  it('saves into the chosen wallet at a changed time, and remembers the wallet', async () => {
    const user = userEvent.setup()
    const { repo } = await renderNewEntry()

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Wallet' }), ids.catering)
    await user.click(screen.getByRole('button', { name: 'Change time' }))
    const when = screen.getByLabelText('When')
    expect(when).toHaveFocus()
    fireEvent.change(when, { target: { value: '2026-12-01T08:30' } })
    await press(user, '1', '2', 'Decimal separator', '5')
    await user.type(description(), 'Kopi')
    await user.click(save())

    await screen.findByTestId('route:/')
    const [entry] = (await repo.snapshot()).entries
    expect(entry).toMatchObject({ walletId: ids.catering, amount: 1250, occurredAt: '2026-12-01T01:30:00.000Z' })
    expect(deviceSettings.get().lastWalletId).toBe(ids.catering)
  })

  it('records an income when the kind is income', async () => {
    const user = userEvent.setup()
    const { repo } = await renderApp(<NewEntryScreen kind="income" walletId="" onKindChange={vi.fn()} />, { seed })

    await screen.findByRole('combobox', { name: 'Wallet' })
    expect(screen.getByRole('radio', { name: 'Income' })).toBeChecked()
    expect(screen.getByRole('status', { name: 'Amount' })).toHaveTextContent(/^\+/)
    await press(user, '7')
    await user.type(description(), 'Refund{Enter}')

    await waitFor(async () => expect((await repo.snapshot()).entries).toHaveLength(1))
    expect((await repo.snapshot()).entries[0]).toMatchObject({ kind: 'income', amount: 700 })
  })

  it('asks the route to change the kind', async () => {
    const user = userEvent.setup()
    const onKindChange = vi.fn()
    await renderApp(<NewEntryScreen kind="expense" onKindChange={onKindChange} />, { seed })

    await user.click(await screen.findByRole('radio', { name: 'Income' }))
    expect(onKindChange).toHaveBeenCalledWith('income')
  })

  it('preselects the wallet the route names, when it is active', async () => {
    await renderApp(<NewEntryScreen kind="expense" walletId={'missing'} onKindChange={vi.fn()} />, { seed })
    expect(await screen.findByRole('combobox', { name: 'Wallet' })).toHaveValue(ids.personal)
  })

  it('refuses an empty description and saves nothing', async () => {
    const user = userEvent.setup()
    const { repo } = await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })

    await press(user, '1')
    await user.type(description(), '   ')
    await user.click(save())

    expect(screen.getByText('Add a description')).toBeInTheDocument()
    expect(description()).toHaveAttribute('aria-invalid', 'true')
    expect(description()).toHaveAccessibleDescription('Add a description')
    expect(description()).toHaveFocus()
    expect((await repo.snapshot()).entries).toHaveLength(0)
    expect(screen.queryByTestId('route:/')).not.toBeInTheDocument()
  })

  it('does not offer an archived wallet', async () => {
    await renderNewEntry()
    const options = within(await screen.findByRole('combobox', { name: 'Wallet' })).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Catering · IDR', 'Personal · IDR'])
  })

  it('sends the person to create a wallet when there is none', async () => {
    const user = userEvent.setup()
    await renderNewEntry({})

    const link = await screen.findByRole('link', { name: 'Create a wallet first' })
    expect(link).toHaveAttribute('href', '/wallets')
    await user.click(link)
    expect(await screen.findByTestId('route:/wallets')).toBeInTheDocument()
  })

  it('shows the amount error in the readout until the next key', async () => {
    const user = userEvent.setup()
    const { repo } = await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })

    await user.type(description(), 'Parkir')
    await user.click(save())

    expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount greater than 0')
    expect((await repo.snapshot()).entries).toHaveLength(0)

    await press(user, '1')
    expect(screen.queryByText('Enter an amount greater than 0')).not.toBeInTheDocument()
  })

  it('treats "0," as no amount', async () => {
    const user = userEvent.setup()
    const { repo } = await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })

    await press(user, 'Decimal separator', '0')
    await user.type(description(), 'Nothing')
    await user.click(save())

    expect(screen.getByRole('alert')).toHaveTextContent('Enter an amount greater than 0')
    expect((await repo.snapshot()).entries).toHaveLength(0)
  })

  it('focuses no text field when it opens, so the phone keyboard stays closed', async () => {
    await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })
    expect(document.activeElement).toBe(document.body)
  })

  it('closes with × without saving', async () => {
    const user = userEvent.setup()
    const { repo } = await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })

    await press(user, '5')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(await screen.findByTestId('route:/')).toBeInTheDocument()
    expect((await repo.snapshot()).entries).toHaveLength(0)
  })

  it('shows the counter past 180 characters', async () => {
    const user = userEvent.setup()
    await renderNewEntry()
    await screen.findByRole('combobox', { name: 'Wallet' })

    await user.click(description())
    await user.paste('x'.repeat(180))
    expect(screen.queryByText('180/200')).not.toBeInTheDocument()
    await user.type(description(), 'y')
    expect(screen.getByText('181/200')).toBeInTheDocument()
    await user.paste('z'.repeat(40))
    expect(description()).toHaveValue(`${'x'.repeat(180)}y${'z'.repeat(19)}`)
  })
})
