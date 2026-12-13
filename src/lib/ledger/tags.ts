import { compareStrings } from './compare'
import type { Entry } from './types'

export const MAX_TAG_LENGTH = 32

/**
 * "  #Food  Court " → "food court": trims, lowercases, collapses inner
 * whitespace to one space and strips leading `#`. Returns null when nothing is
 * left or the tag is longer than 32 characters.
 */
export function normalizeTag(raw: string): string | null {
  const tag = raw
    .normalize('NFC')
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
  if (tag === '' || Array.from(tag).length > MAX_TAG_LENGTH) return null
  return tag
}

/** Normalizes each tag, drops the invalid ones and removes duplicates, keeping first-seen order. */
export function normalizeTags(raw: readonly string[]): string[] {
  const tags = new Set<string>()
  for (const candidate of raw) {
    const tag = normalizeTag(candidate)
    if (tag !== null) tags.add(tag)
  }
  return [...tags]
}

/** How many non-deleted entries carry each tag, most used first, then by tag. */
export function collectTags(entries: readonly Entry[]): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>()
  for (const entry of entries) {
    if (entry.deleted) continue
    for (const tag of entry.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || compareStrings(a.tag, b.tag))
}
