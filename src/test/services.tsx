import { vi } from 'vitest'
import type { ReactNode } from 'react'
import { ServicesProvider } from '#/lib/services'
import type { AppServices } from '#/lib/services'
import { DeviceProviders } from '#/lib/settings/device-providers'
import { sessionStore } from '#/lib/google/session'
import type { StoredSession } from '#/lib/google/session'
import { FakeAuthClient } from './fakes/fake-auth'
import { FakeDrive } from './fakes/fake-drive'
import { FakeGoldPriceClient } from './fakes/fake-gold-price'

/**
 * `AppServices` built from fakes. Every Drive client the app creates is the
 * same `drive`, and `deleteLocalData` is a spy.
 */
export function createFakeServices(overrides: Partial<AppServices> = {}) {
  const auth = new FakeAuthClient()
  const drive = new FakeDrive()
  const goldPrices = new FakeGoldPriceClient()
  const deleteLocalData = vi.fn(async (_accountId: string) => {})
  const services: AppServices = {
    googleClientId: 'test-client-id.apps.googleusercontent.com',
    auth,
    createDrive: () => drive,
    goldPrices,
    deleteLocalData,
    now: () => Date.now(),
    ...overrides,
  }
  return { services, auth, drive, goldPrices, deleteLocalData }
}

/** A `renderWithRouter` wrapper: the given services, then language and theme. */
export function servicesWrapper(services: AppServices) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ServicesProvider services={services}>
        <DeviceProviders>{children}</DeviceProviders>
      </ServicesProvider>
    )
  }
}

export const TEST_SESSION: StoredSession = {
  accountId: 'p1',
  email: 'ani@example.com',
  name: 'Ani Wijaya',
  photoUrl: null,
}

/** Signs `session` in on this (test) device, with a token valid for an hour. */
export function signIn(session: StoredSession = TEST_SESSION, token = 't1') {
  sessionStore.setSession(session)
  sessionStore.setToken({ value: token, expiresAt: Date.now() + 3_600_000 })
}
