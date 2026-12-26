import { useId, useState } from 'react'
import { ChevronDownIcon, CopyIcon, MoonIcon, SunIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings } from '#/lib/settings/device-settings'
import { useResolvedTheme } from '#/lib/settings/theme'
import type { Theme } from '#/lib/settings/theme'
import { normalizeHex } from '#/lib/theme/color'
import { COLOR_ROLES, PRESETS, builtInColors } from '#/lib/theme/palettes'
import type { ColorRole, PalettePair } from '#/lib/theme/palettes'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Input } from '#/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'

/**
 * Edits the Custom palette's eight colours, one mode at a time. Changes apply
 * as they are made. It opens on the mode showing now and follows the theme
 * when that changes; "Copy colours from" replaces both modes with a built-in
 * palette's.
 */
export function CustomPaletteEditor({ colors }: { colors: PalettePair }) {
  const { m } = useI18n()
  const shown = useResolvedTheme()
  const [editing, setEditing] = useState<Theme>(shown)
  const [lastShown, setLastShown] = useState<Theme>(shown)
  if (shown !== lastShown) {
    setLastShown(shown)
    setEditing(shown)
  }
  const titleId = useId()

  function setColor(role: ColorRole, value: string) {
    deviceSettings.update({ customPalette: { ...colors, [editing]: { ...colors[editing], [role]: value } } })
  }

  const sources = [
    { id: 'default' as const, name: m.settings.paletteDefault },
    ...PRESETS.map((p) => ({ id: p.id, name: p.name })),
  ]

  return (
    <Card role="group" aria-labelledby={titleId} className="gap-3 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={titleId} className="text-sm font-semibold text-foreground">
          {m.settings.customColors}
        </h3>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <CopyIcon aria-hidden="true" />
              {m.settings.copyFrom}
              <ChevronDownIcon aria-hidden="true" className="text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-72">
            {sources.map((source) => (
              <DropdownMenuItem
                key={source.id}
                onSelect={() => deviceSettings.update({ customPalette: builtInColors(source.id) })}
              >
                {source.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ToggleGroup
        type="single"
        variant="outline"
        size="sm"
        className="w-full"
        value={editing}
        onValueChange={(next) => {
          if (next) setEditing(next as Theme)
        }}
      >
        <ToggleGroupItem value="light" className="flex-1 data-[state=on]:font-semibold">
          <SunIcon aria-hidden="true" />
          {m.settings.editLight}
        </ToggleGroupItem>
        <ToggleGroupItem value="dark" className="flex-1 data-[state=on]:font-semibold">
          <MoonIcon aria-hidden="true" />
          {m.settings.editDark}
        </ToggleGroupItem>
      </ToggleGroup>

      {editing !== shown && (
        <p className="text-xs text-muted-foreground">
          {editing === 'light' ? m.settings.editingLightHidden : m.settings.editingDarkHidden}
        </p>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {COLOR_ROLES.map((role) => (
          <ColorField
            key={`${editing}-${role}`}
            label={m.settings.colorRoles[role]}
            hexLabel={m.settings.hexCode}
            value={colors[editing][role]}
            onChange={(value) => setColor(role, value)}
          />
        ))}
      </div>

      <p className="text-xs text-muted-foreground">{m.settings.customHint}</p>
    </Card>
  )
}

/** A colour well plus a hex field; the hex field commits once it holds a whole colour. */
function ColorField({
  label,
  hexLabel,
  value,
  onChange,
}: {
  label: string
  hexLabel: string
  value: string
  onChange: (value: string) => void
}) {
  const id = useId()
  const [draft, setDraft] = useState(value)
  const [lastValue, setLastValue] = useState(value)
  if (value !== lastValue) {
    setLastValue(value)
    setDraft(value)
  }

  function commitDraft() {
    const hex = normalizeHex(draft)
    if (hex && hex !== value) onChange(hex)
    else setDraft(value)
  }

  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-md border border-border px-2 py-1.5">
      <input
        id={id}
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="touch-hit size-8 flex-none cursor-pointer rounded-sm border border-input bg-transparent p-0.5 [&::-moz-color-swatch]:rounded-[3px] [&::-moz-color-swatch]:border-none [&::-webkit-color-swatch]:rounded-[3px] [&::-webkit-color-swatch]:border-none [&::-webkit-color-swatch-wrapper]:p-0"
      />
      <label htmlFor={id} className="min-w-0 flex-1 truncate text-sm text-foreground">
        {label}
      </label>
      <Input
        aria-label={`${label}, ${hexLabel}`}
        value={draft}
        spellCheck={false}
        autoComplete="off"
        maxLength={7}
        onChange={(e) => {
          const next = e.target.value
          setDraft(next)
          // Commit only six digits while typing, so "#abc" on the way to "#abcdef" is not taken.
          const hex = next.trim().replace(/^#/, '').length === 6 ? normalizeHex(next) : null
          if (hex) onChange(hex)
        }}
        onBlur={commitDraft}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commitDraft()
        }}
        className="h-8 w-[6.5rem] flex-none font-mono text-xs md:h-8 md:text-xs"
      />
    </div>
  )
}
