import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithRouter } from '#/test/render'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { SETTINGS_KEY } from '#/lib/settings/device-settings'
import { id } from '#/lib/i18n/messages.id'
import { SettingsScreen } from './SettingsScreen'

function renderSettings() {
  return renderWithRouter(<SettingsScreen />, { path: '/settings', wrapper: DeviceProviders })
}

describe('SettingsScreen', () => {
  it('switches the language to Bahasa Indonesia', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.click(await screen.findByRole('radio', { name: 'Bahasa Indonesia' }))

    expect(await screen.findByRole('heading', { name: id.settings.language })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('id')
    expect(screen.getByRole('radio', { name: 'Bahasa Indonesia' })).toBeChecked()
    expect(localStorage.getItem(SETTINGS_KEY)).toContain('"language":"id"')
  })

  it('switches the theme to Dark', async () => {
    const user = userEvent.setup()
    await renderSettings()

    await user.click(await screen.findByRole('radio', { name: 'Dark' }))

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
  })

  it('moves the theme with the arrow keys', async () => {
    const user = userEvent.setup()
    await renderSettings()

    const system = await screen.findByRole('radio', { name: 'System' })
    expect(system).toBeChecked()
    system.focus()
    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Light' })).toHaveFocus()
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
