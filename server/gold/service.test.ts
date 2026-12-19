// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  scrapeAndStoreGoldPrices,
  seedGoldPricesIfEmpty,
  type GoldPriceStore,
} from './service'
import type { GoldPriceSnapshot } from './types'

const SAMPLE_HARGA_EMAS_HTML = `
  <table>
    <thead><tr><th>Satuan</th><th>Jual</th><th>Beli</th></tr></thead>
    <tbody><tr><td>1</td><td>1.845.000</td><td>1.780.000</td></tr></tbody>
  </table>
  <table>
    <thead><tr><th>Satuan</th><th>Antam</th></tr></thead>
    <tbody>
      <tr><td>1</td><td>1.910.000</td></tr>
      <tr><td colspan="2"><span>Harga pembelian kembali: Rp 1.750.000</span></td></tr>
    </tbody>
  </table>`

function createMemoryStore(initial: GoldPriceSnapshot[] = []): GoldPriceStore & {
  rows: GoldPriceSnapshot[]
} {
  const rows = [...initial]
  let nextId = rows.reduce((max, row) => Math.max(max, row.id), 0) + 1

  return {
    rows,
    async getLatest() {
      return rows.at(-1) ?? null
    },
    async listAll() {
      return [...rows]
    },
    async insert(input) {
      const inserted: GoldPriceSnapshot = { id: nextId++, ...input }
      rows.push(inserted)
      return inserted
    },
  }
}

const silentLogger = {
  info: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
}

describe('gold price service', () => {
  it('retries transient fetch failures with exponential backoff and stores snapshot on success', async () => {
    const store = createMemoryStore()
    const delays: number[] = []
    const fetchHtml = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('network timeout 1'))
      .mockRejectedValueOnce(new Error('network timeout 2'))
      .mockResolvedValueOnce(SAMPLE_HARGA_EMAS_HTML)

    const snapshot = await scrapeAndStoreGoldPrices({
      store,
      fetchHtml,
      sourceUrl: 'https://harga-emas.org',
      now: () => new Date('2026-12-19T05:00:00.000Z'),
      retries: 3,
      backoffMs: 2_000,
      sleep: async (ms) => {
        delays.push(ms)
      },
      logger: silentLogger,
    })

    expect(fetchHtml).toHaveBeenCalledTimes(3)
    expect(delays).toEqual([2_000, 4_000])
    expect(store.rows).toHaveLength(1)
    expect(snapshot.id).toBe(1)
    expect(snapshot.retrievedAt).toBe('2026-12-19T05:00:00.000Z')
    expect(snapshot.buy.antam['1']).toBe(1_910_000)
    expect(snapshot.buyBack.ubs['1']).toBe(1_780_000)
  })

  it('throws and leaves store unchanged when all retry attempts fail', async () => {
    const store = createMemoryStore()
    const delays: number[] = []
    const fetchHtml = vi
      .fn<() => Promise<string>>()
      .mockRejectedValue(new Error('upstream down'))

    await expect(
      scrapeAndStoreGoldPrices({
        store,
        fetchHtml,
        sourceUrl: 'https://harga-emas.org',
        retries: 3,
        backoffMs: 2_000,
        sleep: async (ms) => {
          delays.push(ms)
        },
        logger: silentLogger,
      }),
    ).rejects.toThrow('upstream down')

    expect(fetchHtml).toHaveBeenCalledTimes(3)
    expect(delays).toEqual([2_000, 4_000])
    expect(store.rows).toHaveLength(0)
  })

  it('seedGoldPricesIfEmpty skips scraping when store already has a snapshot', async () => {
    const existing: GoldPriceSnapshot = {
      id: 7,
      retrievedAt: '2026-12-18T10:00:00.000Z',
      sources: ['https://harga-emas.org'],
      buy: { antam: { '1': 1_900_000 }, ubs: { '1': 1_840_000 } },
      buyBack: { antam: { '1': 1_740_000 }, ubs: { '1': 1_770_000 } },
    }
    const store = createMemoryStore([existing])
    const fetchHtml = vi.fn<() => Promise<string>>().mockResolvedValue(SAMPLE_HARGA_EMAS_HTML)

    const seeded = await seedGoldPricesIfEmpty({
      store,
      fetchHtml,
      sourceUrl: 'https://harga-emas.org',
      sleep: async () => {},
      logger: silentLogger,
    })

    expect(seeded).toBeNull()
    expect(fetchHtml).not.toHaveBeenCalled()
    expect(store.rows).toHaveLength(1)
  })

  it('seedGoldPricesIfEmpty scrapes and inserts one snapshot when store is empty', async () => {
    const store = createMemoryStore()
    const fetchHtml = vi.fn<() => Promise<string>>().mockResolvedValue(SAMPLE_HARGA_EMAS_HTML)

    const seeded = await seedGoldPricesIfEmpty({
      store,
      fetchHtml,
      sourceUrl: 'https://harga-emas.org',
      now: () => new Date('2026-12-19T02:00:00.000Z'),
      sleep: async () => {},
      logger: silentLogger,
    })

    expect(fetchHtml).toHaveBeenCalledTimes(1)
    expect(store.rows).toHaveLength(1)
    expect(seeded).toEqual(store.rows[0])
  })
})
