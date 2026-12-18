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
import { SettingsSection } from './SettingsSection'

const LANGUAGES: readonly Language[] = ['en', 'id']

/** Settings screen with compact flat Card sections (`max-w-3xl`) and ToggleGroup controls. */
export function SettingsScreen() {
  const { m, language } = useI18n()
  const { theme } = useDeviceSettings()
  const tags = useTags()
  const languageId = useId()
  const themeId = useId()
  const tagsId = useId()
  const aboutId = useId()

  return (
    <div className="flex min-w-0 flex-col">
      <ScreenHeader title={m.nav.settings} />

      <div className="flex w-full max-w-3xl flex-col gap-5 p-3 md:p-4">
        <SettingsSection id={languageId} title={m.settings.language}>
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            aria-labelledby={languageId}
            value={language}
            onValueChange={(next) => {
              if (next) deviceSettings.update({ language: next as Language })
            }}
          >
            {LANGUAGES.map((l) => (
              <ToggleGroupItem key={l} value={l} lang={l}>
                {LANGUAGE_NAMES[l]}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </SettingsSection>

        <SettingsSection id={themeId} title={m.settings.theme}>
          <div className="flex flex-col gap-1.5">
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              aria-labelledby={themeId}
              value={theme}
              onValueChange={(next) => {
                if (next) deviceSettings.update({ theme: next as ThemePreference })
              }}
            >
              <ToggleGroupItem value="system">{m.settings.themeSystem}</ToggleGroupItem>
              <ToggleGroupItem value="light">{m.settings.themeLight}</ToggleGroupItem>
              <ToggleGroupItem value="dark">{m.settings.themeDark}</ToggleGroupItem>
            </ToggleGroup>
            <p className="text-xs text-muted-foreground">{m.settings.deviceOnly}</p>
          </div>
        </SettingsSection>

        <AccountSection />
        <SyncSection />
        <BackupSection />

        <SettingsSection id={tagsId} title={m.tags.title}>
          <Card className="gap-0 overflow-hidden py-0">
            <Link
              to="/tags"
              className="flex min-h-12 items-center gap-3 px-3.5 py-2.5 no-underline transition-colors hover:bg-muted/50"
            >
              <TagIcon className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-foreground">{m.tags.manage}</span>
                {tags && <span className="mt-0.5 block text-xs text-muted-foreground">{m.tags.tagCount(tags.length)}</span>}
              </span>
              <ChevronRightIcon className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
            </Link>
          </Card>
        </SettingsSection>

        <InstallSection />

        <SettingsSection id={aboutId} title={m.settings.about}>
          <Card className="gap-0 overflow-hidden py-0">
            <Link
              to="/privacy"
              className="flex min-h-12 items-center gap-3 px-3.5 py-2.5 no-underline transition-colors hover:bg-muted/50"
            >
              <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{m.auth.privacy}</span>
              <ChevronRightIcon className="size-4 flex-none text-muted-foreground" aria-hidden="true" />
            </Link>
          </Card>
        </SettingsSection>
      </div>
    </div>
  )
}
