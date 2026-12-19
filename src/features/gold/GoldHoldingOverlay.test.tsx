import { useState } from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { TABLET_QUERY } from '#/features/shell/use-is-tablet'
import { useAllEntries, useGoldHoldings } from '#/lib/db/hooks'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { GoldHolding } from '#/lib/gold/types'
import type { Wallet } from '#/lib/ledger/types'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { AddGoldHoldingOverlay, EditGoldHoldingOverlay } from './GoldHoldingOverlay'

const FIXED_MS = Date.parse(FIXED_TIME)

const state: {
  pribadi: Wallet
  tabungan: Wallet
  linkedHolding: GoldHolding
} = {
  pribadi: null!,
  tabungan: null!,
  linkedHolding: null!,
}

async function seed(repo: LedgerRepo) {
  state.pribadi = await repo.createWallet({ name: 'Pribadi', currency: 'IDR' })
  state.tabungan = await repo.createWallet({ name: 'Tabungan', currency: 'IDR' })
  state.linkedHolding = await repo.addGoldHolding({
    brand: 'antam',
    weightGrams: 5,
    buyPrice: 750_000_000,
    purchasedAt: '2026-01-10T08:00:00.000Z',
    note: 'Butik Antam',
    walletId: state.pribadi.id,
  })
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

describe('AddGoldHoldingOverlay & EditGoldHoldingOverlay', () => {
  it('renders Dialog on Tablet/Desktop (>= 768px) and bottom Drawer on Phone (< 768px)', async () => {
    // Phone -> Drawer
    mockViewport(false)
    const { unmount } = await renderApp(<AddGoldHoldingOverlay open onOpenChange={vi.fn()} />, {
      seed,
      services: { now: () => FIXED_MS },
    })

    const drawerTitle = await screen.findByText('Add gold holding')
    expect(drawerTitle).toHaveAttribute('data-slot', 'drawer-title')
    expect(document.querySelector('[data-slot="drawer-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="dialog-content"]')).not.toBeInTheDocument()
    unmount()

    // Desktop -> Dialog
    mockViewport(true)
    await renderApp(<AddGoldHoldingOverlay open onOpenChange={vi.fn()} />, {
      seed,
      services: { now: () => FIXED_MS },
    })

    const dialogTitle = await screen.findByText('Add gold holding')
    expect(dialogTitle).toHaveAttribute('data-slot', 'dialog-title')
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeInTheDocument()
    expect(document.querySelector('[data-slot="drawer-content"]')).not.toBeInTheDocument()
  })

  it('edits a linked holding buyPrice syncing the wallet entry, then unlinks when switched to Standalone', async () => {
    mockViewport(true)
    const user = userEvent.setup()

    function EditHarness() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Reopen
          </button>
          <EditGoldHoldingOverlay holdingId={state.linkedHolding.id} open={open} onOpenChange={setOpen} />
        </>
      )
    }

    const { repo } = await renderApp(<EditHarness />, {
      seed,
      services: { now: () => FIXED_MS },
    })

    // Edit buyPrice from 7,500,000 -> 7,800,000
    const dialog = await screen.findByRole('dialog', { name: 'Edit gold holding' })
    const price = within(dialog).getByRole('textbox', { name: 'Buy price' })
    expect(price).toHaveValue('7500000')
    expect(within(dialog).getByRole('combobox', { name: 'Also record as wallet expense' })).toHaveTextContent(
      'Pribadi',
    )

    await user.clear(price)
    await user.type(price, '7800000')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit gold holding' })).not.toBeInTheDocument())

    let snapshot = await repo.snapshot()
    const updatedHolding = snapshot.goldHoldings.find((h) => h.id === state.linkedHolding.id)!
    const linkedEntry = snapshot.entries.find((e) => e.id === state.linkedHolding.linkedEntryId)!
    expect(updatedHolding.buyPrice).toBe(780_000_000)
    expect(updatedHolding.linkedEntryId).toBe(linkedEntry.id)
    expect(linkedEntry.amount).toBe(780_000_000)
    expect(linkedEntry.deleted).toBe(false)

    // Reopen and switch wallet selector to Standalone -> unlinks while keeping the entry
    await user.click(screen.getByRole('button', { name: 'Reopen' }))
    const dialog2 = await screen.findByRole('dialog', { name: 'Edit gold holding' })
    await user.click(within(dialog2).getByRole('combobox', { name: 'Also record as wallet expense' }))
    await user.click(await screen.findByRole('option', { name: 'Standalone (no wallet)' }))
    await user.click(within(dialog2).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit gold holding' })).not.toBeInTheDocument())

    snapshot = await repo.snapshot()
    const unlinkedHolding = snapshot.goldHoldings.find((h) => h.id === state.linkedHolding.id)!
    const keptEntry = snapshot.entries.find((e) => e.id === state.linkedHolding.linkedEntryId)!
    expect(unlinkedHolding.linkedEntryId).toBeNull()
    expect(keptEntry.deleted).toBe(false)
    expect(keptEntry.amount).toBe(780_000_000)
  })

  it('deletes a linked holding + wallet expense, closes overlay, and restores both on Undo', async () => {
    mockViewport(true)
    const user = userEvent.setup()

    function Harness() {
      const [open, setOpen] = useState(true)
      const holdings = useGoldHoldings()
      const entries = useAllEntries()
      return (
        <>
          <EditGoldHoldingOverlay holdingId={state.linkedHolding.id} open={open} onOpenChange={setOpen} />
          <div data-testid="counts">
            holdings:{holdings?.length ?? 0},entries:{entries?.length ?? 0}
          </div>
        </>
      )
    }

    const { repo } = await renderApp(<Harness />, {
      seed,
      services: { now: () => FIXED_MS },
    })

    const dialog = await screen.findByRole('dialog', { name: 'Edit gold holding' })
    expect(screen.getByTestId('counts')).toHaveTextContent('holdings:1,entries:1')

    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit gold holding' })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByTestId('counts')).toHaveTextContent('holdings:0,entries:0'))

    let snapshot = await repo.snapshot()
    expect(snapshot.goldHoldings[0].deleted).toBe(true)
    expect(snapshot.entries[0].deleted).toBe(true)

    const toastEl = await screen.findByRole('status')
    expect(toastEl).toHaveTextContent('Gold holding deleted')
    await user.click(within(toastEl).getByRole('button', { name: 'Undo' }))

    await waitFor(() => expect(screen.getByTestId('counts')).toHaveTextContent('holdings:1,entries:1'))
    snapshot = await repo.snapshot()
    expect(snapshot.goldHoldings[0].deleted).toBe(false)
    expect(snapshot.goldHoldings[0].linkedEntryId).toBe(snapshot.entries[0].id)
    expect(snapshot.entries[0].deleted).toBe(false)
  })
})
