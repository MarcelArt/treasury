import { useState } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAllEntries } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { Entry, Wallet } from '#/lib/ledger/types'
import { deviceSettings } from '#/lib/settings/device-settings'
import { TABLET_QUERY } from '#/features/shell/use-is-tablet'
import { renderApp } from '#/test/render-app'
import { AddEntryOverlay, EditEntryOverlay } from './EntryOverlay'
import type { EntryFormKind } from './KindSwitch'

const state: {
  personal: Wallet
  catering: Wallet
  archived: Wallet
  archivedEntry: Entry
  activeEntry: Entry
  all: Wallet[]
} = {
  personal: null!,
  catering: null!,
  archived: null!,
  archivedEntry: null!,
  activeEntry: null!,
  all: [],
}

async function seed(repo: LedgerRepo) {
  state.personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  state.catering = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
  const oldJar = await repo.createWallet({ name: 'Old Jar', currency: 'IDR' })
  state.archivedEntry = await repo.addEntry({
    walletId: oldJar.id,
    kind: 'expense',
    amount: 2_500_000,
    description: 'Old snack',
    tags: ['snack'],
  })
  await repo.updateWallet(oldJar.id, { archived: true })
  state.archived = { ...oldJar, archived: true }
  state.activeEntry = await repo.addEntry({
    walletId: state.personal.id,
    kind: 'expense',
    amount: 5_000_000,
    description: 'Belanja pasar',
    tags: ['pasar'],
  })
  state.all = [state.personal, state.catering, state.archived]
}

function mockViewport(isTablet: boolean) {
  const original = window.matchMedia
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
  onTestFinished(() => {
    window.matchMedia = original
  })
}

