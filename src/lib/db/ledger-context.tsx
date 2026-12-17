import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { openLedgerDb } from './ledger-db'
import type { LedgerDb } from './ledger-db'
import { LedgerRepo } from './ledger-repo'

export interface Ledger {
  db: LedgerDb
  repo: LedgerRepo
  accountId: string
}

const LedgerContext = createContext<Ledger | null>(null)

export type LedgerProviderProps =
  | { accountId: string; value?: undefined; children: ReactNode }
  | {
      /** Tests pass their own database and repository; the caller closes the database. */
      value: { db: LedgerDb; repo: LedgerRepo; accountId?: string }
      accountId?: undefined
      children: ReactNode
    }

/**
 * Opens the signed-in account's local copy (`treasury-<accountId>`) and
 * closes it on unmount or when the account changes.
 */
export function LedgerProvider(props: LedgerProviderProps) {
  if (props.value) return <GivenLedgerProvider value={props.value}>{props.children}</GivenLedgerProvider>
  return <AccountLedgerProvider accountId={props.accountId}>{props.children}</AccountLedgerProvider>
}

function AccountLedgerProvider({ accountId, children }: { accountId: string; children: ReactNode }) {
  // Dexie connects lazily on the first query, so an instance React creates
  // and throws away during a double render never opens a connection.
  const db = useMemo(() => openLedgerDb(accountId), [accountId])
  // StrictMode runs this cleanup once and then the effect again with the same
  // `db`; `disableAutoOpen: false` lets the next query reopen it.
  useEffect(() => () => db.close({ disableAutoOpen: false }), [db])
  const value = useMemo(() => ({ db, repo: new LedgerRepo(db), accountId }), [db, accountId])
  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>
}

function GivenLedgerProvider({
  value: { db, repo, accountId },
  children,
}: {
  value: { db: LedgerDb; repo: LedgerRepo; accountId?: string }
  children: ReactNode
}) {
  const value = useMemo(() => ({ db, repo, accountId: accountId ?? db.name }), [db, repo, accountId])
  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>
}

export type LedgerContextValue = Ledger

export function useOptionalLedger(): LedgerContextValue | null {
  return useContext(LedgerContext)
}

export function useLedger(): Ledger {
  const value = useOptionalLedger()
  if (!value) throw new Error('useLedger() needs a <LedgerProvider> above it')
  return value
}
