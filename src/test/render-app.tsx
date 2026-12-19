import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { onTestFinished } from 'vitest'
import type { RenderResult } from '@testing-library/react'
import type { AnyRouter } from '@tanstack/react-router'
import type { ReactElement, ReactNode } from 'react'
import { SessionProvider } from '#/features/auth/SessionProvider'
import { Toaster } from '#/features/feedback/Toaster'
import { LedgerProvider } from '#/lib/db/ledger-context'
import { LedgerDb } from '#/lib/db/ledger-db'
import { LedgerRepo } from '#/lib/db/ledger-repo'
import { ServicesProvider } from '#/lib/services'
import type { AppServices } from '#/lib/services'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { deviceSettings } from '#/lib/settings/device-settings'
import type { Language } from '#/lib/settings/device-settings'
import { FIXED_TIME } from './factories'
import { renderWithRouter } from './render'
import { TEST_SESSION, createFakeServices, signIn } from './services'

export interface RenderAppOptions {
  /** Route pattern where `ui` renders. Default '/'. */
  path?: string
  /** Initial URL; defaults to `path`. */
  url?: string
  /** Other patterns; each renders `<div data-testid="route:<pattern>">`. */
  extraPaths?: string[]
  /** The device language; default English. */
  language?: Language
  /** Writes the ledger before the first render. */
  seed?: (repo: LedgerRepo) => Promise<void>
  /** The repository's clock; default always `FIXED_TIME`. */
  clock?: () => string
  /** Replaces some of the fake services, e.g. `now`. */
  services?: Partial<AppServices>
}

/**
 * Mounts a signed-in screen with every provider the app gives it: fake
 * services, language and theme, the session (`TEST_SESSION`, token valid for
 * an hour) and a fresh ledger. The ledger is a real `LedgerRepo` over a
 * randomly named `fake-indexeddb` database, deleted when the test finishes;
 * its clock reads `FIXED_TIME` unless `clock` is given. The `Toaster` is
 * mounted too, as the app shell mounts it.
 */
export async function renderApp(
  ui: ReactElement,
  { path, url, extraPaths, language, seed, clock = () => FIXED_TIME, services: overrides }: RenderAppOptions = {},
): Promise<{ db: LedgerDb; repo: LedgerRepo; services: AppServices; router: AnyRouter } & RenderResult> {
  const db = new LedgerDb(`test-${crypto.randomUUID()}`)
  const repo = new LedgerRepo(db, clock)
  // Runs after the afterEach in setup.ts has unmounted the screen.
  onTestFinished(() => db.delete())

  const { services } = createFakeServices(overrides)
  signIn()
  if (language) deviceSettings.update({ language })
  await seed?.(repo)

  const ledger = { db, repo, accountId: TEST_SESSION.accountId }
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retryDelay: 0,
      },
    },
  })
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ServicesProvider services={services}>
        <QueryClientProvider client={queryClient}>
          <DeviceProviders>
            <SessionProvider>
              <LedgerProvider value={ledger}>
                {children}
                <Toaster />
              </LedgerProvider>
            </SessionProvider>
          </DeviceProviders>
        </QueryClientProvider>
      </ServicesProvider>
    )
  }

  const rendered = await renderWithRouter(ui, { path, url, extraPaths, wrapper: Wrapper })
  return { ...rendered, db, repo, services }
}
