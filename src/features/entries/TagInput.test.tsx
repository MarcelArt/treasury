import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { renderApp } from '#/test/render-app'
import { TagInput, suggestTags } from './TagInput'

function Harness({ initial = [] }: { initial?: string[] }) {
  const [tags, setTags] = useState(initial)
  return (
    <>
      <span id="tags-label">Tags</span>
      <TagInput value={tags} onChange={setTags} labelledBy="tags-label" />
      <output data-testid="tags">{tags.join('|')}</output>
      <button type="button">Elsewhere</button>
    </>
  )
}

/** Tags in use: pasar ×2, parkir ×1, ngopi ×1. */
async function seed(repo: LedgerRepo) {
  const wallet = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
  const add = (tags: string[]) => repo.addEntry({ walletId: wallet.id, kind: 'expense', amount: 100, description: 'x', tags })
  await add(['pasar'])
  await add(['pasar', 'parkir'])
  await add(['ngopi'])
}

const tags = () => screen.getByTestId('tags').textContent
const field = () => screen.getByRole('combobox', { name: 'Tags' })

describe('TagInput', () => {
  it('turns typed text into a normalized chip on Enter, once', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />)

    await user.type(field(), 'Food{Enter}')
    expect(tags()).toBe('food')
    expect(screen.getByRole('button', { name: 'Remove food' })).toHaveTextContent('food')
    expect(field()).toHaveValue('')

    await user.type(field(), 'food{Enter}')
    expect(tags()).toBe('food')
    expect(screen.getAllByRole('button', { name: 'Remove food' })).toHaveLength(1)
  })

  it('adds on comma and Tab, and ignores text that is not a tag', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />)

    await user.type(field(), '#Kopi Susu,')
    await user.type(field(), 'jajan')
    await user.tab()
    expect(tags()).toBe('kopi susu|jajan')
    expect(field()).toHaveFocus()

    await user.type(field(), '   {Enter}')
    await user.type(field(), `${'x'.repeat(33)}{Enter}`)
    expect(tags()).toBe('kopi susu|jajan')
  })

  it('suggests tags in use by prefix, and picks one with ArrowDown and Enter', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />, { seed })

    await user.type(field(), 'pa')
    expect(field()).toHaveAttribute('aria-expanded', 'true')
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['pasar2×', 'parkir1×'])

    await user.keyboard('{ArrowDown}')
    expect(options[0]).toHaveAttribute('aria-selected', 'true')
    expect(field()).toHaveAttribute('aria-activedescendant', options[0].id)
    await user.keyboard('{Enter}')
    expect(tags()).toBe('pasar')
    expect(field()).toHaveValue('')
  })

  it('leaves out tags already added and picks a suggestion by click', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness initial={['pasar']} />, { seed })

    await user.type(field(), 'p')
    const options = screen.getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['parkir1×', 'ngopi1×'])
    await user.click(options[0])
    expect(tags()).toBe('pasar|parkir')
    expect(field()).toHaveFocus()
  })

  it('removes the last chip on Backspace in the empty field, and a chip when pressed', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness initial={['dapur', 'pasar', 'kopi']} />)

    await user.click(field())
    await user.keyboard('{Backspace}')
    expect(tags()).toBe('dapur|pasar')

    await user.click(screen.getByRole('button', { name: 'Remove dapur' }))
    expect(tags()).toBe('pasar')
  })

  it('closes the list on Escape and keeps a typed tag when focus leaves', async () => {
    const user = userEvent.setup()
    await renderApp(<Harness />, { seed })

    await user.type(field(), 'pa')
    await user.keyboard('{Escape}')
    expect(field()).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
    expect(tags()).toBe('pa')
  })
})

describe('suggestTags', () => {
  const inUse = [
    { tag: 'dapur', count: 9 },
    { tag: 'kopi pagi', count: 5 },
    { tag: 'pasar', count: 3 },
    { tag: 'apa', count: 2 },
    { tag: 'parkir', count: 1 },
  ]

  it('puts prefix matches before substring matches, most used first', () => {
    expect(suggestTags(inUse, 'pa', []).map((t) => t.tag)).toEqual(['pasar', 'parkir', 'kopi pagi', 'apa'])
  })

  it('offers the most used tags for empty text, at most six', () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ tag: `t${i}`, count: 9 - i }))
    expect(suggestTags(many, '', ['t0']).map((t) => t.tag)).toEqual(['t1', 't2', 't3', 't4', 't5', 't6'])
  })
})
