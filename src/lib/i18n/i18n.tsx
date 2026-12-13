import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { useDeviceSettings } from '#/lib/settings/device-settings'
import type { Language } from '#/lib/settings/device-settings'
import { en } from './messages.en'
import type { Messages } from './messages.en'
import { id } from './messages.id'

/** The `Intl` locale for each language: numbers and dates follow the language. */
export const INTL_LOCALE = { en: 'en-US', id: 'id-ID' } as const satisfies Record<Language, string>

/** Each language's name in that language, as the language switch shows it. */
export const LANGUAGE_NAMES = { en: 'English', id: 'Bahasa Indonesia' } as const satisfies Record<Language, string>

const MESSAGES: Record<Language, Messages> = { en, id }

export interface I18n {
  m: Messages
  language: Language
  intlLocale: string
}

const I18nContext = createContext<I18n | null>(null)

/**
 * Follows the device's language setting and keeps `<html lang>` in step.
 * Mounted once at the root, inside `DeviceProviders`.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const { language } = useDeviceSettings()
  const value = useMemo<I18n>(
    () => ({ m: MESSAGES[language], language, intlLocale: INTL_LOCALE[language] }),
    [language],
  )
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const value = useContext(I18nContext)
  if (!value) throw new Error('useI18n() needs an <I18nProvider> above it')
  return value
}
