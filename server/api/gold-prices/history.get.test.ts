// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { downsampleHistory, wibDay } from '../../gold/history'
import type { GoldPriceStore } from '../../gold/service'
import type { GoldPriceSnapshot } from '../../gold/types'
import { createHistoryHandler } from './history.get'

function snapshot(id: number, retrievedAt: string, antam1g = 2_000_000): GoldPriceSnapshot {
  return {
    id,
    retrievedAt,
    sources: ['https://harga-emas.org'],
    buy: { antam: { '1': antam1g + 150_000 }, ubs: { '1': antam1g + 100_000 } },
    buyBack: { antam: { '1': antam1g }, ubs: { '1': antam1g - 50_000 } },
  }
}

function makeStore(rows: GoldPriceSnapshot[]): GoldPriceStore {
  return {
    async getLatest() {
      return rows.at(-1) ?? null
    },
    async listAll() {
      return [...rows]
    },
    async insert() {
      throw new Error('insert should not be called by GET /history')
    },
  }
}

describe('wibDay', () => {
  it('uses the Jakarta calendar day (UTC+7)', () => {
    expect(wibDay('2026-12-18T16:59:59.000Z')).toBe('2026-12-18')
    expect(wibDay('2026-12-18T17:00:00.000Z')).toBe('2026-12-19')
  })
})

describe('downsampleHistory', () => {
  const now = new Date('2026-12-19T12:00:00.000Z')

  it('keeps every recent snapshot and the last snapshot of each older WIB day', () => {
    const rows = [
      // 2026-10-01 WIB: three scrapes, only the 17:00 one survives
      snapshot(1, '2026-10-01T02:00:00.000Z'),
      snapshot(2, '2026-10-01T05:00:00.000Z'),
      snapshot(3, '2026-10-01T10:00:00.000Z'),
      // 2026-10-02 WIB: one scrape
      snapshot(4, '2026-10-02T02:00:00.000Z'),
      // within the last 35 days: all kept
      snapshot(5, '2026-12-18T02:00:00.000Z'),
      snapshot(6, '2026-12-18T05:00:00.000Z'),
      snapshot(7, '2026-12-18T10:00:00.000Z'),
    ]
    expect(downsampleHistory(rows, now).map((s) => s.id)).toEqual([3, 4, 5, 6, 7])
  })

  it('returns an empty list for no snapshots', () => {
    expect(downsampleHistory([], now)).toEqual([])
  })
})

describe('GET /api/gold-prices/history', () => {
  it('returns 503 when the database is not configured', async () => {
    const handler = createHistoryHandler(null)
    const response = await handler.fetch(new Request('http://localhost/api/gold-prices/history'))
    expect(response.status).toBe(503)
  })

  it('returns an empty list when nothing is stored yet', async () => {
    const handler = createHistoryHandler(makeStore([]))
    const response = await handler.fetch(new Request('http://localhost/api/gold-prices/history'))
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ snapshots: [] })
  })

  it('returns thinned snapshots oldest first with a cache-control header', async () => {
    const rows = [
      snapshot(1, '2026-10-01T02:00:00.000Z'),
      snapshot(2, '2026-10-01T10:00:00.000Z'),
      snapshot(3, '2026-12-19T02:00:00.000Z'),
    ]
    const handler = createHistoryHandler(makeStore(rows), () => new Date('2026-12-19T12:00:00.000Z'))
    const response = await handler.fetch(new Request('http://localhost/api/gold-prices/history'))

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('public, max-age=300')
    expect(await response.json()).toEqual({ snapshots: [rows[1], rows[2]] })
  })
})
