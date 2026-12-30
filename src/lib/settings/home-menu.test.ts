import { describe, expect, it } from 'vitest'
import { DEFAULT_HOME_MENU, moveMenuItem, parseHomeMenu } from './home-menu'

describe('parseHomeMenu', () => {
  it('keeps known shortcuts once each, in their stored order', () => {
    expect(parseHomeMenu(['tags', 'wallets', 'nope', 7, 'tags'])).toEqual(['tags', 'wallets'])
  })

  it('keeps an emptied menu empty, and falls back to the default for anything but a list', () => {
    expect(parseHomeMenu([])).toEqual([])
    expect(parseHomeMenu(undefined)).toBe(DEFAULT_HOME_MENU)
    expect(parseHomeMenu('wallets')).toBe(DEFAULT_HOME_MENU)
  })
})

describe('moveMenuItem', () => {
  it('moves one place up or down, and stops at the ends', () => {
    const menu = ['wallets', 'gold', 'tags'] as const
    expect(moveMenuItem(menu, 'tags', -1)).toEqual(['wallets', 'tags', 'gold'])
    expect(moveMenuItem(menu, 'wallets', 1)).toEqual(['gold', 'wallets', 'tags'])
    expect(moveMenuItem(menu, 'wallets', -1)).toBe(menu)
    expect(moveMenuItem(menu, 'tags', 1)).toBe(menu)
    expect(moveMenuItem(menu, 'backup', 1)).toBe(menu)
  })
})
