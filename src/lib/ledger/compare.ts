/**
 * Orders strings by UTF-16 code units. Unlike `localeCompare` it gives the
 * same order on every device, which keeps sorted output (and the Drive JSON)
 * deterministic. Ids, currency codes and lowercase tags sort as expected.
 */
export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}
