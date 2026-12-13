import { useI18n } from '#/lib/i18n/i18n'
import { ScreenHeader } from './ScreenHeader'
import type { NavKey } from './nav-items'

/** A destination whose screen arrives in a later step: just its header. */
export function PlaceholderScreen({ navKey }: { navKey: NavKey }) {
  const { m } = useI18n()
  return <ScreenHeader title={m.nav[navKey]} brand={navKey === 'home'} />
}
