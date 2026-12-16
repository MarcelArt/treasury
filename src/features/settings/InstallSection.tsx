import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useI18n } from '#/lib/i18n/i18n'
import { useInstallPrompt } from '#/lib/pwa/install-prompt'
import { isStoragePersisted } from '#/lib/pwa/storage'
import { Icon } from '#/features/ui/Icon'
import type { IconName } from '#/features/ui/Icon'
import { SettingsSection } from './SettingsSection'

type IosNavigator = Navigator & { standalone?: boolean }

/** Opened from the home screen (iOS) or as an installed app window (Chromium). */
function isStandalone(): boolean {
  return (navigator as IosNavigator).standalone === true || matchMedia('(display-mode: standalone)').matches
}

/** iPhone, iPod, or an iPad, whose Safari reports a Mac with a touch screen. */
function isIos(): boolean {
  const ua = navigator.userAgent
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}

/**
 * Settings › App: install Treasury (Chromium's own prompt, or the steps on
 * iOS, where installing also protects the data from Safari's 7-day clean-up),
 * and whether the browser has agreed to keep this site's storage.
 */
export function InstallSection() {
  const { m } = useI18n()
  const { status, install } = useInstallPrompt()
  const [standalone] = useState(isStandalone)
  const [ios] = useState(isIos)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const id = useId()
  const installTitleId = useId()
  const installHintId = useId()

  useEffect(() => {
    let live = true
    void isStoragePersisted().then((kept) => {
      if (live) setPersisted(kept)
    })
    return () => {
      live = false
    }
  }, [])

  let installRow: ReactNode
  if (standalone || status === 'installed') {
    installRow = <Row icon="check" title={m.pwa.installed} line={m.pwa.installedHint} />
  } else if (status === 'available') {
    installRow = (
      <button
        type="button"
        onClick={() => void install()}
        aria-labelledby={installTitleId}
        aria-describedby={installHintId}
        className="flex min-h-14 w-full items-center gap-3 rounded-t-plate px-4 py-2.5 text-left active:bg-slot"
      >
        <RowContent
          icon="arrowDown"
          title={m.pwa.install}
          titleId={installTitleId}
          line={m.pwa.installHint}
          lineId={installHintId}
        />
      </button>
    )
  } else if (ios) {
    installRow = <Row icon="arrowUp" title={m.pwa.addToHomeScreen} line={m.pwa.iosSteps} />
  } else {
    installRow = <Row icon="arrowDown" title={m.pwa.install} line={m.pwa.installFromMenu} />
  }

  return (
    <SettingsSection id={id} title={m.pwa.title}>
      <div className="plate mx-4 rounded-plate md:mx-6 md:max-w-[480px]">
        {installRow}
        {persisted !== null && (
          <Row
            icon={persisted ? 'check' : 'alert'}
            title={m.pwa.storage}
            line={persisted ? m.pwa.storageKept : m.pwa.storageMayClear}
            divider
          />
        )}
      </div>
      {ios && !standalone && (
        <p className="mx-5 mt-2 text-[13px] text-fg-muted md:mx-6 md:max-w-[480px]">{m.pwa.iosWhy}</p>
      )}
    </SettingsSection>
  )
}

function Row({ divider = false, ...content }: Parameters<typeof RowContent>[0] & { divider?: boolean }) {
  return (
    <div
      className={`relative flex min-h-14 items-center gap-3 px-4 py-2.5 ${
        divider ? 'before:absolute before:top-0 before:right-0 before:left-4 before:h-px before:bg-border' : ''
      }`}
    >
      <RowContent {...content} />
    </div>
  )
}

function RowContent({
  icon,
  title,
  titleId,
  line,
  lineId,
}: {
  icon: IconName
  title: string
  titleId?: string
  line: string
  lineId?: string
}) {
  return (
    <>
      <Icon name={icon} size={20} className="flex-none" />
      <span className="min-w-0 flex-1">
        <span id={titleId} className="block text-[15px] font-semibold">
          {title}
        </span>
        <span id={lineId} className="mt-px block text-[13px] text-fg-muted">
          {line}
        </span>
      </span>
    </>
  )
}
