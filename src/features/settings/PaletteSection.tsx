import { CheckIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { paletteColors } from '#/lib/settings/theme'
import { PRESETS, builtInColors, isPaletteId } from '#/lib/theme/palettes'
import type { PaletteColors, PaletteId, PalettePair } from '#/lib/theme/palettes'
import { Card } from '#/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { CustomPaletteEditor } from './CustomPaletteEditor'
import { SettingsSection } from './SettingsSection'

interface PaletteOption {
  id: PaletteId
  name: string
  /** The light and dark variant names, or a short description. */
  note: string
  colors: PalettePair
}

/**
 * The Palette setting: Default, the preset themes and Custom as a grid of
 * radio tiles, each previewing its light (left) and dark (right) colours.
 * Choosing Custom the first time starts it from the palette in use; its editor
 * opens below the grid.
 */
export function PaletteSection({ id }: { id: string }) {
  const { m } = useI18n()
  const { palette, customPalette } = useDeviceSettings()

  const options: PaletteOption[] = [
    { id: 'default', name: m.settings.paletteDefault, note: m.appName, colors: builtInColors('default') },
    ...PRESETS.map((p) => ({
      id: p.id,
      name: p.name,
      note: `${p.light.name} · ${p.dark.name}`,
      colors: builtInColors(p.id),
    })),
    {
      id: 'custom',
      name: m.settings.paletteCustom,
      note: m.settings.paletteCustomNote,
      colors: customPalette ?? paletteColors(palette, null),
    },
  ]

  function choose(next: string) {
    if (!isPaletteId(next)) return // Radix sends '' when the chosen tile is pressed again.
    if (next === 'custom' && !customPalette) {
      deviceSettings.update({ palette: 'custom', customPalette: paletteColors(palette, null) })
    } else {
      deviceSettings.update({ palette: next })
    }
  }

  return (
    <SettingsSection id={id} title={m.settings.palette}>
      <Card className="gap-0 p-2.5">
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          aria-labelledby={id}
          value={palette}
          onValueChange={choose}
          className="grid w-full grid-cols-2 items-stretch gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3"
        >
          {options.map((option) => (
            <ToggleGroupItem
              key={option.id}
              value={option.id}
              aria-label={`${option.name} (${option.note})`}
              className="h-auto w-full min-w-0 shrink flex-col items-stretch gap-1.5 p-1.5 text-left font-normal whitespace-normal data-[state=on]:border-foreground data-[state=on]:bg-card data-[state=on]:ring-1 data-[state=on]:ring-foreground"
            >
              <span aria-hidden="true" className="flex h-9 overflow-hidden rounded-sm border border-border">
                <Swatch colors={option.colors.light} />
                <Swatch colors={option.colors.dark} />
              </span>
              <span className="flex min-w-0 items-start gap-1 px-0.5">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-foreground">{option.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{option.note}</span>
                </span>
                {option.id === palette && <CheckIcon className="mt-0.5 size-4 flex-none text-foreground" aria-hidden="true" />}
              </span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Card>
      {palette === 'custom' && <CustomPaletteEditor colors={paletteColors('custom', customPalette)} />}
    </SettingsSection>
  )
}

/** One mode of a palette in miniature: text on a card, then accent, income and expense dots. */
function Swatch({ colors }: { colors: PaletteColors }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1 px-1.5" style={{ backgroundColor: colors.background }}>
      <span
        className="grid h-5 flex-none place-items-center rounded-[3px] px-1 text-[11px] leading-none font-semibold"
        style={{ backgroundColor: colors.surface, color: colors.foreground }}
      >
        Aa
      </span>
      <span className="size-2 flex-none rounded-full" style={{ backgroundColor: colors.primary }} />
      <span className="size-2 flex-none rounded-full" style={{ backgroundColor: colors.income }} />
      <span className="size-2 flex-none rounded-full" style={{ backgroundColor: colors.expense }} />
    </span>
  )
}
