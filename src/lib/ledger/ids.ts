/** A new random record id (UUID v4). */
export function newId(): string {
  return crypto.randomUUID()
}

/** The current time as an ISO-8601 UTC string, the format every record time uses. */
export function nowIso(): string {
  return new Date().toISOString()
}
