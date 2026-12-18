import type { EntryKind } from '#/lib/ledger/types'

export interface SampleWallet {
  id: string
  name: string
  currency: string
}

export interface SampleEntry {
  id: string
  seq: number
  at: string
  kind: EntryKind
  amount: number
  walletId: string
  description: string
  tags: string[]
  transferId: string | null
  otherWalletId: string | null
}

export interface SampleLedgerRow extends SampleEntry {
  debit: number
  credit: number
  balance: number
}

export interface SampleLedgerView {
  rows: SampleLedgerRow[]
  totalDebit: number
  totalCredit: number
  closingBalance: number
  walletBalance: number
  broughtForward: number
  showBroughtForward: boolean
  hideRunningBalance: boolean
}

export const SAMPLE_WALLETS: readonly SampleWallet[] = [
  { id: 'w1', name: 'Pribadi', currency: 'IDR' },
  { id: 'w2', name: 'Katering', currency: 'IDR' },
  { id: 'w3', name: 'Sewa rumah', currency: 'IDR' },
  { id: 'w4', name: 'Dollar savings', currency: 'USD' },
]

export const SAMPLE_ENTRIES: readonly SampleEntry[] = [
  // w1 · Pribadi (IDR) -> Rp 4.812.500
  { id: 'e01', seq: 1, at: '2026-12-02T09:00', kind: 'income', amount: 850_000_000, walletId: 'w1', description: 'Gaji Desember', tags: ['gaji'], transferId: null, otherWalletId: null },
  { id: 'e02', seq: 2, at: '2026-12-05T18:20', kind: 'expense', amount: 38_500_000, walletId: 'w1', description: 'Bayar internet rumah', tags: ['tagihan', 'rumah'], transferId: null, otherWalletId: null },
  { id: 'e03', seq: 3, at: '2026-12-08T12:40', kind: 'expense', amount: 24_650_000, walletId: 'w1', description: 'Makan siang tim', tags: ['makan'], transferId: null, otherWalletId: null },
  { id: 'e04a', seq: 4, at: '2026-12-09T16:15', kind: 'expense', amount: 150_000_000, walletId: 'w1', description: 'Modal belanja katering', tags: ['modal'], transferId: 't0', otherWalletId: 'w2' },
  { id: 'e05', seq: 5, at: '2026-12-10T13:45', kind: 'expense', amount: 1_800_000, walletId: 'w1', description: 'Ojek ke Pasar Baru', tags: ['transport'], transferId: null, otherWalletId: null },
  { id: 'e06', seq: 6, at: '2026-12-11T08:30', kind: 'income', amount: 19_300_000, walletId: 'w1', description: 'Reimburse parkir & tol', tags: ['transport'], transferId: null, otherWalletId: null },
  { id: 'e07', seq: 7, at: '2026-12-12T07:42', kind: 'expense', amount: 18_600_000, walletId: 'w1', description: 'Belanja pasar', tags: ['dapur', 'pasar'], transferId: null, otherWalletId: null },
  { id: 'e08a', seq: 8, at: '2026-12-12T11:30', kind: 'expense', amount: 150_000_000, walletId: 'w1', description: 'Dana perbaikan atap', tags: ['rumah'], transferId: 't1', otherWalletId: 'w3' },
  { id: 'e09', seq: 9, at: '2026-12-12T12:10', kind: 'expense', amount: 4_500_000, walletId: 'w1', description: 'Coffee with Dimas', tags: ['ngopi'], transferId: null, otherWalletId: null },

  // w2 · Katering (IDR) -> Rp 12.340.000
  { id: 'e10', seq: 10, at: '2026-12-03T10:00', kind: 'income', amount: 918_700_000, walletId: 'w2', description: 'Pelunasan katering pemda', tags: ['pesanan'], transferId: null, otherWalletId: null },
  { id: 'e04b', seq: 11, at: '2026-12-09T16:15', kind: 'income', amount: 150_000_000, walletId: 'w2', description: 'Modal belanja katering', tags: ['modal'], transferId: 't0', otherWalletId: 'w1' },
  { id: 'e11', seq: 12, at: '2026-12-10T15:30', kind: 'expense', amount: 32_000_000, walletId: 'w2', description: 'Beras 25 kg, minyak 5 L', tags: ['dapur', 'belanja'], transferId: null, otherWalletId: null },
  { id: 'e12', seq: 13, at: '2026-12-11T14:10', kind: 'expense', amount: 21_200_000, walletId: 'w2', description: 'Kemasan kotak & sendok', tags: ['kemasan'], transferId: null, otherWalletId: null },
  { id: 'e13', seq: 14, at: '2026-12-12T09:15', kind: 'income', amount: 240_000_000, walletId: 'w2', description: 'DP nasi kotak 80 porsi', tags: ['pesanan'], transferId: null, otherWalletId: null },
  { id: 'e14', seq: 15, at: '2026-12-12T10:03', kind: 'expense', amount: 21_500_000, walletId: 'w2', description: 'Gas LPG 12 kg', tags: ['dapur'], transferId: null, otherWalletId: null },

  // w3 · Sewa rumah (IDR) -> -Rp 1.250.000
  { id: 'e15', seq: 16, at: '2026-12-04T11:00', kind: 'income', amount: 20_000_000, walletId: 'w3', description: 'Titipan iuran kebersihan', tags: ['rumah'], transferId: null, otherWalletId: null },
  { id: 'e16', seq: 17, at: '2026-12-11T16:05', kind: 'expense', amount: 275_000_000, walletId: 'w3', description: 'Perbaikan atap bocor', tags: ['rumah', 'perbaikan'], transferId: null, otherWalletId: null },
  { id: 'e17', seq: 18, at: '2026-12-11T19:20', kind: 'expense', amount: 20_000_000, walletId: 'w3', description: 'Token listrik PLN', tags: ['listrik'], transferId: null, otherWalletId: null },
  { id: 'e08b', seq: 19, at: '2026-12-12T11:30', kind: 'income', amount: 150_000_000, walletId: 'w3', description: 'Dana perbaikan atap', tags: ['rumah'], transferId: 't1', otherWalletId: 'w1' },

  // w4 · Dollar savings (USD) -> $1,240.50
  { id: 'e18', seq: 20, at: '2026-12-01T09:00', kind: 'income', amount: 80_749, walletId: 'w4', description: 'Client retainer Nov', tags: ['freelance'], transferId: null, otherWalletId: null },
  { id: 'e19', seq: 21, at: '2026-12-09T20:00', kind: 'income', amount: 45_000, walletId: 'w4', description: 'Freelance invoice #14', tags: ['freelance'], transferId: null, otherWalletId: null },
  { id: 'e20', seq: 22, at: '2026-12-11T08:00', kind: 'expense', amount: 1_699, walletId: 'w4', description: 'Spotify Family', tags: ['subscription'], transferId: null, otherWalletId: null },
]

