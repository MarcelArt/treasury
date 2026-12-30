import { Eye, EyeOff } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { useI18n } from '#/lib/i18n/i18n'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import { cn } from '#/lib/utils'

/**
 * Hides or shows personal amounts on this device. `bar` is the top bar's
 * larger drawing; without it, the one that sits in a card's title row.
 */
export function PrivacyToggle({ bar = false, className }: { bar?: boolean; className?: string }) {
  const { m } = useI18n()
  const { privacyMode } = useDeviceSettings()
  const Icon = privacyMode ? EyeOff : Eye
  return (
    <Button
      type="button"
      variant="ghost"
      size={bar ? 'icon' : 'icon-sm'}
      className={cn(
        'touch-hit',
        !bar && 'text-muted-foreground hover:text-foreground aria-pressed:text-foreground',
        className,
      )}
      aria-label={privacyMode ? m.privacy.showAmounts : m.privacy.hideAmounts}
      aria-pressed={privacyMode}
      onClick={() => deviceSettings.update({ privacyMode: !privacyMode })}
    >
      <Icon className={bar ? 'size-[21px]' : 'size-[18px]'} strokeWidth={bar ? 1.8 : 2} aria-hidden="true" />
    </Button>
  )
}
