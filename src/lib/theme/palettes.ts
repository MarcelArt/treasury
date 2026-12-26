/**
 * Colour palettes for the Theme setting. A palette is eight base colours per
 * mode; `tokens.ts` derives every CSS variable from them. The Default palette
 * is Treasury's own (DESIGN.md) and keeps its hand-tuned tokens in styles.css;
 * its base colours here only feed the picker swatches and seed a custom palette.
 *
 * Presets follow each theme's published palette: `background` is the page (the
 * theme's sidebar/mantle shade), `surface` its editor background for cards,
 * `primary` a signature accent that is neither green nor red, and `income` /
 * `expense` its green / red. Text colours that miss 4.5:1 are corrected when
 * tokens are derived, not here.
 */

export interface PaletteColors {
  /** Page background. */
  background: string
  /** Cards, popovers and dialogs. */
  surface: string
  /** Body text. */
  foreground: string
  /** Secondary text. */
  muted: string
  border: string
  /** Commit actions (Add entry, Save). */
  primary: string
  income: string
  expense: string
}

export const COLOR_ROLES = [
  'background',
  'surface',
  'foreground',
  'muted',
  'border',
  'primary',
  'income',
  'expense',
] as const satisfies readonly (keyof PaletteColors)[]

export type ColorRole = (typeof COLOR_ROLES)[number]

export interface PaletteVariant {
  name: string
  colors: PaletteColors
}

/** A palette's light and dark colours, as stored for the Custom palette. */
export interface PalettePair {
  light: PaletteColors
  dark: PaletteColors
}

const v = (
  name: string,
  background: string,
  surface: string,
  foreground: string,
  muted: string,
  border: string,
  primary: string,
  income: string,
  expense: string,
): PaletteVariant => ({ name, colors: { background, surface, foreground, muted, border, primary, income, expense } })

/** Treasury's warm stone / charcoal with mustard, sage and terracotta (styles.css, as sRGB). */
export const DEFAULT_PALETTE = {
  light: v('Light', '#f2f0ec', '#fcfbf9', '#161310', '#4e4a45', '#d2cfca', '#e6b642', '#1a582d', '#902a19'),
  dark: v('Dark', '#141210', '#1d1a17', '#eeebe5', '#afaaa3', '#34312e', '#e2b33f', '#8ecc9e', '#f19b83'),
} as const satisfies { light: PaletteVariant; dark: PaletteVariant }

