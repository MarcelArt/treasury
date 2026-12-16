/**
 * Asks the browser not to evict this site's storage (the IndexedDB ledger)
 * when the device runs low on space. Chrome decides silently; Safari favours
 * home-screen apps. Failures and unsupported browsers are ignored.
 */
export async function requestPersistentStorage(): Promise<void> {
  try {
    await globalThis.navigator?.storage?.persist?.()
  } catch {
    // Best effort: the ledger works either way.
  }
}

/** Whether the browser has agreed to keep this site's storage; false when it can't say. */
export async function isStoragePersisted(): Promise<boolean> {
  try {
    return (await globalThis.navigator?.storage?.persisted?.()) ?? false
  } catch {
    return false
  }
}