describe('AddEntryOverlay & EditEntryOverlay', () => {
  it('(a) renders a bottom Drawer with DrawerTitle below 768px and a Dialog with DialogTitle at >= 768px', async () => {
    function AddHarness() {
      return (
        <AddEntryOverlay
          wallet={state.personal}
          wallets={state.all}
          kind="expense"
          open
          onKindChange={vi.fn()}
          onOpenChange={vi.fn()}
        />
      )
    }

    // Phone (< 768px) -> Drawer
    mockViewport(false)
    const { unmount } = await renderApp(<AddHarness />, { seed })

    const drawerTitle = await screen.findByText('Add entry to Personal')
    expect(drawerTitle).toHaveAttribute('data-slot', 'drawer-title')
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="dialog-content"]')).not.toBeInTheDocument()
    unmount()

    // Tablet/Desktop (>= 768px) -> Dialog
    mockViewport(true)
    await renderApp(<AddHarness />, { seed })

    const dialogTitle = await screen.findByText('Add entry to Personal')
    expect(dialogTitle).toHaveAttribute('data-slot', 'dialog-title')
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="drawer-content"]')).not.toBeInTheDocument()
  })

  it('(b) preserves typed amount, description, and tags when switching Expense -> Income -> Transfer', async () => {
    mockViewport(true)
    const user = userEvent.setup()

    function Harness() {
      const [kind, setKind] = useState<EntryFormKind>('expense')
      return (
        <AddEntryOverlay
          wallet={state.personal}
          wallets={state.all}
          kind={kind}
          open
          onKindChange={setKind}
          onOpenChange={vi.fn()}
        />
      )
    }

    await renderApp(<Harness />, { seed })

    const dialog = await screen.findByRole('dialog', { name: 'Add entry to Personal' })
    await user.type(within(dialog).getByRole('textbox', { name: 'Amount' }), '75000')
    await user.type(within(dialog).getByRole('textbox', { name: 'Description' }), 'Dana darurat')
    await user.type(within(dialog).getByRole('combobox', { name: 'Tags' }), 'cadangan{Enter}')

    // Switch to Income
    await user.click(within(dialog).getByRole('radio', { name: 'Income' }))
    expect(within(dialog).getByRole('textbox', { name: 'Amount' })).toHaveValue('75000')
    expect(within(dialog).getByRole('textbox', { name: 'Description' })).toHaveValue('Dana darurat')
    expect(within(dialog).getByRole('button', { name: 'Remove cadangan' })).toBeInTheDocument()

    // Switch to Transfer
    await user.click(within(dialog).getByRole('radio', { name: 'Transfer' }))
    expect(within(dialog).getByText('Personal (IDR)')).toBeInTheDocument()
    expect(within(dialog).queryByRole('combobox', { name: 'From' })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('combobox', { name: 'To' })).toHaveTextContent('Catering (IDR)')
    expect(within(dialog).getByRole('textbox', { name: 'Amount' })).toHaveValue('75000')
    expect(within(dialog).getByRole('textbox', { name: 'Description' })).toHaveValue('Dana darurat')
    expect(within(dialog).getByRole('button', { name: 'Remove cadangan' })).toBeInTheDocument()
  })

  it('(c) renders nothing when AddEntryOverlay gets an archived wallet, while EditEntryOverlay edits entries in it', async () => {
    mockViewport(true)
    const user = userEvent.setup()

    function ArchivedAddHarness() {
      return (
        <AddEntryOverlay
          wallet={state.archived}
          wallets={state.all}
          kind="expense"
          open
          onKindChange={vi.fn()}
          onOpenChange={vi.fn()}
        />
      )
    }
    const { unmount } = await renderApp(<ArchivedAddHarness />, { seed })

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText(/Add entry to Old Jar/)).not.toBeInTheDocument()
    unmount()

    function EditHarness() {
      const [open, setOpen] = useState(true)
      return <EditEntryOverlay entryId={state.archivedEntry.id} open={open} onOpenChange={setOpen} />
    }

    const { repo } = await renderApp(<EditHarness />, { seed })

    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' })
    expect(within(dialog).getByText('Old Jar (IDR)')).toBeInTheDocument()
    const desc = within(dialog).getByRole('textbox', { name: 'Description' })
    expect(desc).toHaveValue('Old snack')

    await user.clear(desc)
    await user.type(desc, 'Old snack updated')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit entry' })).not.toBeInTheDocument())
    const saved = (await repo.snapshot()).entries.find((e) => e.id === state.archivedEntry.id)
    expect(saved?.description).toBe('Old snack updated')
  })

  it('deletes a plain entry via EditEntryOverlay with an Undo toast that restores it', async () => {
    mockViewport(true)
    const user = userEvent.setup()

    function Harness() {
      const [open, setOpen] = useState(true)
      const entries = useAllEntries()
      return (
        <>
          <EditEntryOverlay entryId={state.activeEntry.id} open={open} onOpenChange={setOpen} />
          <ul aria-label="All entries">
            {entries?.map((e) => (
              <li key={e.id}>{e.description}</li>
            ))}
          </ul>
        </>
      )
    }

    await renderApp(<Harness />, { seed })

    const dialog = await screen.findByRole('dialog', { name: 'Edit entry' })
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit entry' })).not.toBeInTheDocument())

    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('Entry deleted')
    const list = await screen.findByRole('list', { name: 'All entries' })
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(1))

    await user.click(within(toast).getByRole('button', { name: 'Undo' }))
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(2))
    expect(within(list).getByText('Belanja pasar')).toBeInTheDocument()
  })
})

