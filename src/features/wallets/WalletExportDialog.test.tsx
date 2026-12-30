import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { CellObject, Row } from 'write-excel-file/browser'
import { renderApp } from '#/test/render-app'
import type { RenderAppOptions } from '#/test/render-app'
import { saveFile } from '#/lib/backup/download'
import { createXlsx } from '#/lib/export/wallet-xlsx'
import { useWallets } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { WalletDetail } from './WalletDetail'

vi.mock('#/lib/backup/download', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#/lib/backup/download')>()),
  saveFile: vi.fn(async () => {}),
}))
vi.mock('#/lib/export/wallet-xlsx', async (importOriginal) => ({
  ...(await importOriginal<typeof import('#/lib/export/wallet-xlsx')>()),
  createXlsx: vi.fn(async () => new Blob(['xlsx'])),
}))

/** 2026-12-12, 10:00 in Jakarta, where the tests run. */
const NOW = Date.parse('2026-12-12T03:00:00.000Z')

async function seedCatering(repo: LedgerRepo) {
  const { id: walletId } = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  const add = (kind: 'income' | 'expense', amount: number, description: string, occurredAt: string) =>
    repo.addEntry({ walletId, kind, amount, description, tags: [], occurredAt })
  await add('income', 100_000_000, 'Modal', '2026-11-03T02:00:00.000Z')
  await add('expense', 25_000_000, 'Belanja', '2026-12-09T09:00:00.000Z')
  await add('income', 50_000_000, 'Pesanan', '2026-12-05T04:30:00.000Z')
}

function FirstWallet() {
  const wallet = useWallets()?.[0]
  // The type filter on screen must not reach the file.
  return wallet ? <WalletDetail walletId={wallet.id} search={{ type: 'income' }} onSearchChange={() => {}} /> : null
}

async function openExport(name: string, opts: Pick<RenderAppOptions, 'language'> = {}) {
  await renderApp(<FirstWallet />, { seed: seedCatering, services: { now: () => NOW }, ...opts })
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name }))
  return { user, dialog: await screen.findByRole('dialog', { name }) }
}

const exportedRows = () =>
  vi.mocked(createXlsx).mock.calls[0][0].map((row: Row) => row.map((cell) => (cell as CellObject | null)?.value ?? null))

describe('WalletExportDialog', () => {
  it('exports this month by default, oldest first, whatever the ledger filters, and closes', async () => {
    const { user, dialog } = await openExport('Export to Excel')
    expect(within(dialog).getByLabelText('From')).toHaveValue('2026-12-01')
    expect(within(dialog).getByLabelText('To')).toHaveValue('2026-12-31')
    const thisMonth = within(dialog).getByRole('radio', { name: 'This month' })
    expect(thisMonth).toBeChecked()
    // An export always needs a range, so pressing it again keeps it.
    await user.click(thisMonth)
    expect(thisMonth).toBeChecked()
    expect(within(dialog).getByRole('status')).toHaveTextContent('2 entries')

    await user.click(within(dialog).getByRole('button', { name: 'Export' }))

    await waitFor(() => expect(saveFile).toHaveBeenCalledTimes(1))
    expect(vi.mocked(saveFile).mock.calls[0][0]).toBe('treasury-Catering-2026-12-01_2026-12-31.xlsx')
    const rows = exportedRows()
    expect(rows[0]).toEqual(['Date', 'Description', 'Debit', 'Credit', 'Balance'])
    expect(rows.slice(1).map((row) => row.slice(1))).toEqual([
      ['Brought-forward balance', null, null, 1_000_000],
      ['Pesanan', 500_000, null, 1_500_000],
      ['Belanja', null, 250_000, 1_250_000],
    ])
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('exports a chosen range with Indonesian headers when the language is Indonesian', async () => {
    const { user, dialog } = await openExport('Ekspor ke Excel', { language: 'id' })
    fireEvent.change(within(dialog).getByLabelText('Dari'), { target: { value: '2026-11-01' } })
    fireEvent.change(within(dialog).getByLabelText('Sampai'), { target: { value: '2026-12-05' } })

    await user.click(within(dialog).getByRole('button', { name: 'Ekspor' }))

    await waitFor(() => expect(saveFile).toHaveBeenCalledTimes(1))
    expect(vi.mocked(saveFile).mock.calls[0][0]).toBe('treasury-Catering-2026-11-01_2026-12-05.xlsx')
    expect(exportedRows().map((row) => row[1])).toEqual(['Keterangan', 'Modal', 'Pesanan'])
    expect(exportedRows()[0]).toEqual(['Tanggal', 'Keterangan', 'Debit', 'Kredit', 'Saldo'])
  })

  it('refuses a backwards range and a range without entries', async () => {
    const { dialog } = await openExport('Export to Excel')
    const submit = within(dialog).getByRole('button', { name: 'Export' })

    fireEvent.change(within(dialog).getByLabelText('To'), { target: { value: '2026-11-30' } })
    expect(within(dialog).getByRole('status')).toHaveTextContent('Choose a start date on or before the end date.')
    expect(submit).toBeDisabled()

    fireEvent.change(within(dialog).getByLabelText('From'), { target: { value: '2026-11-30' } })
    expect(within(dialog).getByRole('status')).toHaveTextContent('No entries in this date range.')
    expect(submit).toBeDisabled()
  })

  it('says so and stays open when the export fails', async () => {
    vi.mocked(createXlsx).mockRejectedValueOnce(new Error('no memory'))
    const { user, dialog } = await openExport('Export to Excel')

    await user.click(within(dialog).getByRole('button', { name: 'Export' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Couldn't export the wallet. Try again.")
    expect(within(dialog).getByRole('button', { name: 'Export' })).toBeEnabled()
    expect(saveFile).not.toHaveBeenCalled()
  })
})
