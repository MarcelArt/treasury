import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Toaster } from './Toaster'
import { DEFAULT_TOAST_MS, toast } from './toast-store'

describe('Toaster', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows a toast in a polite live region and hides it after its time', () => {
    vi.useFakeTimers()
    const { container } = render(<Toaster />)
    expect(container.querySelector('[aria-live="polite"]')).toBeEmptyDOMElement()

    act(() => void toast.show({ message: 'Entry saved' }))
    expect(screen.getByRole('status')).toHaveTextContent('Entry saved')

    act(() => vi.advanceTimersByTime(DEFAULT_TOAST_MS - 1))
    expect(screen.getByRole('status')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('replaces the current toast with a new one, which starts its own time', () => {
    vi.useFakeTimers()
    render(<Toaster />)

    act(() => void toast.show({ message: 'First', durationMs: 1000 }))
    act(() => vi.advanceTimersByTime(900))
    act(() => void toast.show({ message: 'Second', durationMs: 1000 }))
    act(() => vi.advanceTimersByTime(900))
    expect(screen.getByRole('status')).toHaveTextContent('Second')
    act(() => vi.advanceTimersByTime(100))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('runs the action once and closes', () => {
    const onAction = vi.fn()
    render(<Toaster />)

    act(() => void toast.show({ message: 'Entry deleted', action: { label: 'Undo', onAction } }))
    const status = screen.getByRole('status')
    expect(status).toHaveClass('bg-popover', 'text-popover-foreground', 'border-border')

    const undoButton = screen.getByRole('button', { name: 'Undo' })
    expect(undoButton).toHaveAttribute('data-slot', 'button')
    expect(undoButton).toHaveAttribute('data-variant', 'outline')
    expect(undoButton).toHaveAttribute('data-size', 'sm')

    fireEvent.click(undoButton)

    expect(onAction).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('waits while the pointer is over the toast', () => {
    vi.useFakeTimers()
    render(<Toaster />)

    act(() => void toast.show({ message: 'Entry deleted', durationMs: 1000 }))
    fireEvent.pointerEnter(screen.getByRole('status'))
    act(() => vi.advanceTimersByTime(5000))
    expect(screen.getByRole('status')).toBeInTheDocument()

    fireEvent.pointerLeave(screen.getByRole('status'))
    act(() => vi.advanceTimersByTime(1000))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('keeps a toast without an end until it is dismissed', () => {
    vi.useFakeTimers()
    render(<Toaster />)

    let id = 0
    act(() => void (id = toast.show({ message: 'Update available', durationMs: Infinity })))
    act(() => vi.advanceTimersByTime(60_000))
    expect(screen.getByRole('status')).toHaveTextContent('Update available')
    act(() => toast.dismiss(id))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
