import { useState } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAllEntries } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { Entry, Wallet } from '#/lib/ledger/types'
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