describe('AddEntryOverlay balance adjustment', () => {
  const NOW = '2026-02-01T08:00:00.000Z'

  function AdjustHarness({ onOpenChange = vi.fn() }: { onOpenChange?: (open: boolean) => void }) {
    const [kind, setKind] = useState<EntryFormKind>('expense')
    return (
      <AddEntryOverlay
        wallet={state.personal}
        wallets={state.all}
        kind={kind}
        open
        onKindChange={setKind}
        onOpenChange={onOpenChange}
      />
    )
  }

  async function openAdjust() {
    mockViewport(true)
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const rendered = await renderApp(<AdjustHarness onOpenChange={onOpenChange} />, {
      seed,
      services: { now: () => Date.parse(NOW) },
    })
    const dialog = await screen.findByRole('dialog', { name: 'Add entry to Personal' })
    await user.click(within(dialog).getByRole('radio', { name: 'Adjust' }))
    const readout = () => within(dialog).getByText('Recorded balance').closest('dl')!
    await waitFor(() => expect(readout()).toHaveTextContent(/Recorded balance\s*−IDR\s50,000/))
    return { ...rendered, user, dialog, readout, onOpenChange }
  }

  it('records a higher actual balance as an income (debit) for the difference', async () => {
    const { user, dialog, readout, repo, onOpenChange } = await openAdjust()

    await user.type(within(dialog).getByRole('textbox', { name: 'Actual balance' }), '20000')
    expect(readout()).toHaveTextContent(/Difference\s*\+IDR\s70,000/)
    expect(readout()).toHaveTextContent('Recorded as income (debit)')

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    const added = (await repo.snapshot()).entries.filter((e) => e.walletId === state.personal.id && e.kind === 'income')
    expect(added).toEqual([
      expect.objectContaining({
        kind: 'income',
        amount: 7_000_000,
        description: 'Balance adjustment',
        tags: [],
        occurredAt: NOW,
        transferId: null,
      }),
    ])
    expect(screen.getByRole('status')).toHaveTextContent('Balance adjusted')
  })

  it('records a lower actual balance as an expense (credit), keeping a typed description', async () => {
    const { user, dialog, readout, repo, onOpenChange } = await openAdjust()

    await user.type(within(dialog).getByRole('textbox', { name: 'Actual balance' }), '-60000')
    expect(readout()).toHaveTextContent(/Difference\s*−IDR\s10,000/)
    expect(readout()).toHaveTextContent('Recorded as expense (credit)')
    await user.type(within(dialog).getByRole('textbox', { name: 'Description' }), 'Cash count')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    const latest = (await repo.snapshot()).entries.find((e) => e.description === 'Cash count')
    expect(latest).toMatchObject({ walletId: state.personal.id, kind: 'expense', amount: 1_000_000 })
  })

  it('masks the readout in privacy mode until the eye button reveals it in this form only', async () => {
    deviceSettings.update({ privacyMode: true })
    mockViewport(true)
    const user = userEvent.setup()
    await renderApp(<AdjustHarness />, { seed, services: { now: () => Date.parse(NOW) } })
    const dialog = await screen.findByRole('dialog', { name: 'Add entry to Personal' })
    await user.click(within(dialog).getByRole('radio', { name: 'Adjust' }))
    const readout = within(dialog).getByText('Recorded balance').closest('dl')!

    await user.type(within(dialog).getByRole('textbox', { name: 'Actual balance' }), '20000')
    await waitFor(() => expect(within(readout).getAllByLabelText('Amount hidden')).toHaveLength(2))
    expect(readout).not.toHaveTextContent('50,000')

    const show = within(readout).getByRole('button', { name: 'Show amounts' })
    expect(show).toHaveAttribute('aria-pressed', 'false')
    await user.click(show)
    expect(readout).toHaveTextContent(/Recorded balance\s*−IDR\s50,000/)
    expect(readout).toHaveTextContent(/Difference\s*\+IDR\s70,000/)
    expect(within(readout).getByRole('button', { name: 'Hide amounts' })).toHaveAttribute('aria-pressed', 'true')
    expect(deviceSettings.get().privacyMode).toBe(true)

    await user.click(within(readout).getByRole('button', { name: 'Hide amounts' }))
    expect(within(readout).getAllByLabelText('Amount hidden')).toHaveLength(2)
  })

  it('shows no eye button outside privacy mode', async () => {
    const { readout } = await openAdjust()
    expect(within(readout()).queryByRole('button', { name: /amounts/ })).not.toBeInTheDocument()
  })

  it('disables Save when the balance already matches and asks for a balance when empty', async () => {
    const { user, dialog, readout } = await openAdjust()
    const save = within(dialog).getByRole('button', { name: 'Save' })

    await user.click(save)
    expect(within(dialog).getByText('Enter the balance the wallet actually holds')).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Actual balance' })).toHaveFocus()

    await user.type(within(dialog).getByRole('textbox', { name: 'Actual balance' }), '-50000')
    expect(readout()).toHaveTextContent('Already matches. Nothing to record.')
    expect(save).toBeDisabled()
  })
})