export const PRESETS = [
  { id: 'catppuccin', name: 'Catppuccin',
    light: v('Latte', '#e6e9ef', '#eff1f5', '#4c4f69', '#6c6f85', '#ccd0da', '#8839ef', '#40a02b', '#d20f39'),
    dark: v('Mocha', '#181825', '#1e1e2e', '#cdd6f4', '#a6adc8', '#313244', '#cba6f7', '#a6e3a1', '#f38ba8') },
  { id: 'rose-pine', name: 'Rosé Pine',
    light: v('Dawn', '#faf4ed', '#fffaf3', '#575279', '#797593', '#dfdad9', '#907aa9', '#286983', '#b4637a'),
    dark: v('Main', '#191724', '#1f1d2e', '#e0def4', '#908caa', '#403d52', '#c4a7e7', '#9ccfd8', '#eb6f92') },
  { id: 'tokyo-night', name: 'Tokyo Night',
    light: v('Day', '#d0d5e3', '#e1e2e7', '#3760bf', '#6172b0', '#a8aecb', '#2e7de9', '#587539', '#f52a65'),
    dark: v('Night', '#16161e', '#1a1b26', '#c0caf5', '#a9b1d6', '#292e42', '#7aa2f7', '#9ece6a', '#f7768e') },
  { id: 'gruvbox', name: 'Gruvbox',
    light: v('Light', '#f2e5bc', '#fbf1c7', '#3c3836', '#665c54', '#d5c4a1', '#b57614', '#79740e', '#9d0006'),
    dark: v('Dark', '#1d2021', '#282828', '#ebdbb2', '#a89984', '#3c3836', '#fabd2f', '#b8bb26', '#fb4934') },
  { id: 'everforest', name: 'Everforest',
    light: v('Light', '#f4f0d9', '#fdf6e3', '#5c6a72', '#829181', '#e0dcc7', '#dfa000', '#8da101', '#f85552'),
    dark: v('Dark', '#232a2e', '#2d353b', '#d3c6aa', '#9da9a0', '#475258', '#dbbc7f', '#a7c080', '#e67e80') },
  { id: 'kanagawa', name: 'Kanagawa',
    light: v('Lotus', '#e5ddb0', '#f2ecbc', '#545464', '#716e61', '#d5cea3', '#4d699b', '#6f894e', '#c84053'),
    dark: v('Wave', '#16161d', '#1f1f28', '#dcd7ba', '#727169', '#363646', '#7e9cd8', '#98bb6c', '#e46876') },
  { id: 'solarized', name: 'Solarized',
    light: v('Light', '#eee8d5', '#fdf6e3', '#586e75', '#657b83', '#ddd6c1', '#268bd2', '#859900', '#dc322f'),
    dark: v('Dark', '#002b36', '#073642', '#93a1a1', '#839496', '#174652', '#268bd2', '#859900', '#dc322f') },
  { id: 'dracula', name: 'Dracula',
    light: v('Alucard', '#f5f1de', '#fffbeb', '#1f1f1f', '#635d97', '#cfcfde', '#644ac9', '#14710a', '#cb3a2a'),
    dark: v('Dracula', '#21222c', '#282a36', '#f8f8f2', '#6272a4', '#44475a', '#bd93f9', '#50fa7b', '#ff5555') },
  { id: 'one', name: 'One',
    light: v('One Light', '#eaeaeb', '#fafafa', '#383a42', '#696c77', '#dbdbdc', '#4078f2', '#50a14f', '#e45649'),
    dark: v('One Dark', '#21252b', '#282c34', '#abb2bf', '#7f848e', '#3e4451', '#61afef', '#98c379', '#e06c75') },
  { id: 'github', name: 'GitHub',
    light: v('Light', '#f6f8fa', '#ffffff', '#1f2328', '#59636e', '#d1d9e0', '#0969da', '#1a7f37', '#cf222e'),
    dark: v('Dark', '#0d1117', '#161b22', '#e6edf3', '#9198a1', '#30363d', '#4493f8', '#3fb950', '#f85149') },
  { id: 'ayu', name: 'Ayu',
    light: v('Light', '#f3f4f5', '#fcfcfc', '#5c6166', '#8a9199', '#dfe2e5', '#ffaa33', '#86b300', '#e65050'),
    dark: v('Dark', '#0b0e14', '#131721', '#bfbdb6', '#565b66', '#232834', '#e6b450', '#aad94c', '#f07178') },
  { id: 'night-owl', name: 'Night Owl',
    light: v('Light Owl', '#f0f0f0', '#fbfbfb', '#403f53', '#989fb1', '#d9d9d9', '#4876d6', '#08916a', '#de3d3b'),
    dark: v('Night Owl', '#01111d', '#011627', '#d6deeb', '#5f7e97', '#1d3b53', '#82aaff', '#addb67', '#ef5350') },
  { id: 'nightfox', name: 'Nightfox',
    light: v('Dayfox', '#e4dcd4', '#f6f2ee', '#3d2b5a', '#837a72', '#d3c7bb', '#2848a9', '#396847', '#a5222f'),
    dark: v('Nightfox', '#131a24', '#192330', '#cdcecf', '#738091', '#29394f', '#719cd6', '#81b29a', '#c94f6d') },
  { id: 'duskfox', name: 'Duskfox',
    light: v('Dawnfox', '#ebe5df', '#faf4ed', '#575279', '#9893a5', '#d8d0cc', '#907aa9', '#618774', '#b4637a'),
    dark: v('Duskfox', '#191726', '#232136', '#e0def4', '#817c9c', '#373354', '#c4a7e7', '#a3be8c', '#eb6f92') },
  { id: 'monokai-pro', name: 'Monokai Pro',
    light: v('Light', '#ede7e5', '#faf4f2', '#29242a', '#706b6e', '#d3cdcc', '#cc7a0a', '#269d69', '#e14775'),
    dark: v('Dark', '#221f22', '#2d2a2e', '#fcfcfa', '#939293', '#403e41', '#ffd866', '#a9dc76', '#ff6188') },
  { id: 'material', name: 'Material',
    light: v('Lighter', '#eeeeee', '#fafafa', '#546e7a', '#94a7b0', '#d3e1e8', '#6182b8', '#91b859', '#e53935'),
    dark: v('Ocean', '#090b10', '#0f111a', '#a6accd', '#717cb4', '#1f2233', '#82aaff', '#c3e88d', '#f07178') },
  { id: 'flexoki', name: 'Flexoki',
    light: v('Light', '#f2f0e5', '#fffcf0', '#100f0f', '#6f6e69', '#dad8ce', '#24837b', '#66800b', '#af3029'),
    dark: v('Dark', '#100f0f', '#1c1b1a', '#cecdc3', '#878580', '#343331', '#3aa99f', '#879a39', '#d14d41') },
  { id: 'iceberg', name: 'Iceberg',
    light: v('Light', '#dcdfe7', '#e8e9ec', '#33374c', '#8389a3', '#c9cdd7', '#2d539e', '#668e3d', '#cc517a'),
    dark: v('Dark', '#0f1117', '#161821', '#c6c8d1', '#6b7089', '#272c42', '#84a0c6', '#b4be82', '#e27878') },
  { id: 'vitesse', name: 'Vitesse',
    light: v('Light', '#f7f7f7', '#ffffff', '#393a34', '#a0ada0', '#e7e7e7', '#296aa3', '#1e754f', '#ab5959'),
    dark: v('Dark', '#121212', '#181818', '#dbd7ca', '#758575', '#252525', '#6394bf', '#4d9375', '#cb7676') },
  { id: 'tomorrow', name: 'Tomorrow',
    light: v('Tomorrow', '#efefef', '#ffffff', '#4d4d4c', '#8e908c', '#d6d6d6', '#4271ae', '#718c00', '#c82829'),
    dark: v('Tomorrow Night', '#1d1f21', '#282a2e', '#c5c8c6', '#969896', '#373b41', '#81a2be', '#b5bd68', '#cc6666') },
  { id: 'selenized', name: 'Selenized',
    light: v('Light', '#ece3cc', '#fbf3db', '#53676d', '#909995', '#d5cdb6', '#0072d4', '#489100', '#d2212d'),
    dark: v('Dark', '#103c48', '#184956', '#adbcbc', '#72898f', '#2d5b69', '#4695f7', '#75b938', '#fa5750') },
  { id: 'melange', name: 'Melange',
    light: v('Light', '#e9e1db', '#f1f1f1', '#54433a', '#a98a78', '#d9d3ce', '#a06d00', '#3a684a', '#bf0021'),
    dark: v('Dark', '#292522', '#34302c', '#ece1d7', '#c1a78e', '#403a36', '#ebc06d', '#85b695', '#d47766') },
  { id: 'papercolor', name: 'PaperColor',
    light: v('Light', '#e4e4e4', '#eeeeee', '#444444', '#878787', '#d0d0d0', '#005faf', '#008700', '#d70000'),
    dark: v('Dark', '#1c1c1c', '#262626', '#d0d0d0', '#808080', '#3a3a3a', '#5fafd7', '#5faf00', '#af005f') },
  { id: 'modus', name: 'Modus',
    light: v('Operandi', '#f2f2f2', '#ffffff', '#000000', '#595959', '#c4c4c4', '#0031a9', '#006800', '#a60000'),
    dark: v('Vivendi', '#000000', '#1e1e1e', '#ffffff', '#989898', '#303030', '#2fafff', '#44bc44', '#ff5f59') },
] as const satisfies readonly { id: string; name: string; light: PaletteVariant; dark: PaletteVariant }[]

export type PresetId = (typeof PRESETS)[number]['id']
export type PaletteId = 'default' | PresetId | 'custom'

export const PALETTE_IDS: readonly PaletteId[] = ['default', ...PRESETS.map((p) => p.id), 'custom']

export function isPaletteId(value: unknown): value is PaletteId {
  return PALETTE_IDS.includes(value as PaletteId)
}

/** The light and dark colours of a built-in palette (Default or a preset). */
export function builtInColors(id: 'default' | PresetId): PalettePair {
  const palette = id === 'default' ? DEFAULT_PALETTE : PRESETS.find((p) => p.id === id)!
  return { light: palette.light.colors, dark: palette.dark.colors }
}
