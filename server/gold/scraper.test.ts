// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  fetchHargaEmasOrg,
  normalizeUbsWeights,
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

  it('normalizes decimal-stripped UBS weights (×10 and ×100) using Antam 1g buyback reference', () => {
    const decimalStrippedHtml = `<!doctype html>
      <html>
        <body>
          <table>
            <thead>
              <tr><th>Satuan</th><th>Jual</th><th>Beli</th></tr>
            </thead>
            <tbody>
              <tr><td>1</td><td>305.200</td><td>211.200</td></tr>
              <tr><td>5</td><td>1.226.000</td><td>1.056.000</td></tr>
              <tr><td>10</td><td>2.272.000</td><td>2.112.000</td></tr>
              <tr><td>20</td><td>4.481.000</td><td>4.224.000</td></tr>
              <tr><td>25</td><td>687.200</td><td>528.000</td></tr>
              <tr><td>30</td><td>6.713.000</td><td>6.336.000</td></tr>
              <tr><td>40</td><td>8.915.000</td><td>8.448.000</td></tr>
              <tr><td>50</td><td>11.014.000</td><td>-</td></tr>
              <tr><td>100</td><td>21.850.000</td><td>21.120.000</td></tr>
              <tr><td>250</td><td>54.501.000</td><td>52.800.000</td></tr>
              <tr><td>500</td><td>108.583.000</td><td>105.600.000</td></tr>
              <tr><td>1000</td><td>217.000.000</td><td>211.200.000</td></tr>
            </tbody>
          </table>
          <table>
            <thead>
              <tr><th>Satuan</th><th>Antam</th></tr>
            </thead>
            <tbody>
              <tr><td>1</td><td>2.690.000</td></tr>
              <tr><td colspan="2"><span>Harga pembelian kembali: Rp 2.421.000</span></td></tr>
            </tbody>
          </table>
        </body>
      </html>`

    const snapshot = parseGoldPriceSnapshot(
      decimalStrippedHtml,
      'https://harga-emas.org',
      '2026-12-19T11:30:00.000Z',
    )

    expect(snapshot.buy.ubs).toEqual({
      '0.1': 305_200,
      '0.25': 687_200,
      '0.5': 1_226_000,
      '1': 2_272_000,
      '2': 4_481_000,
      '3': 6_713_000,
      '4': 8_915_000,
      '10': 21_850_000,
      '25': 54_501_000,
      '50': 108_583_000,
      '100': 217_000_000,
    })
    expect(snapshot.buyBack.ubs).toEqual({
      '0.1': 211_200,
      '0.25': 528_000,
      '0.5': 1_056_000,
      '1': 2_112_000,
      '2': 4_224_000,
      '3': 6_336_000,
      '4': 8_448_000,
      '10': 21_120_000,
      '25': 52_800_000,
      '50': 105_600_000,
      '100': 211_200_000,
    })
  })

  it('normalizes comma-decimal UBS weights and leaves unshifted weights unchanged', () => {
    const normalized = normalizeUbsWeights(
      {
        jual: { '0,1': 305_200, '0,25': 687_200, '1': 2_272_000 },
        beli: { '0,1': 211_200, '0,25': 528_000, '1': 2_112_000 },
      },
      2_421_000,
    )

    expect(normalized).toEqual({
      jual: { '0.1': 305_200, '0.25': 687_200, '1': 2_272_000 },
      beli: { '0.1': 211_200, '0.25': 528_000, '1': 2_112_000 },
    })
  })

  it('prefers unshifted rows on key collision and rejects wholly implausible UBS tables', () => {
    const collided = normalizeUbsWeights(
      {
        jual: { '1': 2_300_000, '10': 2_272_000 },
        beli: { '1': 2_150_000, '10': 2_112_000 },
      },
      2_421_000,
    )
    expect(collided).toEqual({
      jual: { '1': 2_300_000 },
      beli: { '1': 2_150_000 },
    })

    expect(() =>
      normalizeUbsWeights(
        {
          jual: { '1': 1_000 },
          beli: { '1': 500 },
        },
        2_421_000,
      ),
    ).toThrow(/no valid price rows after weight normalization/i)
  })

  it('derives Antam reference per-gram price even when 1g Antam row is absent', () => {
    const htmlWithoutAntam1g = `
      <table>
        <thead><tr><th>Satuan</th><th>Jual</th><th>Beli</th></tr></thead>
        <tbody>
          <tr><td>10</td><td>2.272.000</td><td>2.112.000</td></tr>
          <tr><td>25</td><td>687.200</td><td>528.000</td></tr>
        </tbody>
      </table>
      <table>
        <thead><tr><th>Satuan</th><th>Antam</th></tr></thead>
        <tbody>
          <tr><td>5</td><td>13.200.000</td></tr>
          <tr><td colspan="2"><span>Harga pembelian kembali: Rp 2.421.000</span></td></tr>
        </tbody>
      </table>`

    const snapshot = parseGoldPriceSnapshot(
      htmlWithoutAntam1g,
      'https://harga-emas.org',
      '2026-12-19T11:30:00.000Z',
    )

    expect(snapshot.buy.ubs).toEqual({ '0.25': 687_200, '1': 2_272_000 })
    expect(snapshot.buyBack.ubs).toEqual({ '0.25': 528_000, '1': 2_112_000 })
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
