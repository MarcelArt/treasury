import { describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '#/test/render-app'
import { CurrencyPicker, foldForSearch } from './CurrencyPicker'

/** Holds the value the way a form field does. */
function Field({ onChange, locked }: { onChange: (code: string) => void; locked?: boolean }) {
  const [value, setValue] = useState('IDR')
  return (
    <CurrencyPicker
      value={value}
      locked={locked}
      onChange={(code) => {
        onChange(code)
        setValue(code)
      }}
    />
  )
}

async function openPicker(name: RegExp) {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name }))
  const sheet = await screen.findByRole('dialog')
  return { user, sheet, search: within(sheet).getByRole('searchbox') }
}

describe('CurrencyPicker', () => {
  it('finds a currency by its English name, ignoring case', async () => {
    await renderApp(<Field onChange={vi.fn()} />)

    const { user, sheet, search } = await openPicker(/Currency/)
    expect(sheet).toHaveAccessibleName('Currency')
    await user.type(search, 'DOLLAR')

    expect(within(sheet).getByRole('option', { name: 'US Dollar (USD)' })).toBeInTheDocument()
    expect(within(sheet).queryByRole('option', { name: 'Indonesian Rupiah (IDR)' })).not.toBeInTheDocument()
  })

  it('matches names without their accents', async () => {
    await renderApp(<Field onChange={vi.fn()} />)

    const { user, sheet, search } = await openPicker(/Currency/)
    await user.type(search, 'sao tome')

    expect(within(sheet).getByRole('option', { name: /\(STN\)$/ })).toBeInTheDocument()
  })

  it('finds a currency by its Indonesian name', async () => {
    await renderApp(<Field onChange={vi.fn()} />, { language: 'id' })

    const { user, sheet, search } = await openPicker(/Mata uang/)
    await user.type(search, 'rupiah')

    expect(within(sheet).getByRole('option', { name: 'Rupiah Indonesia (IDR)' })).toBeInTheDocument()
  })

  it('pins the common currencies above the rest and marks the current one', async () => {
    await renderApp(<Field onChange={vi.fn()} />)

    const { sheet } = await openPicker(/Currency/)
    const common = within(sheet).getByRole('listbox', { name: 'Common' })
    const codes = within(common)
      .getAllByRole('option')
      .map((o) => o.getAttribute('aria-label')?.slice(-4, -1))
    expect(codes).toEqual(['IDR', 'USD', 'SGD', 'EUR', 'MYR', 'JPY'])
    expect(within(common).getByRole('option', { name: 'Indonesian Rupiah (IDR)' })).toHaveAttribute('aria-selected', 'true')

    const all = within(sheet).getByRole('listbox', { name: 'All currencies' })
    expect(within(all).queryByRole('option', { name: 'US Dollar (USD)' })).not.toBeInTheDocument()
  })

  it('calls onChange with the chosen code and closes', async () => {
    const onChange = vi.fn()
    await renderApp(<Field onChange={onChange} />)

    const { user, sheet, search } = await openPicker(/Currency/)
    await user.type(search, 'sgd')
    await user.click(within(sheet).getByRole('option', { name: 'Singapore Dollar (SGD)' }))

    expect(onChange).toHaveBeenCalledWith('SGD')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Currency/ })).toHaveTextContent('SGDSingapore Dollar')
  })

  it('offers nothing to choose when locked, and says why', async () => {
    await renderApp(<Field onChange={vi.fn()} locked />)

    const group = await screen.findByRole('group', { name: 'Currency' })
    expect(group).toHaveTextContent('IDR Indonesian Rupiah')
    expect(
      within(group).getByText("Currency can't change after the first entry. This wallet already has entries in this currency."),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
  })
})

describe('foldForSearch', () => {
  it('lowercases and drops accents', () => {
    expect(foldForSearch('São Tomé & Príncipe Dobra')).toBe('sao tome & principe dobra')
  })
})
