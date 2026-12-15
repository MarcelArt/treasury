import { describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { renderApp } from '#/test/render-app'
import { AmountReadout } from './AmountReadout'
import { Keypad } from './Keypad'
import { applyKey, decimalChar } from './keypad-text'

/** The readout and keypad as EntryForm wires them, plus a text field. */
function Harness({ onSubmit = () => {} }: { onSubmit?: () => void }) {
  const { intlLocale, m } = useI18n()
  const [text, setText] = useState('')
  const decimal = decimalChar(intlLocale)
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <AmountReadout text={text} currency="IDR" kind="expense" context="Pribadi" />
      <input aria-label="Notes" />
      <Keypad decimal={decimal} onKey={(key) => setText((t) => applyKey(t, key, decimal))} saveLabel={m.common.save} />
    </form>
  )
}

/** The readout's amount without its sign, with NBSP as a plain space. */
function readout(name = 'Jumlah') {
  return screen
    .getByRole('status', { name })
    .textContent?.replace(/ /g, ' ')
    .replace(/^[−+]/, '')
}

const press = (user: ReturnType<typeof userEvent.setup>, ...keys: string[]) =>
  keys.reduce((done, key) => done.then(() => user.click(screen.getByRole('button', { name: key }))), Promise.resolve())

describe('Keypad', () => {
  it('types an amount into the readout and deletes with backspace', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />, { language: 'id' })

    expect(readout()).toBe('Rp 0')
    await press(user, '1', '2', '5', '0', '000')
    expect(readout()).toBe('Rp 1.250.000')

    await press(user, 'Hapus angka terakhir')
    expect(readout()).toBe('Rp 125.000')
  })

  it("labels the decimal key with the language's separator", async () => {
    await renderApp(<Harness />, { language: 'id' })
    expect(screen.getByRole('button', { name: 'Pemisah desimal' })).toHaveTextContent(/^,$/)
  })

  it('shows "." on the decimal key in English', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />)

    const decimal = screen.getByRole('button', { name: 'Decimal separator' })
    expect(decimal).toHaveTextContent(/^\.$/)
    await press(user, '1', '2', 'Decimal separator', '5')
    expect(readout('Amount')).toBe('IDR 12.5')
  })

  it('takes hardware keys, but not while a text field has focus', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />, { language: 'id' })
    await press(user, '1', '2', '5', '0', '000', 'Hapus angka terakhir')

    fireEvent.keyDown(document.body, { key: '7' })
    expect(readout()).toBe('Rp 1.250.007')

    const notes = screen.getByRole('textbox', { name: 'Notes' })
    await user.click(notes)
    await user.keyboard('7{Backspace}')
    expect(readout()).toBe('Rp 1.250.007')
    expect(notes).toHaveValue('')

    // Both separators mean "decimal"; Backspace deletes; shortcuts are left alone.
    fireEvent.keyDown(document.body, { key: '.' })
    fireEvent.keyDown(document.body, { key: '5' })
    expect(readout()).toBe('Rp 1.250.007,5')
    fireEvent.keyDown(document.body, { key: 'Backspace' })
    fireEvent.keyDown(document.body, { key: '1', ctrlKey: true })
    expect(readout()).toBe('Rp 1.250.007,')
  })

  it("makes Save the form's submit button and every other key a plain button", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    await renderApp(<Harness onSubmit={onSubmit} />, { language: 'id' })

    const keypad = screen.getByRole('group', { name: 'Tombol angka jumlah' })
    const save = screen.getByRole('button', { name: 'Simpan' })
    expect(save).toHaveAttribute('type', 'submit')
    for (const key of keypad.querySelectorAll('button')) {
      if (key !== save) expect(key).toHaveAttribute('type', 'button')
    }

    await press(user, '1')
    expect(onSubmit).not.toHaveBeenCalled()
    await user.click(save)
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })
})
