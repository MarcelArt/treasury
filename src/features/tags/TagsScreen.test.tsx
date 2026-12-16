import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { LedgerRepo } from '#/lib/db/ledger-repo'
import { FIXED_TIME } from '#/test/factories'
import { renderApp } from '#/test/render-app'
import { TagsScreen } from './TagsScreen'

type User = ReturnType<typeof userEvent.setup>

interface Seeded {
  jajan1: string
  jajan2: string
  snack: string
  jajanKopi: string
  both?: string
}

/**
 * Entries tagged ['jajan'] ×2, ['snack'] ×1 and ['jajan','kopi'] ×1; with
 * `overlap`, one more tagged ['snack','jajan'].
 */
function seedTags(ids: Partial<Seeded>, { overlap = false } = {}) {
  return async (repo: LedgerRepo) => {
    const wallet = await repo.createWallet({ name: 'Personal', currency: 'IDR' })
    const add = async (description: string, tags: string[]) =>
      (await repo.addEntry({ walletId: wallet.id, kind: 'expense', amount: 10_000, description, tags, occurredAt: FIXED_TIME }))
        .id
    ids.jajan1 = await add('Cilok', ['jajan'])
    ids.jajan2 = await add('Cireng', ['jajan'])
    ids.snack = await add('Keripik', ['snack'])
    ids.jajanKopi = await add('Kopi susu', ['jajan', 'kopi'])
    if (overlap) ids.both = await add('Martabak', ['snack', 'jajan'])
  }
}

async function renderTags(opts: { overlap?: boolean; empty?: boolean } = {}) {
  const ids: Partial<Seeded> = {}
  const rendered = await renderApp(<TagsScreen />, {
    path: '/tags',
    extraPaths: ['/history', '/settings'],
    seed: opts.empty ? undefined : seedTags(ids, opts),
  })
  return { ...rendered, ids: ids as Seeded }
}

/** Each row as "tag · count", top to bottom. */
async function rows(): Promise<string[]> {
  const list = await screen.findByRole('list', { name: /tags?$/ })
  return within(list)
    .getAllByRole('listitem')
    .map((li) => {
      const [tag, count] = [...li.querySelectorAll(':scope > span')].filter((s) => s.textContent).map((s) => s.textContent)
      return `${tag} · ${count}`
    })
}

async function openMenuItem(user: User, tag: string, item: string) {
  await user.click(await screen.findByRole('button', { name: `Actions for ${tag}` }))
  await user.click(screen.getByRole('menuitem', { name: item }))
}

async function tagsOf(repo: LedgerRepo): Promise<Record<string, string[]>> {
  const { entries } = await repo.snapshot()
  return Object.fromEntries(entries.map((e) => [e.id, e.tags]))
}

