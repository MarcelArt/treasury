import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { goldPriceCache } from '#/lib/gold/price-cache'
import { deviceSettings } from '#/lib/settings/device-settings'
import { FIXED_TIME, makeGoldPriceSnapshot } from '#/test/factories'
import { FakeGoldPriceClient } from '#/test/fakes/fake-gold-price'
import { renderApp } from '#/test/render-app'
import { GoldScreen } from './GoldScreen'

const plain = (text: string | null) => text?.replace(/\u00a0/g, ' ')

const SNAPSHOT = makeGoldPriceSnapshot({
  buy: {
    antam: { '10': 16_500_000, '0.5': 900_000, '5': 8_300_000, '1': 1_700_000 },
    ubs: { '0.5': 880_000, '1': 1_680_000, '5': 8_200_000, '10': 16_300_000 },
  },
  buyBack: {
    antam: { '10': 15_800_000, '0.5': 800_000, '5': 7_900_000, '1': 1_600_000 },
    ubs: { '0.5': 780_000, '1': 1_570_000, '5': 7_750_000, '10': 15_500_000 },
  },
})

function setViewportMatches(matches: boolean) {
  window.matchMedia = (query: string): MediaQueryList => ({
    matches,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })
}

describe('GoldScreen', () => {
  it('renders portfolio summary KPIs, 1g price cards, brand filter, and holdings with exact and extrapolated buyback', async () => {
    const user = userEvent.setup()
    const client = new FakeGoldPriceClient(SNAPSHOT)

    await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: client },
      seed: async (repo) => {
        const pribadi = await repo.createWallet({ name: 'Pribadi', currency: 'IDR' })
        // 5g Antam: buy 7,500,000, exact buyback 7,900,000 -> +400,000 (+5.33%)
        await repo.addGoldHolding({
          brand: 'antam',
          weightGrams: 5,
          buyPrice: 750_000_000,
          purchasedAt: '2026-01-10T08:00:00.000Z',
          note: 'Butik Antam',
          walletId: pribadi.id,
        })
        // 1.5g UBS: buy 2,500,000, extrapolated 1.5 * 1,570,000 = 2,355,000 -> -145,000 (-5.80%)
        await repo.addGoldHolding({
          brand: 'ubs',
          weightGrams: 1.5,
          buyPrice: 250_000_000,
          purchasedAt: '2026-01-12T09:30:00.000Z',
          note: 'UBS Gift',
        })
      },
    })

    const summary = await screen.findByRole('region', { name: 'Gold portfolio' })
    await waitFor(() => expect(plain(summary.textContent)).toContain('IDR 10,255,000'))
    expect(plain(summary.textContent)).toContain('IDR 10,000,000')
    expect(plain(summary.textContent)).toContain('+IDR 255,000')
    expect(within(summary).getByText('+2.55%')).toBeInTheDocument()
    expect(within(summary).getByText('6.5 g')).toBeInTheDocument()
    expect(within(summary).getByText('2')).toBeInTheDocument()

    // Today's 1g prices
    const prices = screen.getByRole('region', { name: "Today's prices" })
    expect(plain(prices.textContent)).toContain('IDR 1,700,000')
    expect(plain(prices.textContent)).toContain('IDR 1,600,000')
    expect(plain(prices.textContent)).toContain('IDR 1,680,000')
    expect(plain(prices.textContent)).toContain('IDR 1,570,000')

    // Holdings list (newest purchasedAt first: 1.5g UBS before 5g Antam)
    const holdingsRegion = screen.getByRole('region', { name: 'Holdings' })
    const items = within(holdingsRegion).getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText('1.5 g')).toBeInTheDocument()
    expect(within(items[0]).getByText('est.')).toBeInTheDocument()
    expect(within(items[0]).getByText('UBS Gift')).toBeInTheDocument()
    expect(within(items[0]).getByText('−5.80%')).toBeInTheDocument()

    expect(within(items[1]).getByText('5 g')).toBeInTheDocument()
    expect(within(items[1]).queryByText('est.')).toBeNull()
    expect(within(items[1]).getByText('Butik Antam')).toBeInTheDocument()
    expect(within(items[1]).getByText('Linked to Pribadi')).toBeInTheDocument()
    expect(within(items[1]).getByText('+5.33%')).toBeInTheDocument()

    // Filter by Antam
    await user.click(within(holdingsRegion).getByRole('radio', { name: 'Antam' }))
    expect(within(holdingsRegion).getAllByRole('listitem')).toHaveLength(1)
    expect(within(holdingsRegion).getByText('5 g')).toBeInTheDocument()
    expect(within(holdingsRegion).queryByText('1.5 g')).toBeNull()

    // Filter back to All
    await user.click(within(holdingsRegion).getByRole('radio', { name: 'All' }))
    expect(within(holdingsRegion).getAllByRole('listitem')).toHaveLength(2)
  })

  it('opens the full denomination Price Table sorted ascending with Buy, Buyback, and Spread %', async () => {
    setViewportMatches(true)
    const user = userEvent.setup()
    const client = new FakeGoldPriceClient(SNAPSHOT)

    await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: client },
    })

    const prices = await screen.findByRole('region', { name: "Today's prices" })
    const antamCard = await within(prices).findByRole('button', { name: /Antam/i })
    await user.click(antamCard)

    const dialog = await screen.findByRole('dialog', { name: 'Antam price list' })
    const rows = within(dialog).getAllByRole('row')
    // Header + 4 denominations sorted ascending: 0.5 g, 1 g, 5 g, 10 g
    expect(rows).toHaveLength(5)
    expect(rows.slice(1).map((r) => within(r).getAllByRole('cell')[0].textContent)).toEqual([
      '0.5 g',
      '1 g',
      '5 g',
      '10 g',
    ])

    // 1 g Antam row: buy 1,700,000, buyback 1,600,000, spread = 5.88%
    const oneGramCells = within(rows[2]).getAllByRole('cell')
    expect(plain(oneGramCells[1].textContent)).toBe('IDR 1,700,000')
    expect(plain(oneGramCells[2].textContent)).toBe('IDR 1,600,000')
    expect(oneGramCells[3].textContent).toBe('5.88%')
  })

  it('masks personal gold summary & holdings in Privacy mode while keeping market prices and Price Table visible', async () => {
    setViewportMatches(true)
    const user = userEvent.setup()
    const client = new FakeGoldPriceClient(SNAPSHOT)

    await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: client },
      seed: async (repo) => {
        await repo.addGoldHolding({
          brand: 'antam',
          weightGrams: 5,
          buyPrice: 750_000_000,
          purchasedAt: '2026-01-10T08:00:00.000Z',
          note: 'Certificate A',
        })
      },
    })

    const summary = await screen.findByRole('region', { name: 'Gold portfolio' })
    await waitFor(() => expect(within(summary).getByText('+5.33%')).toBeInTheDocument())

    // Toggle global Privacy mode via ScreenHeader button
    await user.click(screen.getByRole('button', { name: 'Hide amounts' }))
    expect(deviceSettings.get().privacyMode).toBe(true)

    // Summary masks amounts, weight, and count, hides P/L badge, and neutralizes label
    expect(summary.querySelectorAll('[data-pl-badge="true"]')).toHaveLength(0)
    expect(within(summary).getByText('Profit / Loss')).toBeInTheDocument()
    expect(summary.textContent).not.toContain('7,900,000')
    expect(summary.textContent).not.toContain('7,500,000')
    expect(summary.textContent).not.toContain('5 g')
    expect(summary.querySelectorAll('[data-masked="true"]').length).toBeGreaterThanOrEqual(4)

    // Holding masks amounts and weight, hides P/L badge, keeps brand & note
    const holdingsRegion = screen.getByRole('region', { name: 'Holdings' })
    expect(holdingsRegion.querySelectorAll('[data-pl-badge="true"]')).toHaveLength(0)
    expect(holdingsRegion.textContent).not.toContain('7,500,000')
    expect(holdingsRegion.textContent).not.toContain('5 g')
    expect(within(holdingsRegion).getByText('Certificate A')).toBeInTheDocument()
    expect(holdingsRegion.querySelectorAll('[data-masked="true"]').length).toBeGreaterThanOrEqual(4)

    // Today's 1g prices remain visible (allowPrivacy={false})
    const prices = screen.getByRole('region', { name: "Today's prices" })
    expect(plain(prices.textContent)).toContain('IDR 1,700,000')
    expect(plain(prices.textContent)).toContain('IDR 1,600,000')

    // Price table remains visible in Privacy mode
    await user.click(within(prices).getByRole('button', { name: /Antam/i }))
    const dialog = await screen.findByRole('dialog', { name: 'Antam price list' })
    expect(plain(dialog.textContent)).toContain('IDR 1,700,000')
    expect(plain(dialog.textContent)).toContain('IDR 1,600,000')
  })

  it('shows inline error with Retry when network fails with no cache, without blocking holdings', async () => {
    const user = userEvent.setup()
    const client = new FakeGoldPriceClient(new Error('Network offline'))

    await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: client },
      seed: async (repo) => {
        await repo.addGoldHolding({
          brand: 'antam',
          weightGrams: 5,
          buyPrice: 750_000_000,
          purchasedAt: '2026-01-10T08:00:00.000Z',
          note: 'Offline bar',
        })
      },
    })

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText("Couldn't load gold prices.")).toBeInTheDocument()

    // Holdings still render and summary shows Prices unavailable
    const summary = screen.getByRole('region', { name: 'Gold portfolio' })
    expect(within(summary).getByText('Prices unavailable')).toBeInTheDocument()
    expect(within(summary).getByText('5 g')).toBeInTheDocument()
    expect(screen.getByText('Offline bar')).toBeInTheDocument()

    // Recover and click Retry
    client.nextResult = SNAPSHOT
    await user.click(within(alert).getByRole('button', { name: 'Retry' }))
    await waitFor(() => expect(plain(summary.textContent)).toContain('IDR 7,900,000'))
  })

  it('shows offline fallback label when cached prices exist and network fails', async () => {
    goldPriceCache.write(SNAPSHOT)
    const client = new FakeGoldPriceClient(new Error('Network offline'))

    await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: client },
    })

    const prices = await screen.findByRole('region', { name: "Today's prices" })
    await waitFor(() => expect(prices.textContent).toContain('Offline — last updated'))
    expect(plain(prices.textContent)).toContain('IDR 1,700,000')
  })

  it('renders empty state when the user has no gold holdings and lets them add, edit, and delete with Undo', async () => {
    setViewportMatches(true)
    const user = userEvent.setup()
    const fixedMs = Date.parse(FIXED_TIME)

    const { repo } = await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: new FakeGoldPriceClient(SNAPSHOT), now: () => fixedMs },
      seed: async (r) => {
        await r.createWallet({ name: 'Pribadi', currency: 'IDR' })
      },
    })

    expect(await screen.findByRole('heading', { name: 'No gold holdings yet' })).toBeInTheDocument()

    // Add via empty-state CTA inside Holdings section
    const holdingsRegion = screen.getByRole('region', { name: 'Holdings' })
    await user.click(within(holdingsRegion).getByRole('button', { name: 'Add gold' }))

    const addDialog = await screen.findByRole('dialog', { name: 'Add gold holding' })
    await user.click(within(addDialog).getByRole('button', { name: '5g' }))
    await user.type(within(addDialog).getByRole('textbox', { name: 'Buy price' }), '7500000')
    await user.click(within(addDialog).getByRole('combobox', { name: 'Also record as wallet expense' }))
    await user.click(await screen.findByRole('option', { name: 'Pribadi' }))
    await user.click(within(addDialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add gold holding' })).not.toBeInTheDocument())
    await waitFor(() => expect(within(holdingsRegion).getAllByRole('listitem')).toHaveLength(1))
    expect(within(holdingsRegion).getByText('5 g')).toBeInTheDocument()
    expect(within(holdingsRegion).getByText('Linked to Pribadi')).toBeInTheDocument()

    // Edit via row Edit button
    await user.click(within(holdingsRegion).getByRole('button', { name: 'Edit' }))
    const editDialog = await screen.findByRole('dialog', { name: 'Edit gold holding' })
    const note = within(editDialog).getByRole('textbox', { name: 'Note' })
    await user.type(note, 'Updated cert')
    await user.click(within(editDialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit gold holding' })).not.toBeInTheDocument())
    expect(await within(holdingsRegion).findByText('Updated cert')).toBeInTheDocument()

    // Delete via row Delete button -> Undo restores both holding and linked entry
    await user.click(within(holdingsRegion).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'No gold holdings yet' })).toBeInTheDocument())

    const toastEl = await screen.findByRole('status')
    expect(toastEl).toHaveTextContent('Gold holding deleted')
    await user.click(within(toastEl).getByRole('button', { name: 'Undo' }))

    await waitFor(() => expect(within(holdingsRegion).getAllByRole('listitem')).toHaveLength(1))
    expect(within(holdingsRegion).getByText('Updated cert')).toBeInTheDocument()
    const snapshot = await repo.snapshot()
    expect(snapshot.goldHoldings.filter((h) => !h.deleted)).toHaveLength(1)
    expect(snapshot.entries.filter((e) => !e.deleted)).toHaveLength(1)
  })
})

