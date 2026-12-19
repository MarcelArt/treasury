import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { deleteLedgerDb } from '#/lib/db/ledger-db'
import { createHttpGoldPriceClient } from '#/lib/gold/price-client'
import type { GoldPriceClient } from '#/lib/gold/price-client'
import { createGisAuthClient } from '#/lib/google/auth-client'
import type { AuthClient } from '#/lib/google/auth-client'
import { createHttpDriveClient } from '#/lib/google/drive-client'
import type { DriveClient } from '#/lib/google/drive-client'

/**
 * Everything that talks to Google or wipes the device. Tests swap in fakes
 * here (`FakeAuthClient`, `FakeDrive`), so they never touch the network.
 */
export interface AppServices {
  /** The public OAuth client ID; empty when the app was built without one. */
  googleClientId: string
  auth: AuthClient
  createDrive: (getAccessToken: () => string | null) => DriveClient
  goldPrices: GoldPriceClient
  /** Removes an account's local copy. Default: `deleteLedgerDb`. */
  deleteLocalData: (accountId: string) => Promise<void>
  now: () => number
}

export function createDefaultServices(googleClientId: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''): AppServices {
  const now = () => Date.now()
  return {
    googleClientId: googleClientId.trim(),
    auth: createGisAuthClient(googleClientId.trim(), now),
    createDrive: (getAccessToken) => createHttpDriveClient(getAccessToken),
    goldPrices: createHttpGoldPriceClient(),
    deleteLocalData: deleteLedgerDb,
    now,
  }
}

const ServicesContext = createContext<AppServices | null>(null)

/** Mounted once at the root. Without `services` it builds the real ones. */
export function ServicesProvider({ services, children }: { services?: AppServices; children: ReactNode }) {
  const [value] = useState(() => services ?? createDefaultServices())
  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>
}

export function useServices(): AppServices {
  const value = useContext(ServicesContext)
  if (!value) throw new Error('useServices() needs a <ServicesProvider> above it')
  return value
}