describe('TagsScreen', () => {
  it('lists every tag with its entry count, most used first', async () => {
    await renderTags()

    expect(screen.getByRole('heading', { level: 1, name: 'Tags' })).toBeInTheDocument()
    // Ties sort by name, as useTags() orders them.
    expect(await rows()).toEqual(['jajan · 3 entries', 'kopi · 1 entry', 'snack · 1 entry'])
    expect(screen.getByRole('heading', { name: '3 tags' })).toBeInTheDocument()
  })

  it('narrows the list with the filter box', async () => {
    const user = userEvent.setup()
    await renderTags()

    await user.type(await screen.findByRole('searchbox', { name: 'Filter tags' }), '#KO')
    expect(await rows()).toEqual(['kopi · 1 entry'])

    await user.type(screen.getByRole('searchbox', { name: 'Filter tags' }), 'zzz')
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByText('No tags match your filter.')).toBeInTheDocument()
  })

  it('explains where tags come from when there are none', async () => {
    await renderTags({ empty: true })

    expect(await screen.findByText('No tags yet')).toBeInTheDocument()
    expect(screen.getByText(/Tags are added while recording an entry/)).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it('renames a tag to a new one without asking to merge', async () => {
    const user = userEvent.setup()
    const { repo, ids } = await renderTags()

    await openMenuItem(user, 'kopi', 'Rename')
    const dialog = screen.getByRole('dialog', { name: 'Rename “kopi”' })
    const input = within(dialog).getByRole('textbox', { name: 'Name' })
    expect(input).toHaveValue('kopi')
    await user.clear(input)
    await user.type(input, '  Coffee ')
    expect(within(dialog).getByText('coffee')).toBeInTheDocument()
    expect(within(dialog).getByText(/Saved as:/)).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Tag renamed on 1 entry')
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect((await tagsOf(repo))[ids.jajanKopi]).toEqual(['jajan', 'coffee'])
    await waitFor(async () => expect(await rows()).toEqual(['jajan · 3 entries', 'coffee · 1 entry', 'snack · 1 entry']))
  })

  it('asks before merging into an existing tag and keeps each tag once per entry', async () => {
    const user = userEvent.setup()
    const { repo, ids } = await renderTags({ overlap: true })
    expect(await rows()).toEqual(['jajan · 4 entries', 'snack · 2 entries', 'kopi · 1 entry'])
    const before = await tagsOf(repo)

    // Cancel: nothing changes.
    await openMenuItem(user, 'jajan', 'Rename')
    let input = screen.getByRole('textbox', { name: 'Name' })
    await user.clear(input)
    await user.type(input, 'Snack')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    let confirm = await screen.findByRole('alertdialog', { name: 'Merge “jajan” into “snack”?' })
    // Every entry with either tag, the overlapping one counted once.
    expect(confirm).toHaveAccessibleDescription("5 entries will use “snack”. Renaming and merging can't be undone.")
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await tagsOf(repo)).toEqual(before)
    expect(await rows()).toEqual(['jajan · 4 entries', 'snack · 2 entries', 'kopi · 1 entry'])

    // Confirm: merged.
    await openMenuItem(user, 'jajan', 'Rename')
    input = screen.getByRole('textbox', { name: 'Name' })
    await user.clear(input)
    await user.type(input, 'snack')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    confirm = await screen.findByRole('alertdialog', { name: 'Merge “jajan” into “snack”?' })
    await user.click(within(confirm).getByRole('button', { name: 'Merge' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Tag renamed on 4 entries')
    await waitFor(async () => expect(await rows()).toEqual(['snack · 5 entries', 'kopi · 1 entry']))
    const after = await tagsOf(repo)
    expect(after[ids.both!]).toEqual(['snack'])
    expect(after[ids.jajanKopi]).toEqual(['snack', 'kopi'])
    expect(Object.values(after).flat()).not.toContain('jajan')
  })

  it('removes a tag from every entry after confirming, keeping the entries and marking them dirty', async () => {
    const user = userEvent.setup()
    const { db, repo, ids } = await renderTags()
    // As if just synced, so only the entries the removal touches become dirty.
    await db.wallets.toCollection().modify({ dirty: 0 })
    await db.entries.toCollection().modify({ dirty: 0 })

    await openMenuItem(user, 'snack', 'Delete')
    const confirm = screen.getByRole('alertdialog', { name: 'Remove “snack” from 1 entry?' })
    expect(confirm).toHaveAccessibleDescription('The entries stay; only the tag is removed.')
    await user.click(within(confirm).getByRole('button', { name: 'Remove tag' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Tag removed from 1 entry')
    await waitFor(async () => expect(await rows()).toEqual(['jajan · 3 entries', 'kopi · 1 entry']))

    const stored = await db.entries.toArray()
    expect(stored).toHaveLength(4)
    expect(stored.every((e) => !e.deleted)).toBe(true)
    expect(stored.flatMap((e) => e.tags)).not.toContain('snack')
    expect(Object.fromEntries(stored.map((e) => [e.id, e.dirty]))).toEqual({
      [ids.jajan1]: 0,
      [ids.jajan2]: 0,
      [ids.snack]: 1,
      [ids.jajanKopi]: 0,
    })
    expect(await repo.pendingCount()).toBe(1)
  })

  it('cannot save a name that is only spaces', async () => {
    const user = userEvent.setup()
    await renderTags()

    await openMenuItem(user, 'jajan', 'Rename')
    const dialog = screen.getByRole('dialog', { name: 'Rename “jajan”' })
    const input = within(dialog).getByRole('textbox', { name: 'Name' })
    await user.clear(input)
    await user.type(input, '   ')

    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription('Use 1 to 32 characters.')
  })

  it('opens History filtered to the tag from View entries', async () => {
    const user = userEvent.setup()
    const { router } = await renderTags()

    await openMenuItem(user, 'kopi', 'View entries')

    expect(await screen.findByTestId('route:/history')).toBeInTheDocument()
    expect(router.state.location.search).toEqual({ tags: ['kopi'] })
  })

  it('closes the menu on Escape and gives focus back to its button', async () => {
    const user = userEvent.setup()
    await renderTags()

    const button = await screen.findByRole('button', { name: 'Actions for jajan' })
    await user.click(button)
    expect(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('menuitem', { name: 'View entries' })).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(button).toHaveFocus()
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })
})
