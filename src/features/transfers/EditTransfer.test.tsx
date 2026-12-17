import { useState } from 'react'
import { describe, expect, it, onTestFinished } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAllEntries } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { EditEntryOverlay } from '#/features/entries/EntryOverlay'
import { TABLET_QUERY } from '#/features/shell/use-is-tablet'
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

function mockTablet() {
  const original = window.matchMedia
  window.matchMedia = (query: string): MediaQueryList => ({
    matches: query === TABLET_QUERY,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })
  onTestFinished(() => {
    window.matchMedia = original
  })
}

function Harness({ which = 'income', showList = false }: { which?: 'income' | 'expense'; showList?: boolean }) {
  const [open, setOpen] = useState(true)
  const entries = useAllEntries()
  return (
    <>
      <EditEntryOverlay entryId={which === 'income' ? ids.incomeId : ids.expenseId} open={open} onOpenChange={setOpen} />
      {showList && (
        <ul aria-label="All entries">
          {entries?.map((e) => (
            <li key={e.id}>
              {e.kind}:{e.description}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

describe('EditTransfer (via EditEntryOverlay)', () => {
  it('updates amount, description, and To wallet across both linked halves', async () => {
    mockTablet()
    const user = userEvent.setup()
    const time = clock()
    const { repo } = await renderApp(<Harness which="income" />, { seed, clock: time.read })
    time.advance()

    const dialog = await screen.findByRole('dialog', { name: 'Edit transfer' })
    expect(within(dialog).queryByRole('radio')).not.toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'From' })).toHaveTextContent('Personal (IDR)')
    expect(within(dialog).getByRole('combobox', { name: 'To' })).toHaveTextContent('Catering (IDR)')

    const amount = within(dialog).getByRole('textbox', { name: 'Amount' })
    expect(amount).toHaveValue('200000')
    await user.clear(amount)
    await user.type(amount, '150000')

    const description = within(dialog).getByRole('textbox', { name: 'Description' })
    expect(description).toHaveValue('Modal catering')
    await user.clear(description)
    await user.type(description, 'Modal catering revisi')

    await user.click(within(dialog).getByRole('combobox', { name: 'To' }))
    await user.click(await screen.findByRole('option', { name: 'Savings (IDR)' }))

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit transfer' })).not.toBeInTheDocument())

    const { entries } = await repo.snapshot()
    expect(entries).toHaveLength(2)
    const expense = entries.find((e) => e.kind === 'expense')!
    const income = entries.find((e) => e.kind === 'income')!
    expect(expense.walletId).toBe(ids.personal)
    expect(income.walletId).toBe(ids.savings)
    expect(expense.amount).toBe(15_000_000)
    expect(income.amount).toBe(15_000_000)
    expect(expense.description).toBe('Modal catering revisi')
    expect(income.description).toBe('Modal catering revisi')
    expect(expense.updatedAt).toBe(FIXED_TIME)
    expect(income.updatedAt).toBe(expense.updatedAt)
    expect(expense.createdAt).toBe(EARLIER)
  })

  it('tombstones both halves on Delete and restores both on Undo', async () => {
    mockTablet()
    const user = userEvent.setup()
    const { repo } = await renderApp(<Harness which="income" showList />, { seed })

    const dialog = await screen.findByRole('dialog', { name: 'Edit transfer' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit transfer' })).not.toBeInTheDocument())

    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('Transfer deleted')
    const list = await screen.findByRole('list', { name: 'All entries' })
    await waitFor(() => expect(within(list).queryAllByRole('listitem')).toHaveLength(0))
    expect((await repo.snapshot()).entries.every((e) => e.deleted)).toBe(true)

    await user.click(within(toast).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect((await repo.snapshot()).entries.every((e) => !e.deleted)).toBe(true)
  })
})
