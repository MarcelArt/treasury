import { useId } from 'react'
import { Link } from '@tanstack/react-router'
import { LANGUAGE_NAMES, useI18n } from '#/lib/i18n/i18n'
import { useTags } from '#/lib/db/hooks'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import type { Language, ThemePreference } from '#/lib/settings/device-settings'
import { AccountSection } from '#/features/auth/AccountSection'
import { BackupSection } from '#/features/backup/BackupSection'
import { SyncSection } from '#/features/sync/SyncSection'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { Icon } from '#/features/ui/Icon'
import { SlideSwitch } from '#/features/ui/SlideSwitch'
import { InstallSection } from './InstallSection'
import { SettingsSection } from './SettingsSection'

const LANGUAGES: readonly Language[] = ['en', 'id']

/** Settings, in DESIGN.md order. Language and Theme are per device. */
export function SettingsScreen() {
  const { m, language } = useI18n()
  const { theme } = useDeviceSettings()
  const tags = useTags()
  const languageId = useId()
  const themeId = useId()
  const tagsId = useId()
  const aboutId = useId()

  return (
    <>
      <ScreenHeader title={m.nav.settings} />
      <div className="md:max-w-[760px]">
        <SettingsSection id={languageId} title={m.settings.language}>
          <SlideSwitch
            labelledBy={languageId}
            value={language}
            onChange={(next) => deviceSettings.update({ language: next })}
            options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], lang: l }))}
            className="mx-4 md:mx-6 md:max-w-[480px]"
          />
        </SettingsSection>
        <SettingsSection id={themeId} title={m.settings.theme}>
          <SlideSwitch<ThemePreference>
            labelledBy={themeId}
            value={theme}
            onChange={(next) => deviceSettings.update({ theme: next })}
            options={[
              { value: 'system', label: m.settings.themeSystem },
              { value: 'light', label: m.settings.themeLight },
              { value: 'dark', label: m.settings.themeDark },
            ]}
            className="mx-4 md:mx-6 md:max-w-[480px]"
          />
          <p className="mx-5 mt-2 text-[13px] text-fg-muted md:mx-6">{m.settings.deviceOnly}</p>
        </SettingsSection>
        <AccountSection />
        <SyncSection />
        <BackupSection />
        <SettingsSection id={tagsId} title={m.tags.title}>
          <Link
            to="/tags"
            className="plate mx-4 flex min-h-14 items-center gap-3 rounded-plate px-4 py-2.5 no-underline md:mx-6 md:max-w-[480px]"
          >
            <Icon name="tag" size={20} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{m.tags.manage}</span>
              {tags && <span className="mt-px block text-[13px] text-fg-muted">{m.tags.tagCount(tags.length)}</span>}
            </span>
            <Icon name="chevRight" size={18} className="text-fg-muted" />
          </Link>
        </SettingsSection>
        <InstallSection />
        <SettingsSection id={aboutId} title={m.settings.about}>
          <Link
            to="/privacy"
            className="plate mx-4 flex min-h-14 items-center gap-3 rounded-plate px-4 py-2.5 no-underline md:mx-6 md:max-w-[480px]"
          >
            <span className="min-w-0 flex-1 text-[15px] font-semibold">{m.auth.privacy}</span>
            <Icon name="chevRight" size={18} className="text-fg-muted" />
          </Link>
        </SettingsSection>
      </div>
    </>
  )
}
