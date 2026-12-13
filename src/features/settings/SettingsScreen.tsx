import { useId } from 'react'
import type { ReactNode } from 'react'
import { LANGUAGE_NAMES, useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import type { Language, ThemePreference } from '#/lib/settings/device-settings'
import { ScreenHeader } from '#/features/shell/ScreenHeader'
import { SlideSwitch } from '#/features/ui/SlideSwitch'

const LANGUAGES: readonly Language[] = ['en', 'id']

/** Settings, in DESIGN.md order. Language and Theme are per device; later steps add Account, Sync, Backup, Tags, App and About. */
export function SettingsScreen() {
  const { m, language } = useI18n()
  const { theme } = useDeviceSettings()
  const languageId = useId()
  const themeId = useId()

  return (
    <>
      <ScreenHeader title={m.nav.settings} />
      <div className="md:max-w-[760px]">
        <Section id={languageId} title={m.settings.language}>
          <SlideSwitch
            labelledBy={languageId}
            value={language}
            onChange={(next) => deviceSettings.update({ language: next })}
            options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l], lang: l }))}
            className="mx-4 md:mx-6 md:max-w-[480px]"
          />
        </Section>
        <Section id={themeId} title={m.settings.theme}>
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
        </Section>
      </div>
    </>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mt-[18px]">
      <h2 id={id} className="mx-5 mb-1.5 text-sm font-semibold text-fg-muted md:mx-6">
        {title}
      </h2>
      {children}
    </section>
  )
}