export function getSampleWallet(id: string): SampleWallet {
  return SAMPLE_WALLETS.find((w) => w.id === id) ?? SAMPLE_WALLETS[0]
}

export function getSampleWalletBalance(walletId: string): number {
  let balance = 0
  for (const entry of SAMPLE_ENTRIES) {
    if (entry.walletId !== walletId) continue
    balance += entry.kind === 'income' ? entry.amount : -entry.amount
  }
  return balance
}

export function getSampleTotalsByCurrency(): Array<{ currency: string; amount: number }> {
  const totals = new Map<string, number>()
  for (const wallet of SAMPLE_WALLETS) {
    totals.set(wallet.currency, (totals.get(wallet.currency) ?? 0) + getSampleWalletBalance(wallet.id))
  }
  return Array.from(totals, ([currency, amount]) => ({ currency, amount }))
}

export function computeSampleLedger(
  walletId: string,
  opts: { range: 'all' | 'recent'; tag: string | null },
): SampleLedgerView {
  const from = opts.range === 'recent' ? '2026-12-11' : null
  const hasSubset = opts.tag !== null

  const chronological = SAMPLE_ENTRIES.filter((entry) => entry.walletId === walletId).sort((a, b) =>
    a.at === b.at ? a.seq - b.seq : a.at < b.at ? -1 : 1,
  )

  let running = 0
  let broughtForward = 0
  let hasPrior = false
  const inRange: SampleLedgerRow[] = []

  for (const entry of chronological) {
    const day = entry.at.slice(0, 10)
    const delta = entry.kind === 'income' ? entry.amount : -entry.amount
    if (from && day < from) {
      broughtForward += delta
      running += delta
      hasPrior = true
      continue
    }
    running += delta
    inRange.push({
      ...entry,
      debit: entry.kind === 'income' ? entry.amount : 0,
      credit: entry.kind === 'expense' ? entry.amount : 0,
      balance: running,
    })
  }

  const matched = opts.tag ? inRange.filter((row) => row.tags.includes(opts.tag!)) : inRange

  let totalDebit = 0
  let totalCredit = 0
  for (const row of matched) {
    totalDebit += row.debit
    totalCredit += row.credit
  }

  const closingBalance = hasSubset
    ? totalDebit - totalCredit
    : matched.length > 0
      ? matched[matched.length - 1].balance
      : broughtForward

  return {
    rows: matched.slice().reverse(),
    totalDebit,
    totalCredit,
    closingBalance,
    walletBalance: getSampleWalletBalance(walletId),
    broughtForward,
    showBroughtForward: Boolean(from) && hasPrior && !hasSubset,
    hideRunningBalance: hasSubset,
  }
}

export function formatSampleDate(iso: string, intlLocale: string): string {
  const dt = new Date(`${iso}:00`)
  const datePart = new Intl.DateTimeFormat(intlLocale, { day: '2-digit', month: 'short' }).format(dt)
  const timePart = new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(dt)
  return `${datePart}, ${timePart}`
}
