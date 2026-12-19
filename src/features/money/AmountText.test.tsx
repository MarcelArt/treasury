import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { en } from '#/lib/i18n/messages.en'
import { id } from '#/lib/i18n/messages.id'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { deviceSettings } from '#/lib/settings/device-settings'
import { AmountText, PRIVACY_MASK } from './AmountText'

const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')

function renderWithProviders(ui: React.ReactElement) {
  return render(<DeviceProviders>{ui}</DeviceProviders>)
}

describe('AmountText', () => {
  it('renders formatted signed amounts and data-sign when privacyMode is false', () => {
    const { container } = renderWithProviders(
      <>
        <AmountText amount={150_000} currency="IDR" tone="income" />
        <AmountText amount={25_000} currency="IDR" tone="expense" />
        <AmountText amount={-50_000} currency="IDR" tone="balance" />
      </>,
    )

    const spans = container.querySelectorAll('[data-sign]')
    expect(spans).toHaveLength(3)

    expect(spans[0]).toHaveAttribute('data-sign', 'positive')
    expect(spans[0]).toHaveClass('text-income')
    expect(plain(spans[0].textContent)).toBe('+IDR 1,500')

    expect(spans[1]).toHaveAttribute('data-sign', 'negative')
    expect(spans[1]).toHaveClass('text-expense')
    expect(plain(spans[1].textContent)).toBe('−IDR 250')

    expect(spans[2]).toHaveAttribute('data-sign', 'negative')
    expect(spans[2]).toHaveClass('text-expense')
    expect(plain(spans[2].textContent)).toBe('−IDR 500')
  })

  it('masks amounts without sign cues or income/expense ink when privacyMode is true', () => {
    deviceSettings.update({ privacyMode: true })

    renderWithProviders(
      <>
        <AmountText amount={150_000} currency="IDR" tone="income" className="text-income font-semibold" />
        <AmountText amount={-50_000} currency="IDR" tone="balance" className="text-expense" />
        <AmountText amount={100_000} currency="USD" split />
      </>,
    )

    const masked = screen.getAllByLabelText(en.privacy.maskedLabel)
    expect(masked).toHaveLength(3)
    for (const el of masked) {
      expect(el).toHaveTextContent(PRIVACY_MASK)
      expect(el).toHaveAttribute('data-masked', 'true')
      expect(el).toHaveAttribute('data-sign', 'masked')
      expect(el).toHaveClass('text-muted-foreground')
      expect(el).not.toHaveClass('text-income')
      expect(el).not.toHaveClass('text-expense')
      expect(el.textContent).not.toMatch(/[+−-]/)
    }
  })

  it('uses the localized aria-label when masked in Indonesian', () => {
    deviceSettings.update({ language: 'id', privacyMode: true })
    renderWithProviders(<AmountText amount={50_000} currency="IDR" tone="expense" />)

    expect(screen.getByLabelText(id.privacy.maskedLabel)).toHaveTextContent(PRIVACY_MASK)
  })

  it('keeps public market rates unmasked when allowPrivacy is false', () => {
    deviceSettings.update({ privacyMode: true })
    const { container } = renderWithProviders(
      <AmountText amount={195_000_000} currency="IDR" tone="plain" allowPrivacy={false} />,
    )

    const span = container.querySelector('[data-sign]')
    expect(span).toHaveAttribute('data-sign', 'positive')
    expect(span).not.toHaveAttribute('data-masked')
    expect(plain(span?.textContent ?? null)).toBe('IDR 1,950,000')
  })
})
