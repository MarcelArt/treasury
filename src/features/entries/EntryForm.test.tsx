import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import type { Entry, EntryKind, Wallet } from '#/lib/ledger/types'
import { deviceSettings } from '#/lib/settings/device-settings'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { EntryForm } from './EntryForm'
import type { EntryFormKind } from './KindSwitch'

const state: { personal: Wallet; catering: Wallet; entry?: Entry } = {
  personal: null!,
  catering: null!,
}

async function seed(repo: LedgerRepo) {
  state.personal = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  state.catering = await repo.createWallet({ name: 'Catering', currency: 'IDR' })
}

const amountInput = () => screen.getByRole('textbox', { name: 'Amount' })
const descriptionInput = () => screen.getByRole('textbox', { name: 'Description' })
const saveButton = () => screen.getByRole('button', { name: 'Save' })

describe('EntryForm', () => {
  it('(a) locks wallet in add and edit mode with badge and renders no wallet selector', async () => {
    const onDone = vi.fn()
    const onCancel = vi.fn()
    function AddHarness() {
      return (
        <EntryForm
          wallet={state.personal}
          kind="expense"
          onKindChange={vi.fn()}
          onCancel={onCancel}
          onDone={onDone}
        />
      )
    }
    const { unmount } = await renderApp(<AddHarness />, { seed })

    expect(screen.getByText('Personal (IDR)')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Wallet' })).not.toBeInTheDocument()
    expect(document.querySelector('select')).toBeNull()
    unmount()

    function EditHarness() {
      return (
        <EntryForm
          wallet={state.personal}
          entry={state.entry!}
          kind="expense"
          onKindChange={vi.fn()}
          onCancel={onCancel}
          onDone={onDone}
          onDelete={vi.fn()}
        />
      )
    }
    await renderApp(<EditHarness />, {
      seed: async (repo) => {
        await seed(repo)
        state.entry = await repo.addEntry({
          walletId: state.personal.id,
          kind: 'expense',
          amount: 5_000_000,
          description: 'Belanja pasar',
          tags: ['pasar'],
        })
      },
    })

    expect(screen.getByText('Personal (IDR)')).toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Wallet' })).not.toBeInTheDocument()
    expect(document.querySelector('select')).toBeNull()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
  })

  it('(b) writes amount, description, tags, and changed time to wallet.id via repo.addEntry', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return (
        <EntryForm
          wallet={state.personal}
          kind="expense"
          onKindChange={vi.fn()}
          onCancel={vi.fn()}
          onDone={onDone}
        />
      )
    }
    const { repo } = await renderApp(<Harness />, { seed })

    await user.type(amountInput(), '50000')
    await user.type(descriptionInput(), 'Belanja pasar')
    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'pasar{Enter}')
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    const { entries } = await repo.snapshot()
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      kind: 'expense',
      amount: 5_000_000,
      description: 'Belanja pasar',
      tags: ['pasar'],
      occurredAt: FIXED_TIME,
      walletId: state.personal.id,
    })
    expect(deviceSettings.get().lastWalletId).toBe(state.personal.id)
    expect(screen.getByRole('status')).toHaveTextContent('Entry saved')
  })

  it('saves with a custom occurredAt time and supports switching kind', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      const [kind, setKind] = useState<EntryFormKind>('expense')
      return (
        <EntryForm
          wallet={state.catering}
          kind={kind === 'transfer' || kind === 'adjustment' ? 'expense' : kind}
          onKindChange={setKind}
          onCancel={vi.fn()}
          onDone={onDone}
        />
      )
    }
    const { repo } = await renderApp(<Harness />, { seed })

    await user.click(screen.getByRole('radio', { name: 'Income' }))
    expect(screen.getByRole('radio', { name: 'Income' })).toBeChecked()
    await user.type(amountInput(), '12.50')
    await user.type(descriptionInput(), 'Refund')
    await user.click(screen.getByRole('button', { name: 'Change time' }))
    const when = screen.getByLabelText('When')
    expect(when).toHaveFocus()
    fireEvent.change(when, { target: { value: '2026-12-01T08:30' } })
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    const [entry] = (await repo.snapshot()).entries
    expect(entry).toMatchObject({
      kind: 'income',
      walletId: state.catering.id,
      amount: 1250,
      description: 'Refund',
      occurredAt: '2026-12-01T01:30:00.000Z',
    })
  })

  it('(c) prevents save and sets data-invalid and aria-invalid when amount or description is empty', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function Harness() {
      return (
        <EntryForm
          wallet={state.personal}
          kind="expense"
          onKindChange={vi.fn()}
          onCancel={vi.fn()}
          onDone={onDone}
        />
      )
    }
    const { repo } = await renderApp(<Harness />, { seed })

    // Both empty
    await user.click(saveButton())
    expect(amountInput()).toHaveAttribute('aria-invalid', 'true')
    expect(amountInput().closest('[data-slot="field"]')).toHaveAttribute('data-invalid', 'true')
    expect(descriptionInput()).toHaveAttribute('aria-invalid', 'true')
    expect(descriptionInput().closest('[data-slot="field"]')).toHaveAttribute('data-invalid', 'true')
    expect(amountInput()).toHaveFocus()
    expect((await repo.snapshot()).entries).toHaveLength(0)
    expect(onDone).not.toHaveBeenCalled()

    // Valid amount, blank description
    await user.type(amountInput(), '100')
    await user.type(descriptionInput(), '   ')
    await user.click(saveButton())
    expect(amountInput()).not.toHaveAttribute('aria-invalid', 'true')
    expect(descriptionInput()).toHaveAttribute('aria-invalid', 'true')
    expect(descriptionInput()).toHaveAccessibleDescription('Add a description')
    expect(descriptionInput()).toHaveFocus()
    expect((await repo.snapshot()).entries).toHaveLength(0)
    expect(onDone).not.toHaveBeenCalled()
  })

  it('shows the description counter past 180 characters and updates an existing entry', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    function EditHarness() {
      const [kind, setKind] = useState<EntryKind>(state.entry!.kind)
      return (
        <EntryForm
          wallet={state.personal}
          entry={state.entry!}
          kind={kind}
          onKindChange={setKind}
          onCancel={vi.fn()}
          onDone={onDone}
        />
      )
    }
    const { repo } = await renderApp(<EditHarness />, {
      seed: async (repo) => {
        await seed(repo)
        state.entry = await repo.addEntry({
          walletId: state.personal.id,
          kind: 'expense',
          amount: 5_000_000,
          description: 'Old',
          tags: ['pasar'],
        })
      },
    })

    expect(amountInput()).toHaveValue('50000')
    await user.clear(descriptionInput())
    await user.click(descriptionInput())
    await user.paste('x'.repeat(180))
    expect(screen.queryByText('180/200')).not.toBeInTheDocument()
    await user.type(descriptionInput(), 'y')
    expect(screen.getByText('181/200')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Income' }))
    await user.click(saveButton())

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    const [updated] = (await repo.snapshot()).entries
    expect(updated).toMatchObject({
      kind: 'income',
      walletId: state.personal.id,
      description: `${'x'.repeat(180)}y`,
    })
  })
})
