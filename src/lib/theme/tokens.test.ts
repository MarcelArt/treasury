import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { contrast, isHex } from './color'
import { COLOR_ROLES, DEFAULT_PALETTE, PALETTE_IDS, PRESETS, builtInColors } from './palettes'
import { TOKEN_NAMES, bandFills, deriveTokens, paletteCss } from './tokens'
import type { Tokens } from './tokens'

/** Colour variables (not radius, safe areas or durations) in styles.css's `:root` block. */
function colorVariablesInStyles(): string[] {
  const css = readFileSync('src/styles.css', 'utf8')
  const root = /:root\s*\{([^}]*)\}/.exec(css)![1]
  return [...root.matchAll(/--([a-z-]+):\s*oklch/g)].map((m) => m[1])
}

/** Each text token and the fills it is drawn on. */
function textPairs(t: Tokens): Array<[string, string, string]> {
  const neutrals = [t.background, t.card, t.popover, t.secondary, t.accent]
  return [
    ...neutrals.map((bg): [string, string, string] => ['foreground', t.foreground, bg]),
    ...neutrals.map((bg): [string, string, string] => ['muted-foreground', t['muted-foreground'], bg]),
    ...[...neutrals, t['income-muted']].map((bg): [string, string, string] => ['income', t.income, bg]),
    ...[...neutrals, t['expense-muted']].map((bg): [string, string, string] => ['expense', t.expense, bg]),
    ['primary-foreground', t['primary-foreground'], t.primary],
    ['destructive-foreground', t['destructive-foreground'], t.destructive],
    ['folio-foreground', t['folio-foreground'], t.folio],
    ['folio-muted', t['folio-muted'], t['folio-card']],
    ...bandPairs(t),
  ]
}

/** The charcoal chrome: its text on the band itself, and on its hover and selected fills. */
function bandPairs(t: Tokens): Array<[string, string, string]> {
  const names = ['band-foreground', 'band-muted', 'band-income', 'band-expense'] as const
  return bandFills(t.band, t['band-foreground']).flatMap((bg) => names.map((name): [string, string, string] => [name, t[name], bg]))
}

describe('palettes', () => {
  it('lists Default, the 24 presets in order, then Custom, with unique ids', () => {
    expect(PRESETS).toHaveLength(24)
    expect(PALETTE_IDS[0]).toBe('default')
    expect(PALETTE_IDS.at(-1)).toBe('custom')
    expect(new Set(PALETTE_IDS).size).toBe(PALETTE_IDS.length)
    expect(PRESETS.map((p) => `${p.name}: ${p.light.name} / ${p.dark.name}`).slice(0, 3)).toEqual([
      'Catppuccin: Latte / Mocha',
      'Rosé Pine: Dawn / Main',
      'Tokyo Night: Day / Night',
    ])
  })

  it('gives every variant all eight colours as lowercase #rrggbb', () => {
    for (const p of [{ id: 'default', ...DEFAULT_PALETTE }, ...PRESETS]) {
      for (const mode of ['light', 'dark'] as const) {
        for (const role of COLOR_ROLES) {
          const value = p[mode].colors[role]
          expect(isHex(value) && value === value.toLowerCase(), `${p.id} ${mode} ${role}: ${value}`).toBe(true)
        }
      }
    }
  })
})

describe('deriveTokens', () => {
  it('sets every colour variable styles.css defines', () => {
    expect([...TOKEN_NAMES].sort()).toEqual(colorVariablesInStyles().sort())
  })

  it.each(PRESETS.flatMap((p) => (['light', 'dark'] as const).map((mode) => [`${p.id} ${mode}`, p.id, mode] as const)))(
    '%s: every text colour reaches 4.5:1 on the fills it sits on',
    (_, id, mode) => {
      const colors = builtInColors(id)
      const tokens = deriveTokens(colors[mode], colors.dark, mode)
      for (const name of TOKEN_NAMES) expect(isHex(tokens[name]), name).toBe(true)
      for (const [name, text, bg] of textPairs(tokens)) {
        expect(contrast(text, bg), `${name} ${text} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    },
  )

  it('keeps a palette’s own colours where they already read', () => {
    const { dark } = builtInColors('catppuccin')
    const tokens = deriveTokens(dark, dark, 'dark')
    expect(tokens.background).toBe('#181825')
    expect(tokens.card).toBe('#1e1e2e')
    expect(tokens.foreground).toBe('#cdd6f4')
    expect(tokens.primary).toBe('#cba6f7')
    expect(tokens.income).toBe('#a6e3a1')
    expect(tokens.expense).toBe('#f38ba8')
  })
})

describe('paletteCss', () => {
  it('scopes a light rule and a more specific dark rule to the palette', () => {
    const css = paletteCss('gruvbox', builtInColors('gruvbox'))
    const [light, dark] = css.split('\n')
    expect(light).toMatch(/^:root\[data-palette="gruvbox"\]\{color-scheme:light;--background:#f2e5bc;/)
    expect(dark).toMatch(/^:root\[data-palette="gruvbox"\]\[data-theme=dark\]\{color-scheme:dark;--background:#1d2021;/)
    for (const name of TOKEN_NAMES) expect(light).toContain(`--${name}:#`)
  })

  it('derives the color-scheme from the background, whatever slot it is in', () => {
    const { dark } = builtInColors('dracula')
    expect(paletteCss('custom', { light: dark, dark })).toMatch(/^:root\[data-palette="custom"\]\{color-scheme:dark;/)
  })
})
