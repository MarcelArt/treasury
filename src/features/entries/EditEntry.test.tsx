import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAllEntries } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { EditEntryScreen } from './EditEntryScreen'
import type { AmountMode } from './EntryForm'

const EARLIER = '2026-01-10T03:00:00.000Z'
const ids = { expense: '', personal: '', catering: '', transferHalf: '' }

/** Personal and Catering (IDR), Dollars (USD); one Rp 50.000 expense in Personal. */
async function seed(repo: LedgerRepo) {
  ids.personal = (await repo.createWallet({ name: 'Personal', currency: 'IDR' })).id
  ids.catering = (await repo.createWallet({ name: 'Catering', currency: 'IDR' })).id
  await repo.createWallet({ name: 'Dollars', currency: 'USD' })
  const expense = await repo.addEntry({
    walletId: ids.personal,
    kind: 'expense',
    amount: 5_000_000,
    description: 'Belanja pasar',
    tags: ['pasar'],
    occurredAt: '2026-01-09T01:30:00.000Z',
  })
  ids.expense = expense.id
}

/** The ids are known only after seeding, so the screen reads them when it renders. */
function Screen({ amountMode, id }: { amountMode?: AmountMode; id?: () => string }) {
  return <EditEntryScreen id={id ? id() : ids.expense} amountMode={amountMode} />
}

function AllEntries() {
  const entries = useAllEntries()
  return <ul aria-label="All entries">{entries?.map((e) => <li key={e.id}>{e.description}</li>)}</ul>
}

/** A clock that reads EARLIER while seeding and FIXED_TIME from the first render on. */
function clock() {
  let now = EARLIER
  return { read: () => now, advance: () => (now = FIXED_TIME) }
}

type User = ReturnType<typeof userEvent.setup>

async function press(user: User, ...keys: string[]) {
  const keypad = screen.getByRole('group', { name: 'Tombol angka jumlah' })
  for (const key of keys) await user.click(within(keypad).getByRole('button', { name: key }))
}

const readout = () =>
  screen
    .getByRole('status', { name: 'Jumlah' })
    .textContent?.replace(/ /g, ' ')
    .replace(/^[−+]/, '')

async function renderEdit(options: { amountMode?: AmountMode } = {}) {
  const time = clock()
  const rendered = await renderApp(<Screen amountMode={options.amountMode} />, {
    seed,
    clock: time.read,
    language: 'id',
    path: '/entries/$entryId',
    url: '/entries/e',
    extraPaths: ['/'],
  })
  time.advance()
  await screen.findByRole('heading', { name: 'Ubah entri' })
  return rendered
}

describe('EditEntryScreen', () => {
  it('prefills the entry and saves a new description with a later updatedAt', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEdit()

    expect(readout()).toBe('Rp 50.000')
    expect(screen.getByRole('combobox', { name: 'Dompet' })).toHaveValue(ids.personal)
    expect(screen.getByRole('button', { name: 'Hapus pasar' })).toBeInTheDocument()
    expect(screen.getByLabelText('Waktu')).toHaveValue('2026-01-09T08:30')

    const description = screen.getByRole('textbox', { name: 'Keterangan' })
    await user.clear(description)
    await user.type(description, 'Belanja pasar pagi')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    expect(await screen.findByTestId('route:/')).toBeInTheDocument()
    const [entry] = (await repo.snapshot()).entries
    expect(entry).toMatchObject({
      description: 'Belanja pasar pagi',
      amount: 5_000_000,
      tags: ['pasar'],
      occurredAt: '2026-01-09T01:30:00.000Z',
      createdAt: EARLIER,
      updatedAt: FIXED_TIME,
    })
  })

  it('edits the amount on the keypad', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEdit()

    // "50000" → "50" → "505"
    await press(user, 'Hapus angka terakhir', 'Hapus angka terakhir', 'Hapus angka terakhir', '5')
    expect(readout()).toBe('Rp 505')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    await screen.findByTestId('route:/')
    expect((await repo.snapshot()).entries[0].amount).toBe(50_500)
  })

  it('switches an expense to an income', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEdit()

    await user.click(screen.getByRole('radio', { name: 'Pemasukan' }))
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    await screen.findByTestId('route:/')
    expect((await repo.snapshot()).entries[0]).toMatchObject({ kind: 'income', amount: 5_000_000 })
  })

  it('shows the amount as a text field in field mode', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEdit({ amountMode: 'field' })

    const amount = screen.getByRole('textbox', { name: 'Jumlah' })
    expect(amount).toHaveValue('50000')
    expect(screen.queryByRole('group', { name: 'Tombol angka jumlah' })).not.toBeInTheDocument()

    await user.clear(amount)
    await user.type(amount, '1.250.000,5')
    await user.click(screen.getByRole('button', { name: 'Simpan' }))

    await screen.findByTestId('route:/')
    expect((await repo.snapshot()).entries[0].amount).toBe(125_000_050)
  })

  it('deletes with an Undo toast that brings the entry back', async () => {
    const user = userEvent.setup()
    await renderApp(
      <>
        <Screen />
        <AllEntries />
      </>,
      { seed, language: 'id' },
    )
    const list = await screen.findByRole('list', { name: 'All entries' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1))

    await user.click(screen.getByRole('button', { name: 'Hapus' }))

    const toast = await screen.findByRole('status', { name: '' })
    expect(toast).toHaveTextContent('Entri dihapus')
    await waitFor(() => expect(within(list).queryAllByRole('listitem')).toHaveLength(0))

    await user.click(within(toast).getByRole('button', { name: 'Urungkan' }))
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1))
    expect(within(list).getByText('Belanja pasar')).toBeInTheDocument()
    expect(screen.queryByText('Entri dihapus')).not.toBeInTheDocument()
  })

  it('offers only wallets with the same currency', async () => {
    const user = userEvent.setup()
    const { repo } = await renderEdit()

    const select = screen.getByRole('combobox', { name: 'Dompet' })
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Catering · IDR', 'Personal · IDR'])

    await user.selectOptions(select, ids.catering)
    await user.click(screen.getByRole('button', { name: 'Simpan' }))
    await screen.findByTestId('route:/')
    expect((await repo.snapshot()).entries[0].walletId).toBe(ids.catering)
  })

  it('routes a transfer half to the transfer editor', async () => {
    await renderApp(<Screen id={() => ids.transferHalf} />, {
      language: 'id',
      seed: async (repo) => {
        await seed(repo)
        const { income } = await repo.addTransfer({
          fromWalletId: ids.personal,
          toWalletId: ids.catering,
          amount: 150_000_000,
          description: 'Dana perbaikan atap',
          tags: [],
        })
        ids.transferHalf = income.id
      },
    })

    expect(await screen.findByRole('heading', { name: 'Ubah transfer' })).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Dari' })).toHaveValue(ids.personal)
    expect(screen.getByRole('combobox', { name: 'Ke' })).toHaveValue(ids.catering)
    expect(screen.getByRole('textbox', { name: 'Keterangan' })).toHaveValue('Dana perbaikan atap')
    expect(screen.getByRole('button', { name: 'Simpan' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hapus' })).toBeInTheDocument()
  })

  it('says so when the entry does not exist', async () => {
    await renderApp(<Screen id={() => 'missing'} />, { seed })

    expect(await screen.findByText("This entry doesn't exist or was deleted.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/')
  })
})