describe('GoldScreen history', () => {
  /** Three days of snapshots; the 5g Antam holding is worth 7,900,000 → 8,100,000 → 8,000,000. */
  function history() {
    const at = (day: number) => `2026-01-${String(day).padStart(2, '0')}T10:00:00.000Z`
    const snap = (id: number, day: number, buyback5g: number, buyback1g: number) =>
      makeGoldPriceSnapshot({
        id,
        retrievedAt: at(day),
        buy: { antam: { '1': buyback1g + 100_000, '5': buyback5g + 400_000 }, ubs: { '1': 1_680_000 } },
        buyBack: { antam: { '1': buyback1g, '5': buyback5g }, ubs: { '1': 1_570_000 } },
      })
    return [snap(1, 12, 7_900_000, 1_600_000), snap(2, 13, 8_100_000, 1_640_000), snap(3, 14, 8_000_000, 1_620_000)]
  }

  async function renderHistory(snapshots = history(), now = '2026-01-15T00:00:00.000Z') {
    const client = new FakeGoldPriceClient(SNAPSHOT)
    client.nextHistory = snapshots
    const rendered = await renderApp(<GoldScreen />, {
      path: '/gold',
      services: { goldPrices: client, now: () => Date.parse(now) },
      seed: async (repo) => {
        await repo.addGoldHolding({ brand: 'antam', weightGrams: 5, buyPrice: 750_000_000, purchasedAt: '2026-01-10T08:00:00.000Z' })
      },
    })
    return { ...rendered, client }
  }

  it("charts the person's gold value against what it cost, with a data table", async () => {
    await renderHistory()

    const section = await screen.findByRole('region', { name: 'History' })
    const chart = await within(section).findByRole('img', { name: 'Your gold value over time' })
    expect(chart).toBeInTheDocument()
    // The readout leads with the latest value and its profit against the cost.
    expect(plain(section.textContent)).toContain('IDR 8,000,000')
    expect(plain(section.textContent)).toContain('+IDR 500,000')
    expect(within(section).getByText('(+6.67%)')).toBeInTheDocument()

    const table = within(section).getByRole('table', { name: 'Chart data' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows.map((row) => plain(within(row).getAllByRole('cell')[0].textContent))).toEqual([
      'IDR 7,900,000',
      'IDR 8,100,000',
      'IDR 8,000,000',
    ])
  })

  it('switches to the public price per gram, which stays visible in privacy mode', async () => {
    const user = userEvent.setup()
    deviceSettings.update({ privacyMode: true })
    await renderHistory()

    const section = await screen.findByRole('region', { name: 'History' })
    await within(section).findByRole('img', { name: 'Your gold value over time' })
    // Personal value is masked, the line's shape stays.
    expect(section.textContent).not.toContain('8,000,000')

    await user.click(within(section).getByRole('radio', { name: 'Price per gram' }))
    await within(section).findByRole('img', { name: 'Antam price per gram over time' })
    expect(plain(section.textContent)).toContain('IDR 1,620,000')
    expect(plain(section.textContent)).toContain('+IDR 20,000')
    expect(section.textContent).toContain('since Jan 12, 2026')
  })

  it('says when price history begins while there is only one snapshot', async () => {
    await renderHistory(history().slice(0, 1))

    const section = await screen.findByRole('region', { name: 'History' })
    await waitFor(() => expect(section.textContent).toContain('Price history starts Jan 12, 2026'))
    expect(within(section).queryByRole('img')).toBeNull()
    // Ranges mean nothing yet, so they stay hidden.
    expect(within(section).queryByRole('radiogroup', { name: 'Range' })).toBeNull()
  })

  it('tells a range without prices apart from history that has not started', async () => {
    // Every snapshot is older than the default 3-month range.
    await renderHistory(history(), '2026-06-01T00:00:00.000Z')

    const section = await screen.findByRole('region', { name: 'History' })
    await waitFor(() => expect(section.textContent).toContain('Fewer than two prices fall in this range'))
    expect(section.textContent).not.toContain('Price history starts')
    expect(within(section).getByRole('radiogroup', { name: 'Range' })).toBeInTheDocument()
  })
})
