// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { GoldPriceStore } from '../../gold/service'
import type { GoldPriceSnapshot } from '../../gold/types'
import { createLatestHandler } from './latest.get'

const SAMPLE_SNAPSHOT: GoldPriceSnapshot = {
  id: 1,
  retrievedAt: '2026-12-19T02:00:00.000Z',
  sources: ['https://harga-emas.org'],
  buy: {
    antam: { '1': 1_910_000 },
    ubs: { '1': 1_845_000 },
  },
  buyBack: {
    antam: { '1': 1_750_000 },
    ubs: { '1': 1_780_000 },
  },
}

function makeStore(latest: GoldPriceSnapshot | null): GoldPriceStore {
  return {
    async getLatest() {
      return latest
    },
    async listAll() {
      return latest ? [latest] : []
    },
    async insert() {
      throw new Error('insert should not be called by GET /latest')
    },
  }
}

describe('GET /api/gold-prices/latest', () => {
  it('returns 503 when no snapshot is stored yet', async () => {
    const handler = createLatestHandler(makeStore(null))
    const response = await handler.fetch(new Request('http://localhost/api/gold-prices/latest'))

    expect(response.status).toBe(503)
  })

  it('returns 503 when database is not configured', async () => {
    const handler = createLatestHandler(null)
    const response = await handler.fetch(new Request('http://localhost/api/gold-prices/latest'))

    expect(response.status).toBe(503)
  })

  it('returns 200 JSON matching GoldPriceSnapshot with cache-control header', async () => {
    const handler = createLatestHandler(makeStore(SAMPLE_SNAPSHOT))
    const response = await handler.fetch(new Request('http://localhost/api/gold-prices/latest'))

    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('public, max-age=300')
    expect(await response.json()).toEqual(SAMPLE_SNAPSHOT)
  })
})
