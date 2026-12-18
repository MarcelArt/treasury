import { useId, useMemo, useState } from 'react'
import type { ComponentType } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircleIcon,
  ArrowLeftRightIcon,
  CloudCheckIcon,
  CloudIcon,
  MoonIcon,
  ShieldCheckIcon,
  SunIcon,
  WalletIcon,
} from 'lucide-react'
import { AppMark } from '#/components/AppMark'
import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#/components/ui/table'
import { GoogleMark } from '#/features/auth/GoogleMark'
import { authErrorMessage, useGoogleSignIn } from '#/features/auth/use-google-sign-in'
import { LANGUAGE_NAMES, useI18n } from '#/lib/i18n/i18n'
import { formatAmount } from '#/lib/money/money'
import { deviceSettings, useDeviceSettings } from '#/lib/settings/device-settings'
import type { Language } from '#/lib/settings/device-settings'
import { resolveTheme } from '#/lib/settings/theme'
import { cn } from '#/lib/utils'
import {
  SAMPLE_WALLETS,
  computeSampleLedger,
  formatSampleDate,
  getSampleTotalsByCurrency,
  getSampleWallet,
  getSampleWalletBalance,
} from './sample-ledger'

const LANGUAGES: readonly Language[] = ['en', 'id']
type IconComp = ComponentType<{ className?: string; 'aria-hidden'?: boolean }>

/**
 * Unauthenticated landing page at `/` (Approved Direction B — Split Folio).
 *
 * Left sticky warm-charcoal anchor keeps brand, language/theme toggles,
 * three plain-spoken promises, and Continue with Google always reachable.
 * Right scrolling warm-paper proof column shows interactive sample wallets,
 * a working cashbook preview, everyday features, and plain-language privacy.
 */
