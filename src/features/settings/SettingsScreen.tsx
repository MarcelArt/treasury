import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRightIcon, TagIcon } from 'lucide-react'
import { LANGUAGE_NAMES, useI18n } from '#/lib/i18n/i18n'
import { useTags } from '#/lib/db/hooks'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import type { Language, ThemePreference } from '#/lib/settings/device-settings'
import { AccountSection } from '#/features/auth/AccountSection'
import { BackupSection } from '#/features/backup/BackupSection'
import { SyncSection } from '#/features/sync/SyncSection'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Card } from '#/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { InstallSection } from './InstallSection'
import { PaletteSection } from './PaletteSection'
import { SettingsSection } from './SettingsSection'

const LANGUAGES: readonly Language[] = ['en', 'id']

/** Settings screen with full-width 2-column desktop layout and compact flat Card sections. */
export function SettingsScreen() {
  const { m, language } = useI18n()
  const { theme } = useDeviceSettings()
  const tags = useTags()
  const languageId = useId()
  const themeId = useId()
  const paletteId = useId()
  const tagsId = useId()
  const aboutId = useId()

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.settings} />

      <div className="grid w-full grid-cols-1 items-start gap-5 p-3 md:p-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <SettingsSection id={languageId} title={m.settings.language}>
                <Card className="gap-0 p-2.5">
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    aria-labelledby={languageId}
                    value={language}
                    onValueChange={(next) => {
                      if (next) deviceSettings.update({ language: next as Language })
                    }}
                  >
                    {LANGUAGES.map((l) => (
                      <ToggleGroupItem key={l} value={l} lang={l} className="flex-1 data-[state=on]:font-semibold">
                        {LANGUAGE_NAMES[l]}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </Card>
              </SettingsSection>

              <SettingsSection id={themeId} title={m.settings.theme}>
                <Card className="gap-0 p-2.5">
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    aria-labelledby={themeId}
                    value={theme}
                    onValueChange={(next) => {
                      if (next) deviceSettings.update({ theme: next as ThemePreference })
                    }}
                  >
                    <ToggleGroupItem value="system" className="flex-1 data-[state=on]:font-semibold">
                      {m.settings.themeSystem}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="light" className="flex-1 data-[state=on]:font-semibold">
                      {m.settings.themeLight}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="dark" className="flex-1 data-[state=on]:font-semibold">
                      {m.settings.themeDark}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </Card>
              </SettingsSection>
            </div>
            <div className="mt-2">
              <PaletteSection id={paletteId} />
            </div>
            <p className="text-xs text-muted-foreground">{m.settings.deviceOnly}</p>
          </div>

          <AccountSection />
          <SyncSection />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <BackupSection />

          <SettingsSection id={tagsId} title={m.tags.title}>
            <Card className="gap-0 overflow-hidden py-0">
              <Link
                to="/tags"
                className="group flex min-h-12 items-center gap-3 px-3.5 py-2.5 no-underline transition-colors hover:bg-muted/50 md:min-h-11"
              >
                <TagIcon className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{m.tags.manage}</span>
                  {tags && <span className="mt-0.5 block text-xs text-muted-foreground">{m.tags.tagCount(tags.length)}</span>}
                </span>
                <ChevronRightIcon
                  className="size-4 flex-none text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            </Card>
          </SettingsSection>

          <InstallSection />

          <SettingsSection id={aboutId} title={m.settings.about}>
            <Card className="gap-0 overflow-hidden py-0">
              <Link
                to="/privacy"
                className="group flex min-h-12 items-center gap-3 px-3.5 py-2.5 no-underline transition-colors hover:bg-muted/50 md:min-h-11"
              >
                <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{m.auth.privacy}</span>
                <ChevronRightIcon
                  className="size-4 flex-none text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            </Card>
          </SettingsSection>
        </div>
      </div>
    </div>
  )
}
