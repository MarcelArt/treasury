// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import type { GoldPriceStore } from '../../gold/service'
import type { GoldPriceSnapshot } from '../../gold/types'
import { createRefreshHandler } from './refresh.post'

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

function createMemoryStore(): GoldPriceStore & { rows: GoldPriceSnapshot[] } {
  const rows: GoldPriceSnapshot[] = []
  let nextId = 1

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

describe('POST /api/gold-prices/refresh', () => {
  it('returns 404 when GOLD_REFRESH_SECRET is unset', async () => {
    const store = createMemoryStore()
    const fetchHtml = vi.fn<() => Promise<string>>().mockResolvedValue(SAMPLE_HARGA_EMAS_HTML)
    const handler = createRefreshHandler({
      secret: undefined,
      store,
      fetchHtml,
      sleep: async () => {},
    })

    const response = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', { method: 'POST' }),
    )

    expect(response.status).toBe(404)
    expect(fetchHtml).not.toHaveBeenCalled()
    expect(store.rows).toHaveLength(0)
  })

  it('returns 401 when Authorization header is missing or invalid', async () => {
    const store = createMemoryStore()
    const fetchHtml = vi.fn<() => Promise<string>>().mockResolvedValue(SAMPLE_HARGA_EMAS_HTML)
    const handler = createRefreshHandler({
      secret: 'super-secret-token',
      store,
      fetchHtml,
      sleep: async () => {},
    })

    const missingAuth = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', { method: 'POST' }),
    )
    expect(missingAuth.status).toBe(401)

    const wrongToken = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', {
        method: 'POST',
        headers: { authorization: 'Bearer wrong-token' },
      }),
    )
    expect(wrongToken.status).toBe(401)

    const sameLengthWrongToken = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', {
        method: 'POST',
        headers: { authorization: 'Bearer super-secret-tokeX' },
      }),
    )
    expect(sameLengthWrongToken.status).toBe(401)

    const wrongScheme = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', {
        method: 'POST',
        headers: { authorization: 'Basic super-secret-token' },
      }),
    )
    expect(wrongScheme.status).toBe(401)

    expect(fetchHtml).not.toHaveBeenCalled()
    expect(store.rows).toHaveLength(0)
  })

  it('scrapes, inserts a snapshot, and returns 200 JSON on valid Bearer token', async () => {
    const store = createMemoryStore()
    const fetchHtml = vi.fn<() => Promise<string>>().mockResolvedValue(SAMPLE_HARGA_EMAS_HTML)
    const handler = createRefreshHandler({
      secret: 'super-secret-token',
      store,
      fetchHtml,
      sourceUrl: 'https://harga-emas.org',
      now: () => new Date('2026-12-19T10:00:00.000Z'),
      sleep: async () => {},
    })

    const response = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', {
        method: 'POST',
        headers: { authorization: 'Bearer super-secret-token' },
      }),
    )

    expect(response.status).toBe(200)
    expect(fetchHtml).toHaveBeenCalledTimes(1)
    expect(store.rows).toHaveLength(1)

    const body = (await response.json()) as GoldPriceSnapshot
    expect(body).toEqual(store.rows[0])
    expect(body.retrievedAt).toBe('2026-12-19T10:00:00.000Z')
    expect(body.buy.antam['1']).toBe(1_910_000)
    expect(body.buyBack.ubs['1']).toBe(1_780_000)
  })

  it('returns 502 when upstream scraping fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const store = createMemoryStore()
    const fetchHtml = vi.fn<() => Promise<string>>().mockRejectedValue(new Error('upstream 500'))
    const handler = createRefreshHandler({
      secret: 'super-secret-token',
      store,
      fetchHtml,
      retries: 2,
      sleep: async () => {},
    })

    const response = await handler.fetch(
      new Request('http://localhost/api/gold-prices/refresh', {
        method: 'POST',
        headers: { authorization: 'Bearer super-secret-token' },
      }),
    )

    expect(response.status).toBe(502)
    expect(store.rows).toHaveLength(0)
  })
})
