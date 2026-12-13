import { afterEach, describe, expect, it, vi } from 'vitest'
import { useEffect } from 'react'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { createFakeServices, servicesWrapper, signIn } from '#/test/services'
import { LedgerProvider } from '#/lib/db/ledger-context'
import { deleteLedgerDb, openLedgerDb } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { sessionStore } from '#/lib/google/session'
import type { AppServices } from '#/lib/services'
import { SessionProvider, useSession } from './SessionProvider'
import type { BeforeSignOutResult } from './SessionProvider'
import { SignOutDialog } from './SignOutDialog'

function RegisterCheck({ result }: { result: BeforeSignOutResult }) {
  const { registerBeforeSignOut } = useSession()
  useEffect(() => registerBeforeSignOut(async () => result), [registerBeforeSignOut, result])
  return null
}

async function renderDialog(services: AppServices, { check }: { check?: BeforeSignOutResult } = {}) {
  const db = openLedgerDb('p1')
  const onClose = vi.fn()
  const ui = (
    <SessionProvider>
      <LedgerProvider value={{ db, repo: new LedgerRepo(db) }}>
        {check && <RegisterCheck result={check} />}
        <SignOutDialog onClose={onClose} />
      </LedgerProvider>
    </SessionProvider>
  )
  const rendered = await renderWithRouter(ui, {
    path: '/settings',
    extraPaths: ['/signin'],
    wrapper: servicesWrapper(services),
  })
  return { onClose, ...rendered }
}

afterEach(() => deleteLedgerDb('p1'))

describe('SignOutDialog', () => {
  it('removes local data by default, revokes the token and signs out', async () => {
    const user = userEvent.setup()
    signIn(undefined, 't1')
    const { services, auth, deleteLocalData } = createFakeServices()
    await renderDialog(services)

    expect(await screen.findByRole('checkbox', { name: "Remove this account's data from this device" })).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByTestId('route:/signin')).toBeInTheDocument()
    expect(deleteLocalData).toHaveBeenCalledTimes(1)
    expect(deleteLocalData).toHaveBeenCalledWith('p1')
    expect(auth.revoked).toEqual(['t1'])
    expect(sessionStore.getSession()).toBeNull()
    expect(sessionStore.getToken()).toBeNull()
  })

  it('keeps local data when the box is unticked', async () => {
    const user = userEvent.setup()
    signIn()
    const { services, deleteLocalData } = createFakeServices()
    await renderDialog(services)

    await user.click(await screen.findByRole('checkbox', { name: "Remove this account's data from this device" }))
    await user.click(screen.getByRole('button', { name: 'Sign out' }))

    expect(await screen.findByTestId('route:/signin')).toBeInTheDocument()
    expect(deleteLocalData).not.toHaveBeenCalled()
    expect(sessionStore.getSession()).toBeNull()
  })

  it('warns about changes not in Drive and clears nothing until "Sign out anyway"', async () => {
    const user = userEvent.setup()
    signIn(undefined, 't1')
    const { services, auth, deleteLocalData } = createFakeServices()
    await renderDialog(services, { check: { ok: false, pending: 3 } })

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    const warning = await screen.findByRole('alertdialog', { name: "3 changes aren't in Drive yet. Sign out anyway?" })
    expect(warning).toBeInTheDocument()
    expect(sessionStore.getSession()).not.toBeNull()
    expect(sessionStore.getToken()).not.toBeNull()
    expect(auth.revoked).toEqual([])
    expect(deleteLocalData).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Sign out anyway' }))

    expect(await screen.findByTestId('route:/signin')).toBeInTheDocument()
    expect(deleteLocalData).toHaveBeenCalledWith('p1')
    expect(auth.revoked).toEqual(['t1'])
  })

  it('cancels from the warning without signing out', async () => {
    const user = userEvent.setup()
    signIn()
    const { services } = createFakeServices()
    const { onClose } = await renderDialog(services, { check: { ok: false, pending: 1 } })

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    await screen.findByRole('alertdialog', { name: "1 change isn't in Drive yet. Sign out anyway?" })
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(sessionStore.getSession()).not.toBeNull()
  })

  it('stays signed in and says so when local data cannot be removed', async () => {
    const user = userEvent.setup()
    signIn()
    const { services } = createFakeServices({ deleteLocalData: vi.fn(async () => Promise.reject(new Error('blocked'))) })
    await renderDialog(services)

    await user.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't sign out. Try again.")
    expect(sessionStore.getSession()).not.toBeNull()
  })

  it('closes on Escape', async () => {
    const user = userEvent.setup()
    signIn()
    const { services } = createFakeServices()
    const { onClose } = await renderDialog(services)

    await screen.findByRole('dialog', { name: 'Sign out of Treasury?' })
    await user.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
