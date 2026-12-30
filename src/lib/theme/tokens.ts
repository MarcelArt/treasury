import { ensureContrast, lightness, mix, readableOn, shiftLightness } from './color'
import type { PaletteColors, PalettePair } from './palettes'

/** Every colour variable styles.css defines, without the leading `--`. */
export const TOKEN_NAMES = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'destructive-foreground',
  'border',
  'input',
  'ring',
  'income',
  'expense',
  'income-muted',
  'transfer-muted',
  'expense-muted',
  'folio',
  'folio-card',
  'folio-foreground',
  'folio-muted',
  'folio-border',
  'band',
  'band-foreground',
  'band-muted',
  'band-income',
  'band-expense',
] as const

export type TokenName = (typeof TOKEN_NAMES)[number]
export type Tokens = Record<TokenName, string>

/** Text meets 4.5:1 on every surface it sits on (PRODUCT.md). */
const TEXT_CONTRAST = 4.5

/** A little above 4.5:1, since the fills in styles.css shift slightly when the ink is corrected. */
const BAND_CONTRAST = 4.8

/**
 * The band behind headers, the side rail and the bottom bar: the palette's
 * darkest shade with a trace of its accent, so each palette keeps its own
 * character. In the dark theme it sits below the page instead of matching it.
 */
export function bandColor(darkColors: PaletteColors, mode: 'light' | 'dark'): string {
  const tinted = mix(darkColors.background, darkColors.primary, 0.07)
  return mode === 'dark' ? shiftLightness(tinted, -0.06) : tinted
}

/** The fills `[data-surface=band]` mixes in styles.css: band, card, muted and accent. */
export function bandFills(band: string, ink: string): string[] {
  return [band, ...[0.06, 0.09, 0.12].map((t) => mix(band, ink, t))]
}

/**
 * The full token set for one mode, the way DESIGN.md builds Treasury's own:
 * neutrals stepped from the background toward the text, tinted badge fills,
 * and text colours nudged (hue kept) until they reach 4.5:1. The sign-in
 * folio and the band are always dark, so they come from the palette's dark colours.
 */
export function deriveTokens(c: PaletteColors, darkColors: PaletteColors, mode: 'light' | 'dark'): Tokens {
  const dark = mode === 'dark'
  const { background: bg, surface } = c

  const secondary = mix(bg, c.foreground, dark ? 0.09 : 0.045)
  const accent = mix(bg, c.foreground, dark ? 0.11 : 0.055)
  const popover = dark ? mix(surface, c.foreground, 0.03) : surface
  const surfaces = [bg, surface, popover, secondary, accent]

  const fg = ensureContrast(c.foreground, surfaces, TEXT_CONTRAST)
  const incomeMuted = mix(bg, c.income, dark ? 0.18 : 0.13)
  const expenseMuted = mix(bg, c.expense, dark ? 0.18 : 0.13)
  const expense = ensureContrast(c.expense, [...surfaces, expenseMuted], TEXT_CONTRAST)
  const [lightText, darkText] = lightness(bg) > lightness(fg) ? [bg, fg] : [fg, bg]

  const folioBg = darkColors.background
  const folioCard = darkColors.surface
  const folioShift = dark ? -0.035 : 0
  const folio = shiftLightness(folioBg, folioShift)
  const folioSurface = shiftLightness(folioCard, folioShift)
  const band = bandColor(darkColors, mode)
  const fills = bandFills(band, darkColors.foreground)
  const bandExpenseMuted = mix(band, darkColors.expense, 0.16)

  return {
    background: bg,
    foreground: fg,
    card: surface,
    'card-foreground': fg,
    popover,
    'popover-foreground': fg,
    primary: c.primary,
    'primary-foreground': readableOn(c.primary, [darkText, lightText]),
    secondary,
    'secondary-foreground': fg,
    muted: secondary,
    'muted-foreground': ensureContrast(c.muted, surfaces, TEXT_CONTRAST),
    accent,
    'accent-foreground': fg,
    destructive: expense,
    'destructive-foreground': readableOn(expense, [lightText, darkText]),
    border: c.border,
    input: mix(c.border, fg, 0.08),
    ring: mix(fg, bg, 0.15),
    income: ensureContrast(c.income, [...surfaces, incomeMuted], TEXT_CONTRAST),
    expense,
    'income-muted': incomeMuted,
    'transfer-muted': mix(bg, c.primary, dark ? 0.16 : 0.14),
    'expense-muted': expenseMuted,
    folio,
    'folio-card': folioSurface,
    'folio-foreground': ensureContrast(darkColors.foreground, [folio, folioSurface], TEXT_CONTRAST),
    'folio-muted': ensureContrast(darkColors.muted, [folio, folioSurface], TEXT_CONTRAST),
    'folio-border': shiftLightness(darkColors.border, folioShift),
    band,
    'band-foreground': ensureContrast(darkColors.foreground, fills, BAND_CONTRAST),
    'band-muted': ensureContrast(darkColors.muted, fills, BAND_CONTRAST),
    'band-income': ensureContrast(darkColors.income, fills, BAND_CONTRAST),
    'band-expense': ensureContrast(darkColors.expense, [...fills, bandExpenseMuted], BAND_CONTRAST),
  }
}

function block(selector: string, colors: PaletteColors, tokens: Tokens): string {
  const scheme = lightness(colors.background) < 0.5 ? 'dark' : 'light'
  const vars = TOKEN_NAMES.map((name) => `--${name}:${tokens[name]}`).join(';')
  return `${selector}{color-scheme:${scheme};${vars}}`
}

/**
 * A stylesheet that overrides styles.css's tokens while `<html>` carries
 * `data-palette="<id>"`: one rule for light, one (more specific) for dark.
 * Values are validated hex colours, so the text is safe to inject.
 */
export function paletteCss(id: string, { light, dark }: PalettePair): string {
  const root = `:root[data-palette="${id}"]`
  return [
    block(root, light, deriveTokens(light, dark, 'light')),
    block(`${root}[data-theme=dark]`, dark, deriveTokens(dark, dark, 'dark')),
  ].join('\n')
}
