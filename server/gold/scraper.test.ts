// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  fetchHargaEmasOrg,
  parseGoldPriceSnapshot,
  scrapeAntamGoldPrices,
  scrapeUbsGoldPrices,
} from './scraper'

const SAMPLE_HARGA_EMAS_HTML = `<!doctype html>
<html>
  <body>
    <section>
      <table>
        <thead>
          <tr>
            <th><span>Satuan</span></th>
            <th><span>Jual</span></th>
            <th><span>Beli</span></th>
          </tr>
        </thead>
        <tbody>
          <tr><td>0.5</td><td>965.000</td><td>890.000</td></tr>
          <tr><td>1</td><td>1.845.000</td><td>1.780.000</td></tr>
          <tr><td>5</td><td>9.010.000</td><td>8.850.000</td></tr>
          <tr><td>10</td><td>-</td><td>0</td></tr>
          <tr><td></td><td>100.000</td><td>90.000</td></tr>
          <tr><td>25</td><td>45.000.000</td></tr>
        </tbody>
      </table>

      <table>
        <thead>
          <tr>
            <th><span>Satuan</span></th>
            <th><span>Antam</span></th>
          </tr>
        </thead>
        <tbody>
          <tr><td>0.5</td><td>1.005.000</td></tr>
          <tr><td>1</td><td>1.910.000</td></tr>
          <tr><td>2</td><td>3.760.000</td></tr>
          <tr><td>5</td><td>9.325.000</td></tr>
          <tr><td>Catatan</td><td>-</td></tr>
          <tr><td>Update 19 Des</td><td>1.910.000</td></tr>
          <tr>
            <td colspan="2">
              <span>Harga pembelian kembali (buyback): Rp 1.750.001 / gram</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </body>
</html>`

describe('gold price HTML scraper', () => {
  it('parses UBS buy and buyback prices as IDR integers and rejects invalid rows', () => {
    const ubs = scrapeUbsGoldPrices(SAMPLE_HARGA_EMAS_HTML)

    expect(ubs).toEqual({
      jual: {
        '0.5': 965_000,
        '1': 1_845_000,
        '5': 9_010_000,
      },
      beli: {
        '0.5': 890_000,
        '1': 1_780_000,
        '5': 8_850_000,
      },
    })
  })

  it('parses Antam prices, skips non-numeric rows, and rounds buyback by weight', () => {
    const antam = scrapeAntamGoldPrices(SAMPLE_HARGA_EMAS_HTML)

    expect(antam).toEqual({
      jual: {
        '0.5': 1_005_000,
        '1': 1_910_000,
        '2': 3_760_000,
        '5': 9_325_000,
      },
      beli: {
        '0.5': Math.round(0.5 * 1_750_001),
        '1': 1_750_001,
        '2': 3_500_002,
        '5': 8_750_005,
      },
    })
  })

  it('falls back to jual when Antam buyback note is absent', () => {
    const htmlWithoutBuyback = `
      <table>
        <thead><tr><th>Satuan</th><th>Antam</th></tr></thead>
        <tbody>
          <tr><td>0.5</td><td>1.005.000</td></tr>
          <tr><td>1</td><td>1.910.000</td></tr>
        </tbody>
      </table>`

    const antam = scrapeAntamGoldPrices(htmlWithoutBuyback)
    expect(antam.beli).toEqual(antam.jual)
  })

  it('assembles a GoldPriceSnapshot payload with buy=jual and buyBack=beli', () => {
    const snapshot = parseGoldPriceSnapshot(
      SAMPLE_HARGA_EMAS_HTML,
      'https://harga-emas.org',
      '2026-12-19T02:00:00.000Z',
    )

    expect(snapshot).toEqual({
      retrievedAt: '2026-12-19T02:00:00.000Z',
      sources: ['https://harga-emas.org'],
      buy: {
        antam: {
          '0.5': 1_005_000,
          '1': 1_910_000,
          '2': 3_760_000,
          '5': 9_325_000,
        },
        ubs: {
          '0.5': 965_000,
          '1': 1_845_000,
          '5': 9_010_000,
        },
      },
      buyBack: {
        antam: {
          '0.5': 875_001,
          '1': 1_750_001,
          '2': 3_500_002,
          '5': 8_750_005,
        },
        ubs: {
          '0.5': 890_000,
          '1': 1_780_000,
          '5': 8_850_000,
        },
      },
    })
  })

  it('throws when UBS or Antam table is missing or yields no valid rows', () => {
    expect(() => scrapeUbsGoldPrices('<html><body></body></html>')).toThrow(
      /UBS gold table not found/i,
    )
    expect(() => scrapeAntamGoldPrices('<html><body></body></html>')).toThrow(
      /Antam gold table not found/i,
    )

    const emptyUbsHtml = `
      <table>
        <thead><tr><th>Satuan</th><th>Jual</th><th>Beli</th></tr></thead>
        <tbody><tr><td>1</td><td>-</td><td>0</td></tr></tbody>
      </table>`
    expect(() => scrapeUbsGoldPrices(emptyUbsHtml)).toThrow(/no valid price rows/i)

    const emptyAntamHtml = `
      <table>
        <thead><tr><th>Satuan</th><th>Antam</th></tr></thead>
        <tbody><tr><td>Header</td><td>1.000.000</td></tr></tbody>
      </table>`
    expect(() => scrapeAntamGoldPrices(emptyAntamHtml)).toThrow(/no valid price rows/i)
  })

  it('fetches HTML with a User-Agent header and throws on HTTP errors', async () => {
    const okFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('<html>ok</html>', { status: 200 }),
    )
    const html = await fetchHargaEmasOrg('https://harga-emas.org', okFetch)
    expect(html).toBe('<html>ok</html>')
    expect(okFetch).toHaveBeenCalledWith(
      'https://harga-emas.org',
      expect.objectContaining({
        headers: expect.objectContaining({ 'user-agent': expect.stringContaining('Treasury') }),
      }),
    )

    const errorFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('upstream error', { status: 503 }),
    )
    await expect(fetchHargaEmasOrg('https://harga-emas.org', errorFetch)).rejects.toThrow(
      /HTTP 503/,
    )
  })
})
