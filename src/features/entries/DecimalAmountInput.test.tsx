import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useI18n } from '#/lib/i18n/i18n'
import { renderApp } from '#/test/render-app'
import { DecimalAmountInput } from './DecimalAmountInput'
import { amountFromText } from './EntryForm'

function Harness({ currency }: { currency: string }) {
  const { m, intlLocale } = useI18n()
  const [value, setValue] = useState('')
  const [invalid, setInvalid] = useState(false)
  const parsed = amountFromText(value, intlLocale)

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setInvalid(parsed === null)
      }}
    >
      <label htmlFor="amt">{m.entries.amount}</label>
      <DecimalAmountInput
        id="amt"
        currency={currency}
        value={value}
        onChange={(next) => {
          setValue(next)
          setInvalid(false)
        }}
        invalid={invalid}
        describedBy={invalid ? 'amt-err' : undefined}
      />
      {invalid && <span id="amt-err">{m.entries.amountRequired}</span>}
      <output data-testid="parsed">{String(parsed)}</output>
      <button type="submit">{m.common.save}</button>
    </form>
  )
}

describe('DecimalAmountInput + amountFromText', () => {
  it('renders IDR currency addon, inputMode="decimal", and parses id-ID "186.000" into hundredths', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness currency="IDR" />, { language: 'id' })

    expect(screen.getByText('IDR')).toBeInTheDocument()
    const input = screen.getByRole('textbox', { name: 'Jumlah' })
    expect(input).toHaveAttribute('inputmode', 'decimal')
    expect(input).toHaveAttribute('autocomplete', 'off')

    await user.type(input, '186.000')
    expect(screen.getByTestId('parsed')).toHaveTextContent('18600000')
  })

  it('renders USD currency addon and parses en-US "12.50" into hundredths', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness currency="USD" />, { language: 'en' })

    expect(screen.getByText('USD')).toBeInTheDocument()
    const input = screen.getByRole('textbox', { name: 'Amount' })
    expect(input).toHaveAttribute('inputmode', 'decimal')

    await user.type(input, '12.50')
    expect(screen.getByTestId('parsed')).toHaveTextContent('1250')
  })

  it('marks aria-invalid="true" when submitted empty or with 0, and clears on edit', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness currency="USD" />, { language: 'en' })

    const input = screen.getByRole('textbox', { name: 'Amount' })
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Enter an amount greater than 0')

    await user.type(input, '0')
    expect(input).not.toHaveAttribute('aria-invalid', 'true')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('parsed')).toHaveTextContent('null')

    await user.clear(input)
    await user.type(input, '25')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(input).not.toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByTestId('parsed')).toHaveTextContent('2500')
  })
})
