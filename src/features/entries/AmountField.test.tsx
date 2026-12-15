import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { parseAmount } from '#/lib/money/money'
import { renderApp } from '#/test/render-app'
import { AmountField } from './AmountField'

/** Holds the text and shows what `parseAmount` makes of it. */
function Harness() {
  const { intlLocale } = useI18n()
  const [text, setText] = useState('')
  return (
    <>
      <AmountField text={text} onTextChange={setText} currency="IDR" kind="income" />
      <p data-testid="parsed">{String(parseAmount(text, intlLocale))}</p>
    </>
  )
}

const parsed = () => screen.getByTestId('parsed').textContent

describe('AmountField', () => {
  it('takes an Indonesian amount with group separators', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />, { language: 'id' })

    const field = screen.getByRole('textbox', { name: 'Jumlah' })
    expect(field).toHaveAttribute('inputmode', 'decimal')
    expect(field).toHaveAttribute('autocomplete', 'off')
    await user.type(field, '1.250.000,5')
    expect(parsed()).toBe('125000050')
  })

  it('takes an English amount', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />)

    await user.type(screen.getByRole('textbox', { name: 'Amount' }), '12.50')
    expect(parsed()).toBe('1250')
  })

  it('leaves text that is not an amount to parseAmount, which refuses it', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />)

    await user.type(screen.getByRole('textbox', { name: 'Amount' }), 'abc')
    expect(parsed()).toBe('null')
  })
})
