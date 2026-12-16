import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { createFakeServices, servicesWrapper } from '#/test/services'
import { sessionStore } from '#/lib/google/session'
import { PRIVACY_CONTACT_EMAIL, PrivacyPage } from './PrivacyPage'

// No signIn(): the page must work for a visitor with no session on this device.
function renderPrivacy() {
  const { services } = createFakeServices()
  return renderWithRouter(<PrivacyPage />, {
    path: '/privacy',
    extraPaths: ['/signin'],
    wrapper: servicesWrapper(services),
  })
}

describe('PrivacyPage', () => {
  it('renders without a session and stays on /privacy', async () => {
    const { router } = await renderPrivacy()

    expect(await screen.findByRole('heading', { level: 1, name: 'Privacy' })).toBeInTheDocument()
    expect(sessionStore.getSession()).toBeNull()
    expect(router.state.location.pathname).toBe('/privacy')
    expect(screen.queryByTestId('route:/signin')).toBeNull()
  })

  it('names the Drive folder and the only permission it asks for', async () => {
    await renderPrivacy()

    const main = await screen.findByRole('main')
    expect(main).toHaveTextContent('.treasury')
    expect(main).toHaveTextContent('drive.file')
  })

  it('gives the contact address as a mail link', async () => {
    await renderPrivacy()

    expect(await screen.findByRole('link', { name: PRIVACY_CONTACT_EMAIL })).toHaveAttribute(
      'href',
      `mailto:${PRIVACY_CONTACT_EMAIL}`,
    )
  })

  it('switches to Bahasa Indonesia', async () => {
    const user = userEvent.setup()
    await renderPrivacy()

    await user.click(await screen.findByRole('radio', { name: 'Bahasa Indonesia' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Privasi' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('Hapus data akun ini dari perangkat ini')
    expect(document.documentElement.lang).toBe('id')
  })
})
