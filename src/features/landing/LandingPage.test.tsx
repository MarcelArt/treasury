import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthError } from '#/lib/google/auth-client'
import { sessionStore } from '#/lib/google/session'
import type { AppServices } from '#/lib/services'
import { renderWithRouter } from '#/test/render'
import { createFakeServices, servicesWrapper } from '#/test/services'
import { LandingPage } from './LandingPage'

function renderLanding(services: AppServices, extraPaths: string[] = ['/privacy']) {
  return renderWithRouter(<LandingPage />, {
    path: '/',
    extraPaths,
    wrapper: servicesWrapper(services),
  })
}

const continueButton = () => screen.findByRole('button', { name: 'Continue with Google' })

describe('LandingPage', () => {
  it('renders plain-spoken copy without technical JSON or Drive scope jargon', async () => {
    const { services } = createFakeServices()
    await renderLanding(services)

    expect(await screen.findByRole('heading', { level: 1, name: 'Your wallets. Your cashbook. Your Drive.' })).toBeInTheDocument()
    expect(screen.queryByText(/treasury-data\.json/i)).toBeNull()
    expect(screen.queryByText(/drive\.file/i)).toBeNull()
    expect(screen.queryByText(/indexeddb/i)).toBeNull()
  })

  it('lets visitors switch sample wallets, date ranges, and tag filters interactively', async () => {
    const user = userEvent.setup()
    const { services } = createFakeServices()
    await renderLanding(services)

    // Default Pribadi (11–12 Dec) shows Brought-forward balance
    expect((await screen.findAllByText('Brought-forward balance')).length).toBeGreaterThan(0)

    // Switch to Katering wallet
    await user.click(screen.getByRole('button', { name: /Katering/i }))
    expect(screen.getByRole('heading', { level: 2, name: 'Katering (IDR)' })).toBeInTheDocument()
    expect(screen.getAllByText('DP nasi kotak 80 porsi').length).toBeGreaterThan(0)

    // Full month hides Brought-forward balance
    await user.click(screen.getByRole('button', { name: 'Dec 2026' }))
    expect(screen.queryByText('Brought-forward balance')).toBeNull()

    // Tag filter activates subset-balance note
    await user.click(screen.getByRole('button', { name: /Pribadi/i }))
    await user.click(screen.getByRole('button', { name: 'Tag: rumah' }))
    expect(screen.getByText('Balance dashed while filters hide intermediate rows')).toBeInTheDocument()
  })

  it('switches language to Bahasa Indonesia and toggles theme', async () => {
    const user = userEvent.setup()
    const { services } = createFakeServices()
    await renderLanding(services)

    await user.click(await screen.findByRole('button', { name: 'Bahasa Indonesia' }))
    expect(await screen.findByRole('button', { name: 'Lanjutkan dengan Google' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Dompet Anda. Buku kas Anda. Drive Anda.' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Ganti ke tema gelap' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('signs in directly from the landing page and stores the session', async () => {
    const user = userEvent.setup()
    const { services, auth, drive } = createFakeServices()
    auth.nextResult = { value: 'tok-root', expiresAt: Date.now() + 3_600_000 }
    drive.user = { permissionId: 'p9', displayName: 'Budi', emailAddress: 'budi@example.com' }
    await renderLanding(services)

    await user.click(await continueButton())

    expect(sessionStore.getSession()).toEqual({
      accountId: 'p9',
      email: 'budi@example.com',
      name: 'Budi',
      photoUrl: null,
    })
    expect(sessionStore.getToken()?.value).toBe('tok-root')
  })

  it('shows inline alert on sign-in error and disables button when offline', async () => {
    const user = userEvent.setup()
    const { services, auth } = createFakeServices()
    auth.nextResult = new AuthError('popup_closed')
    await renderLanding(services)

    await user.click(await continueButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in was cancelled.')
  })

  it('disables Continue with Google while offline and shows offline status', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const { services } = createFakeServices()
    await renderLanding(services)

    const button = await continueButton()
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Connect to the internet to sign in the first time.')
  })

  it('links to the public privacy page', async () => {
    const user = userEvent.setup()
    const { services } = createFakeServices()
    await renderLanding(services)

    const links = await screen.findAllByRole('link', { name: 'Read the full privacy policy' })
    expect(links[0]).toHaveAttribute('href', '/privacy')
    await user.click(links[0])
    expect(await screen.findByTestId('route:/privacy')).toBeInTheDocument()
  })
})