export function LandingPage() {
  const { m, language, intlLocale } = useI18n()
  const { theme } = useDeviceSettings()
  const { configured, online, error, handleSignIn } = useGoogleSignIn({ navigateHome: false })
  const noteId = useId()

  const [walletId, setWalletId] = useState('w1')
  const [range, setRange] = useState<'all' | 'recent'>('recent')
  const [activeTag, setActiveTag] = useState<string | null>(null)

  const prefersDark =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  const resolvedTheme = resolveTheme(theme, prefersDark)

  const selectedWallet = getSampleWallet(walletId)
  const totals = useMemo(() => getSampleTotalsByCurrency(), [])
  const ledger = useMemo(() => computeSampleLedger(walletId, { range, tag: activeTag }), [walletId, range, activeTag])

  const promises: Array<{ key: string; icon: IconComp; title: string; body: string }> = [
    {
      key: 'offline',
      icon: WalletIcon,
      title: m.landing.promiseOfflineTitle,
      body: m.landing.promiseOfflineBody,
    },
    {
      key: 'drive',
      icon: CloudCheckIcon,
      title: m.landing.promiseDriveTitle,
      body: m.landing.promiseDriveBody,
    },
    {
      key: 'private',
      icon: ShieldCheckIcon,
      title: m.landing.promisePrivateTitle,
      body: m.landing.promisePrivateBody,
    },
  ]

  const features = [
    { key: 'wallets', title: m.landing.featureWalletsTitle, body: m.landing.featureWalletsBody },
    { key: 'balance', title: m.landing.featureBalanceTitle, body: m.landing.featureBalanceBody },
    { key: 'transfers', title: m.landing.featureTransfersTitle, body: m.landing.featureTransfersBody },
    { key: 'backup', title: m.landing.featureBackupTitle, body: m.landing.featureBackupBody },
  ]

  const privacyRows = [
    { key: 'stored', title: m.landing.privacyStoredTitle, body: m.landing.privacyStoredBody },
    { key: 'server', title: m.landing.privacyNoServerTitle, body: m.landing.privacyNoServerBody },
    { key: 'ads', title: m.landing.privacyNoAdsTitle, body: m.landing.privacyNoAdsBody },
    { key: 'leave', title: m.landing.privacyLeaveTitle, body: m.landing.privacyLeaveBody },
  ]

  function toggleTheme() {
    deviceSettings.update({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-background text-foreground lg:grid-cols-[minmax(380px,44%)_minmax(0,56%)]">
      {/* Left sticky warm-charcoal sign-in folio */}
      <aside className="flex flex-col justify-between border-b border-folio-border bg-folio px-5 pt-[calc(20px+var(--sa-top))] pb-6 text-folio-foreground lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-r lg:border-b-0 lg:px-10 lg:py-7">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-base font-bold tracking-[-0.015em] text-folio-foreground">
            <AppMark size={28} />
            <span>{m.appName}</span>
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label={m.settings.language}
              className="inline-flex rounded-md border border-folio-border bg-black/25 p-0.5"
            >
              {LANGUAGES.map((lang) => {
                const active = language === lang
                return (
                  <button
                    key={lang}
                    type="button"
                    lang={lang}
                    aria-label={LANGUAGE_NAMES[lang]}
                    aria-pressed={active}
                    onClick={() => deviceSettings.update({ language: lang })}
                    className={cn(
                      'min-h-8 rounded-[4px] px-2.5 text-xs font-medium transition-colors lg:min-h-7',
                      active
                        ? 'bg-folio-card text-folio-foreground'
                        : 'text-folio-muted hover:text-folio-foreground',
                    )}
                  >
                    {lang.toUpperCase()}
                  </button>
                )
              })}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={resolvedTheme === 'dark' ? m.landing.switchToLight : m.landing.switchToDark}
              className="inline-flex size-9 items-center justify-center rounded-md border border-folio-border bg-folio-card text-folio-foreground transition-colors hover:bg-folio-border/50 lg:size-8"
            >
              {resolvedTheme === 'dark' ? (
                <SunIcon className="size-4" aria-hidden="true" />
              ) : (
                <MoonIcon className="size-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <div className="my-auto w-full max-w-[440px] py-6 lg:py-7">
          <h1 className="text-[32px] leading-[1.06] font-bold tracking-[-0.03em] text-balance text-folio-foreground sm:text-[38px] lg:text-[42px]">
            {m.landing.headline}
          </h1>
          <p className="mt-3.5 text-[15px] leading-[1.58] text-pretty text-folio-muted">{m.landing.lead}</p>

          <ul className="my-6 flex flex-col gap-3.5 border-y border-folio-border py-4.5">
            {promises.map(({ key, icon: ItemIcon, title, body }) => (
              <li key={key} className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex size-5.5 flex-none items-center justify-center rounded-[5px] border border-folio-border bg-folio-card text-primary">
                  <ItemIcon className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <strong className="block text-sm font-semibold text-folio-foreground">{title}</strong>
                  <span className="mt-0.5 block text-[13.5px] leading-[1.45] text-folio-muted">{body}</span>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-3">
            {!configured ? (
              <FolioNotice icon={AlertCircleIcon} role="status">
                {m.auth.notConfigured}
              </FolioNotice>
            ) : (
              <>
                {error ? (
                  <FolioNotice icon={AlertCircleIcon} role="alert">
                    {authErrorMessage(error, m)}
                  </FolioNotice>
                ) : (
                  !online && (
                    <FolioNotice icon={CloudIcon} role="status" id={noteId} info>
                      {m.auth.offline}
                    </FolioNotice>
                  )
                )}
                <Button
                  type="button"
                  size="lg"
                  disabled={!online}
                  aria-describedby={!online && !error ? noteId : undefined}
                  onClick={handleSignIn}
                  className="h-11.5 w-full gap-2.5 text-[15px] font-semibold"
                >
                  <GoogleMark muted={!online} />
                  {m.auth.continueWithGoogle}
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-folio-border pt-3.5 text-xs text-folio-muted">
          <span>{m.landing.footNote}</span>
          <Link
            to="/privacy"
            className="font-medium text-folio-foreground underline underline-offset-4 hover:text-primary"
          >
            {m.landing.readPrivacy}
          </Link>
        </div>
      </aside>

      {/* Right scrolling warm-paper proof column */}
      <main className="flex min-w-0 flex-col gap-8 px-4 py-6 pb-[calc(40px+var(--sa-bottom))] sm:px-7 lg:gap-9 lg:px-11 lg:py-9">
        {/* Chapter 1: Multi-currency totals and selectable wallets */}
        <section aria-labelledby="landing-totals-heading">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="landing-totals-heading" className="text-[19px] font-bold tracking-[-0.02em] text-foreground">
              {m.landing.totalsTitle}
            </h2>
            <span className="text-[13px] text-muted-foreground">{m.landing.totalsHint}</span>
          </div>

          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {totals.map((total) => (
              <Card key={total.currency} className="gap-1 p-4">
                <div className="text-xs font-semibold text-muted-foreground">{total.currency}</div>
                <div className="text-2xl font-bold tracking-[-0.02em] text-foreground">
                  {formatAmount(total.amount, total.currency, intlLocale)}
                </div>
              </Card>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {SAMPLE_WALLETS.map((wallet) => {
              const balance = getSampleWalletBalance(wallet.id)
              const active = wallet.id === walletId
              const negative = balance < 0
              return (
                <button
                  key={wallet.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setWalletId(wallet.id)
                    setActiveTag(null)
                  }}
                  className={cn(
                    'flex min-h-14 items-center justify-between gap-3 rounded-lg border bg-card px-3.5 py-3 text-left transition-colors hover:bg-accent',
                    active ? 'border-foreground ring-1 ring-foreground' : 'border-border',
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-foreground">{wallet.name}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {wallet.currency}
                      {negative ? ` — ${m.wallets.belowZero}` : ''}
                    </div>
                  </div>
                  <div className={cn('flex-none text-[14.5px] font-bold', negative ? 'text-expense' : 'text-foreground')}>
                    {formatAmount(balance, wallet.currency, intlLocale)}
                  </div>
                </button>
              )
            })}
          </div>
        </section>

        {/* Chapter 2: Interactive sample cashbook */}
        <section aria-labelledby="landing-ledger-heading">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="landing-ledger-heading" className="text-[19px] font-bold tracking-[-0.02em] text-foreground">
              {selectedWallet.name} ({selectedWallet.currency})
            </h2>
            <span className="text-[13px] text-muted-foreground">{m.landing.sampleHint}</span>
          </div>

          <Card className="gap-0 overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border px-3.5 py-2.5">
              <div
                className={cn(
                  'text-sm font-bold',
                  ledger.walletBalance < 0 ? 'text-expense' : 'text-foreground',
                )}
              >
                {formatAmount(ledger.walletBalance, selectedWallet.currency, intlLocale)}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <FilterChip active={range === 'all'} onClick={() => setRange('all')}>
                  {m.landing.rangeFullMonth}
                </FilterChip>
                <FilterChip active={range === 'recent'} onClick={() => setRange('recent')}>
                  {m.landing.rangeRecent}
                </FilterChip>
                <FilterChip
                  active={activeTag === 'rumah'}
                  onClick={() => setActiveTag((current) => (current === 'rumah' ? null : 'rumah'))}
                >
                  {m.landing.filterTag}
                </FilterChip>
              </div>
            </div>

            {ledger.hideRunningBalance && (
              <div className="border-b border-border bg-muted px-3.5 py-2 text-xs text-muted-foreground">
                {m.wallets.ledger.subsetBalanceNote}
              </div>
            )}

            {/* Desktop & tablet accounting table */}
            <div className="hidden sm:block">
              <Table>
                <TableHeader className="bg-muted/70">
                  <TableRow className="hover:bg-transparent">
                    <TableHead>{m.wallets.ledger.date}</TableHead>
                    <TableHead>{m.entries.description}</TableHead>
                    <TableHead className="text-right">{m.wallets.ledger.debit}</TableHead>
                    <TableHead className="text-right">{m.wallets.ledger.credit}</TableHead>
                    <TableHead className="text-right">{m.wallets.ledger.balance}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ledger.rows.map((row) => {
                    const otherWallet = row.otherWalletId ? getSampleWallet(row.otherWalletId) : null
                    const transferText = otherWallet
                      ? row.kind === 'expense'
                        ? m.transfers.toWallet(otherWallet.name)
                        : m.transfers.fromWallet(otherWallet.name)
                      : null

                    return (
                      <TableRow key={row.id}>
                        <TableCell className="text-muted-foreground">
                          {formatSampleDate(row.at, intlLocale)}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          <div className="font-medium text-foreground">{row.description}</div>
                          {transferText && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded-[5px] border border-border bg-transfer-muted px-1.5 py-0.5 text-xs text-foreground">
                              <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
                              {transferText}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.debit > 0 ? (
                            <span className="font-semibold text-income">
                              {formatAmount(row.debit, selectedWallet.currency, intlLocale)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {row.credit > 0 ? (
                            <span className="font-semibold text-expense">
                              {formatAmount(row.credit, selectedWallet.currency, intlLocale)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          {ledger.hideRunningBalance ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            <span className={cn('font-semibold', row.balance < 0 ? 'text-expense' : 'text-foreground')}>
                              {formatAmount(row.balance, selectedWallet.currency, intlLocale)}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}

                  {ledger.showBroughtForward && (
                    <TableRow className="bg-muted/70 font-semibold hover:bg-muted/70">
                      <TableCell className="font-normal text-muted-foreground">
                        {m.landing.broughtForwardDate}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {m.wallets.ledger.broughtForward}{' '}
                        <span className="font-normal text-muted-foreground">({m.landing.broughtForwardPrior})</span>
                      </TableCell>
                      <TableCell className="text-right font-normal text-muted-foreground">—</TableCell>
                      <TableCell className="text-right font-normal text-muted-foreground">—</TableCell>
                      <TableCell className="text-right">
                        {formatAmount(ledger.broughtForward, selectedWallet.currency, intlLocale)}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Mobile stacked rows */}
            <div className="divide-y divide-border sm:hidden">
              {ledger.rows.map((row) => {
                const otherWallet = row.otherWalletId ? getSampleWallet(row.otherWalletId) : null
                const transferText = otherWallet
                  ? row.kind === 'expense'
                    ? m.transfers.toWallet(otherWallet.name)
                    : m.transfers.fromWallet(otherWallet.name)
                  : null
                const signed =
                  (row.kind === 'income' ? '+' : '−') + formatAmount(row.amount, selectedWallet.currency, intlLocale)

                return (
                  <div key={row.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground">{row.description}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{formatSampleDate(row.at, intlLocale)}</span>
                        {transferText && (
                          <span className="inline-flex items-center gap-1 rounded-[5px] border border-border bg-transfer-muted px-1.5 py-0.5 text-foreground">
                            <ArrowLeftRightIcon className="size-3" aria-hidden="true" />
                            {transferText}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex-none text-right">
                      <div
                        className={cn(
                          'text-sm font-semibold',
                          row.kind === 'income' ? 'text-income' : 'text-expense',
                        )}
                      >
                        {signed}
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {ledger.hideRunningBalance
                          ? '—'
                          : formatAmount(row.balance, selectedWallet.currency, intlLocale)}
                      </div>
                    </div>
                  </div>
                )
              })}

              {ledger.showBroughtForward && (
                <div className="flex items-start justify-between gap-3 bg-muted/70 px-3.5 py-2.5">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{m.wallets.ledger.broughtForward}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{m.landing.broughtForwardPrior}</div>
                  </div>
                  <div className="flex-none text-right text-sm font-semibold text-foreground">
                    {formatAmount(ledger.broughtForward, selectedWallet.currency, intlLocale)}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/60 px-3.5 py-2.5 text-[13px]">
              <span>
                {m.wallets.ledger.totalDebit}:{' '}
                <strong className="text-income">
                  {formatAmount(ledger.totalDebit, selectedWallet.currency, intlLocale)}
                </strong>
              </span>
              <span>
                {m.wallets.ledger.totalCredit}:{' '}
                <strong className="text-expense">
                  {formatAmount(ledger.totalCredit, selectedWallet.currency, intlLocale)}
                </strong>
              </span>
              <span>
                {ledger.hideRunningBalance ? m.wallets.ledger.filteredNet : m.wallets.ledger.closingBalance}:{' '}
                <strong className={ledger.closingBalance < 0 ? 'text-expense' : 'text-foreground'}>
                  {formatAmount(ledger.closingBalance, selectedWallet.currency, intlLocale)}
                </strong>
              </span>
            </div>
          </Card>
        </section>

        {/* Chapter 3: Built for everyday cashbooks */}
        <section aria-labelledby="landing-features-heading">
          <div className="mb-3">
            <h2 id="landing-features-heading" className="text-[19px] font-bold tracking-[-0.02em] text-foreground">
              {m.landing.featuresTitle}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {features.map((item) => (
              <Card key={item.key} className="gap-1.5 p-4">
                <h3 className="text-[14.5px] font-semibold text-foreground">{item.title}</h3>
                <p className="text-[13.5px] leading-[1.5] text-pretty text-muted-foreground">{item.body}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* Chapter 4: Private by design (plain language, no jargon) */}
        <section aria-labelledby="landing-privacy-heading">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="landing-privacy-heading" className="text-[19px] font-bold tracking-[-0.02em] text-foreground">
              {m.landing.privacyTitle}
            </h2>
            <Link
              to="/privacy"
              className="text-[13px] font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
            >
              {m.landing.readPrivacy}
            </Link>
          </div>

          <Card className="gap-0 divide-y divide-border overflow-hidden p-0">
            {privacyRows.map((row) => (
              <div
                key={row.key}
                className="grid grid-cols-1 gap-1 px-4 py-3 text-[13.5px] sm:grid-cols-[0.85fr_1.35fr] sm:items-baseline sm:gap-3.5"
              >
                <strong className="font-semibold text-foreground">{row.title}</strong>
                <span className="text-muted-foreground">{row.body}</span>
              </div>
            ))}
          </Card>
        </section>
      </main>
    </div>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'min-h-8 rounded-md border px-2.5 text-xs font-medium transition-colors',
        active
          ? 'border-foreground bg-foreground text-card'
          : 'border-border bg-background text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

function FolioNotice({
  icon: NoticeIcon,
  role,
  id,
  info = false,
  children,
}: {
  icon: IconComp
  role: 'alert' | 'status'
  id?: string
  info?: boolean
  children: string
}) {
  return (
    <div
      id={id}
      role={role}
      className="flex items-start gap-2.5 rounded-lg border border-folio-border bg-folio-card px-3.5 py-2.5 text-sm leading-snug text-folio-foreground"
    >
      <NoticeIcon
        className={cn('mt-0.5 size-4 flex-none', info ? 'text-folio-muted' : 'text-expense')}
        aria-hidden
      />
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </div>
  )
}
