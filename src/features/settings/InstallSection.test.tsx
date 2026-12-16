import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { InstallSection } from './InstallSection'

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

const stubbed: string[] = []

/** Gives `navigator` its own value for `key`, removed after the test. */
function stubNavigator(key: string, value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true })
  stubbed.push(key)
}

afterEach(() => {
  for (const key of stubbed.splice(0)) Reflect.deleteProperty(navigator, key)
})

function renderSection() {
  return render(
    <DeviceProviders>
      <InstallSection />
    </DeviceProviders>,
  )
}

describe('InstallSection', () => {
  it('shows Install Treasury once the browser offers it, and opens its prompt', async () => {
    const user = userEvent.setup()
    renderSection()
    expect(screen.queryByRole('button', { name: 'Install Treasury' })).not.toBeInTheDocument()

    const prompt = vi.fn(async () => ({ outcome: 'accepted' }))
    const offer = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt })
    act(() => void window.dispatchEvent(offer))
    await user.click(await screen.findByRole('button', { name: 'Install Treasury' }))

    expect(offer.defaultPrevented).toBe(true)
    expect(prompt).toHaveBeenCalledOnce()
    // An offer works only once.
    expect(screen.queryByRole('button', { name: 'Install Treasury' })).not.toBeInTheDocument()
  })

  it('explains Add to Home Screen, and why, in iPhone Safari', async () => {
    stubNavigator('userAgent', IPHONE_SAFARI)
    stubNavigator('standalone', false)
    renderSection()

    expect(await screen.findByText('Add to Home Screen')).toBeInTheDocument()
    expect(screen.getByText('In Safari, tap Share, then Add to Home Screen.')).toBeInTheDocument()
    expect(screen.getByText(/clears a site's data after 7 days/)).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says it is installed when opened from the home screen', async () => {
    stubNavigator('userAgent', IPHONE_SAFARI)
    stubNavigator('standalone', true)
    renderSection()

    expect(await screen.findByText('Installed on this device')).toBeInTheDocument()
    expect(screen.queryByText('Add to Home Screen')).not.toBeInTheDocument()
  })

  it('says the storage is kept when the browser agreed', async () => {
    stubNavigator('storage', { persisted: async () => true })
    renderSection()

    expect(await screen.findByText('Kept by the browser')).toBeInTheDocument()
  })

  it('warns that the storage may be cleared when the browser did not agree', async () => {
    stubNavigator('storage', { persisted: async () => false })
    renderSection()

    expect(await screen.findByText('May be cleared if the device is low on space')).toBeInTheDocument()
  })

  // Last: the install status lives in a module, and stays "installed" after this.
  it('says it is installed once the browser has installed it', async () => {
    renderSection()

    act(() => void window.dispatchEvent(new Event('appinstalled')))

    expect(await screen.findByText('Installed on this device')).toBeInTheDocument()
  })
})
