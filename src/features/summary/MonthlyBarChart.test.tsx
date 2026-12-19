import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { renderApp } from '#/test/render-app'
import { deviceSettings } from '#/lib/settings/device-settings'
import { MonthlyBarChart } from './MonthlyBarChart'
import type { MonthPoint } from './MonthlyBarChart'

const SERIES: MonthPoint[] = [
  { month: '2026-07', income: 50_000_000, expense: 30_000_000 },
  { month: '2026-08', income: 0, expense: 20_000_000 },
  { month: '2026-09', income: 40_000_000, expense: 45_000_000 },
  { month: '2026-10', income: 60_000_000, expense: 10_000_000 },
  { month: '2026-11', income: 0, expense: 0 },
  { month: '2026-12', income: 100_000_000, expense: 10_000_000 },
]

function bars(container: HTMLElement) {
  return [...container.querySelectorAll<SVGRectElement>('rect[data-series]')].map((rect) => ({
    month: rect.closest('[data-month]')?.getAttribute('data-month'),
    series: rect.dataset.series,
    height: Number(rect.getAttribute('height')),
  }))
}

describe('MonthlyBarChart', () => {
  it('(a) draws an income and an expense bar per month, scaled to the largest value', async () => {
    const { container } = await renderApp(
      <MonthlyBarChart series={SERIES} currency="IDR" selectedMonth="2026-12" onSelectMonth={() => {}} />,
    )

    const drawn = bars(container)
    expect(drawn).toHaveLength(12)
    expect(drawn.filter((b) => b.series === 'income').map((b) => b.month)).toEqual(SERIES.map((p) => p.month))

    const tallest = drawn.reduce((a, b) => (b.height > a.height ? b : a))
    expect(tallest).toMatchObject({ month: '2026-12', series: 'income' })
    // Zero draws nothing; a small value still shows.
    expect(drawn.find((b) => b.month === '2026-08' && b.series === 'income')?.height).toBe(0)
    expect(drawn.find((b) => b.month === '2026-10' && b.series === 'expense')?.height).toBeGreaterThan(0)
    expect(screen.queryByText('No income or expenses in these 6 months.')).not.toBeInTheDocument()
  })

  it('(b) summarizes the selected month in its label, with a hidden table of every value', async () => {
    await renderApp(<MonthlyBarChart series={SERIES} currency="IDR" selectedMonth="2026-12" onSelectMonth={() => {}} />)

    const chart = screen.getByRole('img')
    const label = chart.getAttribute('aria-label')?.replace(/ /g, ' ')
    expect(label).toContain('Income and expense per month in IDR')
    expect(label).toContain('December 2026: income IDR 1,000,000, expense IDR 100,000')

    const table = screen.getByRole('table', { name: 'Income and expense per month in IDR' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(7)
    expect(rows.at(-1)?.textContent?.replace(/ /g, ' ')).toBe('December 2026IDR 1,000,000IDR 100,000')
  })

  it('(c) clicking a month column selects that month', async () => {
    const user = userEvent.setup()
    const onSelectMonth = vi.fn()
    await renderApp(<MonthlyBarChart series={SERIES} currency="IDR" selectedMonth="2026-12" onSelectMonth={onSelectMonth} />)

    const october = screen.getByRole('button', { name: /^October 2026:/ })
    await user.click(october)
    expect(onSelectMonth).toHaveBeenCalledWith('2026-10')
    expect(screen.getByRole('button', { name: /^December 2026:/ })).toHaveAttribute('aria-current', 'true')
    expect(october).not.toHaveAttribute('aria-current')
  })

  it('(d) all zeros: flat bars and an empty-state message, no division by zero', async () => {
    const zeros = SERIES.map((p) => ({ ...p, income: 0, expense: 0 }))
    const { container } = await renderApp(
      <MonthlyBarChart series={zeros} currency="USD" selectedMonth="2026-12" onSelectMonth={() => {}} />,
    )

    const drawn = bars(container)
    expect(drawn).toHaveLength(12)
    expect(drawn.every((b) => b.height === 0)).toBe(true)
    for (const rect of container.querySelectorAll('rect[data-series]')) {
      expect(rect.getAttribute('y')).not.toMatch(/NaN|Infinity/)
    }
    expect(screen.getByText('No income or expenses in these 6 months.')).toBeInTheDocument()
    expect(screen.getByRole('img')).toHaveAccessibleName(/No income or expenses in these 6 months/)
  })

  it('(e) masks SVG aria-label, scale label, hover readout, and sr-only table when privacyMode is true', async () => {
    deviceSettings.update({ privacyMode: true })
    const { container } = await renderApp(
      <MonthlyBarChart series={SERIES} currency="IDR" selectedMonth="2026-12" onSelectMonth={() => {}} />,
    )

    const chart = screen.getByRole('img')
    const label = chart.getAttribute('aria-label') ?? ''
    expect(label).toContain('December 2026: income ••••••, expense ••••••')
    expect(label).not.toMatch(/1,000,000|100,000/)

    const scaleText = container.querySelector('svg g > text')
    expect(scaleText?.textContent).toBe('••••••')

    expect(container.querySelector('.text-income')).toBeNull()
    expect(container.querySelector('.text-expense')).toBeNull()

    const table = screen.getByRole('table', { name: 'Income and expense per month in IDR' })
    const rows = within(table).getAllByRole('row')
    expect(rows.at(-1)?.textContent).toBe('December 2026••••••••••••')
    expect(container.textContent).not.toMatch(/1,000,000|100,000|500,000|300,000/)
  })
})
