import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link } from '@tanstack/react-router'
import { renderWithRouter } from './render'

describe('test harness', () => {
  it('provides IndexedDB', async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('probe')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    expect(db.name).toBe('probe')
    db.close()
  })

  it('registers the jest-dom matchers', () => {
    render(<button disabled>x</button>)
    expect(screen.getByRole('button')).toBeDisabled()
  })

  it('renders an element inside the router helper', async () => {
    await renderWithRouter(<p>hello</p>)
    expect(await screen.findByText('hello')).toBeInTheDocument()
  })

  it('navigates to an extra path from the router helper', async () => {
    const user = userEvent.setup()
    await renderWithRouter(
      // @ts-expect-error '/x' exists only in this test's route tree, not in the app's registered routes
      <Link to="/x">go</Link>,
      { extraPaths: ['/x'] },
    )
    await user.click(await screen.findByText('go'))
    expect(await screen.findByTestId('route:/x')).toBeInTheDocument()
  })

  // These two run in order: the first writes, the second checks that the
  // afterEach in setup.ts cleared storage in between.
  it('writes to localStorage', () => {
    localStorage.setItem('a', '1')
    expect(localStorage.getItem('a')).toBe('1')
  })

  it('starts each test with empty localStorage', () => {
    expect(localStorage.getItem('a')).toBeNull()
  })
})
