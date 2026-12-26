/**
 * Small colour toolkit for palettes: hex parsing, OKLab/OKLCH mixing and
 * lightness shifts, and WCAG 2.1 contrast. Every function takes and returns
 * `#rrggbb` strings; results are clipped into sRGB.
 */

type Rgb = readonly [number, number, number]
type Lab = readonly [number, number, number]

const HEX6 = /^#[0-9a-f]{6}$/i

/** `rgb` or `rrggbb`, with or without `#`, in any case, as lowercase `#rrggbb`; else null. */
export function normalizeHex(value: string): string | null {
  const digits = value.trim().replace(/^#/, '').toLowerCase()
  if (/^[0-9a-f]{6}$/.test(digits)) return `#${digits}`
  if (/^[0-9a-f]{3}$/.test(digits)) return `#${[...digits].map((c) => c + c).join('')}`
  return null
}

export function isHex(value: unknown): value is string {
  return typeof value === 'string' && HEX6.test(value)
}

function toRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function toHex([r, g, b]: Rgb): string {
  const byte = (c: number) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')
  return `#${byte(r)}${byte(g)}${byte(b)}`
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055)

function rgbToLab(rgb: Rgb): Lab {
  const [r, g, b] = rgb.map(toLinear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function labToRgb([L, a, b]: Lab): Rgb {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    toGamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toGamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toGamma(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ]
}

/** `oklch(L C H)` (L 0–1, C, H in degrees) as the nearest sRGB hex. */
export function oklchToHex(L: number, C: number, H: number): string {
  const h = (H * Math.PI) / 180
  return toHex(labToRgb([L, C * Math.cos(h), C * Math.sin(h)]))
}

/** OKLab lightness, 0 (black) to 1 (white). */
export function lightness(hex: string): number {
  return rgbToLab(toRgb(hex))[0]
}

/** `t` of the way from `a` to `b`, mixed in OKLab. */
export function mix(a: string, b: string, t: number): string {
  const x = rgbToLab(toRgb(a))
  const y = rgbToLab(toRgb(b))
  return toHex(labToRgb([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]))
}

/** Same hue and chroma at lightness `L` (0–1). */
function withLightness(hex: string, L: number): string {
  const [, a, b] = rgbToLab(toRgb(hex))
  return toHex(labToRgb([Math.min(1, Math.max(0, L)), a, b]))
}

/** Moves OKLab lightness by `delta` (negative darkens). */
export function shiftLightness(hex: string, delta: number): string {
  return withLightness(hex, lightness(hex) + delta)
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map(toLinear)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG 2.1 contrast ratio, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function minContrast(color: string, backgrounds: readonly string[]): number {
  return Math.min(...backgrounds.map((bg) => contrast(color, bg)))
}

/**
 * `color`, darkened on light backgrounds or lightened on dark ones (hue kept)
 * just enough to reach `target` contrast against every background. Unchanged
 * when it already does; black or white when nothing in between does.
 */
export function ensureContrast(color: string, backgrounds: readonly string[], target: number): string {
  if (minContrast(color, backgrounds) >= target) return color
  const darken = minContrast(withLightness(color, 0), backgrounds) >= minContrast(withLightness(color, 1), backgrounds)
  const end = darken ? 0 : 1
  if (minContrast(withLightness(color, end), backgrounds) < target) return darken ? '#000000' : '#ffffff'
  // `lo` never reaches the target, `hi` always does; close in on the boundary.
  let lo = lightness(color)
  let hi = end
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (minContrast(withLightness(color, mid), backgrounds) >= target) hi = mid
    else lo = mid
  }
  return withLightness(color, hi)
}

/** Whichever candidate reads better on `background`, pushed to `target` contrast if needed. */
export function readableOn(background: string, candidates: readonly string[], target = 4.5): string {
  const best = candidates.reduce((a, b) => (contrast(b, background) > contrast(a, background) ? b : a))
  return ensureContrast(best, [background], target)
}
