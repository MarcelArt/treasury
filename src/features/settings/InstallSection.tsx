import { useEffect, useId, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { AlertTriangleIcon, ArrowDownToLineIcon, CheckIcon, ShareIcon } from 'lucide-react'
import { useI18n } from '#/lib/i18n/i18n'
import { useInstallPrompt } from '#/lib/pwa/install-prompt'
import { isStoragePersisted } from '#/lib/pwa/storage'
import { Card } from '#/components/ui/card'
import { Separator } from '#/components/ui/separator'
import { SettingsSection } from './SettingsSection'

type IosNavigator = Navigator & { standalone?: boolean }
type RowIcon = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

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
    installRow = <Row icon={CheckIcon} title={m.pwa.installed} line={m.pwa.installedHint} />
  } else if (status === 'available') {
    installRow = (
      <button
        type="button"
        onClick={() => void install()}
        aria-labelledby={installTitleId}
        aria-describedby={installHintId}
        className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/50 md:min-h-11"
      >
        <RowContent
          icon={ArrowDownToLineIcon}
          title={m.pwa.install}
          titleId={installTitleId}
          line={m.pwa.installHint}
          lineId={installHintId}
        />
      </button>
    )
  } else if (ios) {
    installRow = <Row icon={ShareIcon} title={m.pwa.addToHomeScreen} line={m.pwa.iosSteps} />
  } else {
    installRow = <Row icon={ArrowDownToLineIcon} title={m.pwa.install} line={m.pwa.installFromMenu} />
  }

  return (
    <SettingsSection id={id} title={m.pwa.title}>
      <Card className="gap-0 overflow-hidden py-0">
        {installRow}
        {persisted !== null && (
          <>
            <Separator />
            <Row
              icon={persisted ? CheckIcon : AlertTriangleIcon}
              title={m.pwa.storage}
              line={persisted ? m.pwa.storageKept : m.pwa.storageMayClear}
            />
          </>
        )}
      </Card>
      {ios && !standalone && <p className="text-xs text-muted-foreground">{m.pwa.iosWhy}</p>}
    </SettingsSection>
  )
}

function Row(content: Parameters<typeof RowContent>[0]) {
  return (
    <div className="flex min-h-12 items-center gap-3 px-3.5 py-2.5 md:min-h-11">
      <RowContent {...content} />
    </div>
  )
}

function RowContent({
  icon: RowIconComponent,
  title,
  titleId,
  line,
  lineId,
}: {
  icon: RowIcon
  title: string
  titleId?: string
  line: string
  lineId?: string
}) {
  return (
    <>
      <RowIconComponent className="size-4 flex-none text-muted-foreground" aria-hidden />
      <span className="min-w-0 flex-1">
        <span id={titleId} className="block text-sm font-medium text-foreground">
          {title}
        </span>
        <span id={lineId} className="mt-0.5 block text-xs text-muted-foreground">
          {line}
        </span>
      </span>
    </>
  )
}
