# 12 · Tags screen: rename, merge, delete

[← Plan index](00-README.md)

## Goal and dependencies

**Outcome:** the Tags screen, reached from Settings, lists every tag with how many entries use it. The person can **rename** a tag; renaming it to an existing tag **merges** the two, after confirmation. They can also **delete** a tag from all entries, after confirmation. Tags exist only as text on entries, so a tag with no entries disappears from the list.

**Prerequisites:** [10](10-history-and-filters.md), because "View entries" links to History's typed `tags` search parameter. That step brings in [08](08-entries.md).

**Ends when:** rename, merge and delete work from the UI and update every affected entry, and those entries are then marked as needing sync.

## Starting point

- `LedgerRepo.renameTag(from, to)` merges when `to` exists and returns the number of entries changed. `deleteTag(tag)` returns the same count. Both are in step 05 and tested there.
- `useTags()` returns `{ tag, count }[]`, sorted by count. `normalizeTag` comes from step 04.
- `SettingsScreen` (step 03) has Language and Theme sections; step 06 added Account.

Files:

| Path | Change |
|---|---|
| `src/features/tags/TagsScreen.tsx` | **new** |
| `src/features/tags/RenameTagDialog.tsx`, `DeleteTagDialog.tsx` | **new** |
| `src/routes/_app/tags.tsx` | **new** |
| `src/features/settings/SettingsScreen.tsx` | **modify**: a "Tags" row linking to `/tags` |
| `src/lib/i18n/messages.{en,id}.ts` | **modify**: `tags` section |

## Design

1. **List.** Each row shows the tag as a chip, its count ("12 entries"), and a menu with Rename, Delete and View entries. View entries links to `/history` with `tags: [tag]`. A filter box narrows the list. If there are no tags, the screen explains that tags are added while recording entries.

2. **Rename.** The dialog has one text field, prefilled with the current tag. It shows the normalized form live, e.g. "Saved as: `food court`".

```ts
// RenameTagDialog submit
const target = normalizeTag(text)
if (!target || target === from) return close()
const exists = tags.some((t) => t.tag === target)
if (exists && !confirmedMerge) return setStep('confirm-merge') // "Merge “jajan” into “snack”? 14 entries will use “snack”."
const changed = await repo.renameTag(from, target)
toast.show({ message: m.tags.renamed(changed) })
```

   Rename and merge have no undo, which is why the merge asks for confirmation.

3. **Delete.** The confirmation reads "Remove “jajan” from 14 entries? The entries stay; only the tag is removed." It then calls `repo.deleteTag(tag)` and shows a toast with the count.

## Tests

| File | Setup → action → expected |
|---|---|
| `src/features/tags/TagsScreen.test.tsx` (**new**; `renderApp` at `/tags`; entries tagged `['jajan']` ×2, `['snack']` ×1, `['jajan','kopi']` ×1) | (a) The list shows `jajan` 3, `snack` 1, `kopi` 1, in that order. (b) Rename `kopi` → `Coffee` → the snapshot entry has `['jajan','coffee']`, there is no merge prompt, and the toast says 1 entry. (c) Rename `jajan` → `snack` → the merge confirmation appears. Cancel → nothing changes. Confirm → `snack` count is 4, `jajan` is gone, and an entry that had both tags has `snack` once. (d) Delete `snack` → after confirming, no entry has `snack`, all entries still exist, and changed entries have `dirty: 1`. (e) Rename to `'   '` → Save is disabled. |

```bash
npm test
```

**Manual check:** Settings → Tags. Rename a tag, then open History filtered by the new name; all the renamed entries are there.

## Done when

1. Tags are listed with their usage counts and can be filtered.
2. Renaming updates every entry. Renaming to an existing tag asks before merging, and never leaves duplicate tags on an entry.
3. Deleting a tag removes it from every entry, after confirmation, and keeps the entries.
4. Changed entries are marked dirty for sync.
5. `npm test` and `npm run typecheck` pass.
