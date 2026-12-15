import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAllEntries } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { EditEntryScreen } from '#/features/entries/EditEntryScreen'
import type { AmountMode } from '#/features/entries/EntryForm'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'

const EARLIER = '2026-01-10T03:00:00.000Z'
const ids = { personal: '', catering: '', savings: '', expenseId: '', incomeId: '', transferId: '' }

async function seed(repo: LedgerRepo) {
  ids.personal = (await repo.createWallet({ name: 'Personal', currency: 'IDR' })).id
  ids.catering = (await repo.createWallet({ name: 'Catering', currency: 'IDR' })).id
  ids.savings = (await repo.createWallet({ name: 'Savings', currency: 'IDR' })).id
  await repo.createWallet({ name: 'USD Cash', currency: 'USD' })

  const pair = await repo.addTransfer({
    fromWalletId: ids.personal,
    toWalletId: ids.catering,
    amount: 20_000_000,
    description: 'Modal catering',
    tags: ['modal'],
    occurredAt: '2026-01-09T01:30:00.000Z',
  })
  ids.expenseId = pair.expense.id
  ids.incomeId = pair.income.id
  ids.transferId = pair.transferId
}

function clock() {
  let now = EARLIER
  return { read: () => now, advance: () => (now = FIXED_TIME) }
}

function Screen({ which = 'income', amountMode }: { which?: 'income' | 'expense'; amountMode?: AmountMode }) {
  return <EditEntryScreen id={which === 'income' ? ids.incomeId : ids.expenseId} amountMode={amountMode} />
}

function AllEntries() {
  const entries = useAllEntries()
  return (
    <ul aria-label="All entries">
      {entries?.map((e) => (
        <li key={e.id}>
          {e.kind}:{e.description}
        </li>
      ))}
    </ul>
  )
}

type User = ReturnType<typeof userEvent.setup>

async function press(user: User, ...keys: string[]) {
  const keypad = screen.getByRole('group', { name: 'Amount keypad' })
  for (const key of keys) await user.click(within(keypad).getByRole('button', { name: key }))
}

const readoutText = () => screen.getByRole('status', { name: 'Amount' }).textContent?.replace(/\u00a0/g, ' ')

async function renderEditTransfer(options: { which?: 'income' | 'expense'; amountMode?: AmountMode } = {}) {
  const time = clock()
  const rendered = await renderApp(<Screen which={options.which} amountMode={options.amountMode} />, {
    seed,
    clock: time.read,
    path: '/entries/$entryId',
    url: '/entries/t',
    extraPaths: ['/'],
  })
  time.advance()
  await screen.findByRole('heading', { name: 'Edit transfer' })
  return rendered
}

describe('EditTransfer (via EditEntryScreen)', () => {
  it('prefills From and To from the income half, hides the kind switch, and updates both halves together', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEditTransfer({ which: 'income' })

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'From' })).toHaveValue(ids.personal)
    expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue(ids.catering)
    expect(readoutText()).toBe('IDR 200,000')
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveValue('Modal catering')

    // "200000" (6 digits) → empty → "150000"
    for (let i = 0; i < 6; i++) await press(user, 'Backspace')
    expect(readoutText()).toBe('IDR 0')

    await press(user, '1', '5', '0', '000')
    expect(readoutText()).toBe('IDR 150,000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByTestId('route:/')).toBeInTheDocument()
    const { entries } = await repo.snapshot()
    expect(entries).toHaveLength(2)
    const expense = entries.find((e) => e.kind === 'expense')!
    const income = entries.find((e) => e.kind === 'income')!
    expect(expense.amount).toBe(15_000_000)
    expect(income.amount).toBe(15_000_000)
    expect(expense.updatedAt).toBe(FIXED_TIME)
    expect(income.updatedAt).toBe(expense.updatedAt)
    expect(expense.createdAt).toBe(EARLIER)
  })

  it('supports editing in field mode as well', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEditTransfer({ which: 'expense', amountMode: 'field' })

    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument()
    const amount = screen.getByRole('textbox', { name: 'Amount' })
    expect(amount).toHaveValue('200000')
    await user.selectOptions(screen.getByRole('combobox', { name: 'To' }), ids.savings)
    await user.clear(amount)
    await user.type(amount, '95000')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByTestId('route:/')
    const { entries } = await repo.snapshot()
    expect(entries.find((e) => e.kind === 'income')?.walletId).toBe(ids.savings)
    expect(entries.every((e) => e.amount === 9_500_000)).toBe(true)
  })

  it('tombstones both halves on Delete and restores both on Undo', async () => {
    const user = userEvent.setup()
    const { repo } = await renderApp(
      <>
        <Screen which="income" />
        <AllEntries />
      </>,
      { seed },
    )

    const list = await screen.findByRole('list', { name: 'All entries' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))

    await user.click(await screen.findByRole('button', { name: 'Delete' }))

    const toast = await screen.findByRole('status', { name: '' })
    expect(toast).toHaveTextContent('Transfer deleted')
    await waitFor(() => expect(within(list).queryAllByRole('listitem')).toHaveLength(0))
    expect((await repo.snapshot()).entries.every((e) => e.deleted)).toBe(true)

    await user.click(within(toast).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect((await repo.snapshot()).entries.every((e) => !e.deleted)).toBe(true)
  })
})
