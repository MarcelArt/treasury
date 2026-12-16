import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { createFakeServices, servicesWrapper } from '#/test/services'
import { AuthError } from '#/lib/google/auth-client'
import { DriveOfflineError } from '#/lib/google/drive-client'
import { sessionStore } from '#/lib/google/session'
import type { AppServices } from '#/lib/services'
import { SignInScreen } from './SignInScreen'

function renderSignIn(services: AppServices) {
  return renderWithRouter(<SignInScreen />, { path: '/signin', wrapper: servicesWrapper(services) })
}

const continueButton = () => screen.findByRole('button', { name: 'Continue with Google' })

describe('SignInScreen', () => {
  it('signs in, keeps the Drive identity and goes Home', async () => {
    const user = userEvent.setup()
    const { services, auth, drive } = createFakeServices()
    auth.nextResult = { value: 'tok', expiresAt: Date.now() + 3_600_000 }
    drive.user = { permissionId: 'p1', displayName: 'Ani', emailAddress: 'ani@example.com' }
    await renderSignIn(services)

    await user.click(await continueButton())

    expect(await screen.findByTestId('route:/')).toBeInTheDocument()
    expect(sessionStore.getSession()).toEqual({ accountId: 'p1', email: 'ani@example.com', name: 'Ani', photoUrl: null })
    expect(sessionStore.getToken()?.value).toBe('tok')
    expect(auth.calls).toEqual([{ prompt: 'select_account' }])
  })

  it('asks the browser to keep this device’s storage after signing in', async () => {
    const user = userEvent.setup()
    const persist = vi.fn(async () => true)
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true })
    try {
      const { services } = createFakeServices()
      await renderSignIn(services)

      await user.click(await continueButton())

      expect(await screen.findByTestId('route:/')).toBeInTheDocument()
      expect(persist).toHaveBeenCalledOnce()
    } finally {
      Reflect.deleteProperty(navigator, 'storage')
    }
  })

  it('says so when the popup was closed, and keeps no session', async () => {
    const user = userEvent.setup()
    const { services, auth } = createFakeServices()
    auth.nextResult = new AuthError('popup_closed')
    await renderSignIn(services)

    await user.click(await continueButton())

    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in was cancelled.')
    expect(sessionStore.getSession()).toBeNull()
    expect(sessionStore.getToken()).toBeNull()
  })

  it('explains the Drive permission when it was not granted', async () => {
    const user = userEvent.setup()
    const { services, auth } = createFakeServices()
    auth.nextResult = new AuthError('scope_denied')
    await renderSignIn(services)

    await user.click(await continueButton())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Treasury needs access to its own Drive files to store your ledger.',
    )
  })

  it('asks to allow pop-ups when the popup was blocked', async () => {
    const user = userEvent.setup()
    const { services, auth } = createFakeServices()
    auth.nextResult = new AuthError('popup_blocked')
    await renderSignIn(services)

    await user.click(await continueButton())

    expect(await screen.findByRole('alert')).toHaveTextContent('Allow pop-ups for this site and try again.')
  })

  it('forgets the token when Drive cannot say who signed in', async () => {
    const user = userEvent.setup()
    const { services, drive } = createFakeServices()
    drive.aboutError = new DriveOfflineError('Failed to fetch')
    await renderSignIn(services)

    await user.click(await continueButton())

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't sign in.")
    expect(sessionStore.getToken()).toBeNull()
    expect(sessionStore.getSession()).toBeNull()
  })

  it('disables the button while offline and says why', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { services, auth } = createFakeServices()
    await renderSignIn(services)

    const button = await continueButton()
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Connect to the internet to sign in the first time.')
    expect(auth.preloads).toBe(0)
  })

  it('shows the setup hint instead of the button without a client ID', async () => {
    const { services } = createFakeServices({ googleClientId: '' })
    await renderSignIn(services)

    expect(
      await screen.findByText('Google client ID is not configured. See docs/setup/google-cloud.md'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull()
  })

  it('loads Google sign-in ahead of the click', async () => {
    const { services, auth } = createFakeServices()
    await renderSignIn(services)
    await continueButton()
    expect(auth.preloads).toBeGreaterThan(0)
  })

  it('links to the privacy page', async () => {
    const user = userEvent.setup()
    const { services } = createFakeServices()
    await renderWithRouter(<SignInScreen />, {
      path: '/signin',
      extraPaths: ['/privacy'],
      wrapper: servicesWrapper(services),
    })

    const link = await screen.findByRole('link', { name: 'Privacy' })
    expect(link).toHaveAttribute('href', '/privacy')
    await user.click(link)
    expect(await screen.findByTestId('route:/privacy')).toBeInTheDocument()
  })

  it('switches to Bahasa Indonesia', async () => {
    const user = userEvent.setup()
    const { services } = createFakeServices()
    await renderSignIn(services)

    await user.click(await screen.findByRole('radio', { name: 'Bahasa Indonesia' }))

    expect(await screen.findByRole('button', { name: 'Lanjutkan dengan Google' })).toBeInTheDocument()
  })
})
