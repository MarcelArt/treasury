import { describe, expect, it } from 'vitest'
import { fromLocalInputValue, localDayKey, toLocalInputValue } from './occurred-at'

// vitest.config.ts runs every test with TZ=Asia/Jakarta (UTC+7).
describe('occurred-at', () => {
  it('runs in Asia/Jakarta', () => {
    expect(new Date('2026-12-12T00:00:00.000Z').getTimezoneOffset()).toBe(-420)
  })

  it('turns a stored time into a local datetime-local value', () => {
    expect(toLocalInputValue('2026-12-12T03:04:00.000Z')).toBe('2026-12-12T10:04')
    expect(toLocalInputValue('2026-12-11T20:30:59.999Z')).toBe('2026-12-12T03:30')
  })

  it('turns a datetime-local value into a stored time', () => {
    expect(fromLocalInputValue('2026-12-12T10:04')).toBe('2026-12-12T03:04:00.000Z')
    expect(fromLocalInputValue('2026-12-01T08:30')).toBe('2026-12-01T01:30:00.000Z')
    expect(fromLocalInputValue('2026-12-12T10:04:30')).toBe('2026-12-12T03:04:30.000Z')
  })

  it('returns null for an empty or malformed value', () => {
    expect(fromLocalInputValue('')).toBeNull()
    expect(fromLocalInputValue('2026-12-12')).toBeNull()
    expect(fromLocalInputValue('not a date')).toBeNull()
  })

  it('round-trips to the minute', () => {
    const iso = '2026-07-04T17:45:31.250Z'
    expect(fromLocalInputValue(toLocalInputValue(iso))).toBe('2026-07-04T17:45:00.000Z')
  })

  it('keys a stored time by its local day', () => {
    expect(localDayKey('2026-12-11T17:00:00.000Z')).toBe('2026-12-12')
    expect(localDayKey('2026-12-11T16:59:00.000Z')).toBe('2026-12-11')
  })
})
