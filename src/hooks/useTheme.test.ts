import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY, getInitialTheme, useTheme } from './useTheme'

function mockSystemTheme(prefersDark: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: prefersDark && query === '(prefers-color-scheme: dark)', media: query })),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
  document.documentElement.style.colorScheme = ''
})

describe('getInitialTheme', () => {
  it('falls back to light when nothing is saved and matchMedia is missing', () => {
    expect(getInitialTheme()).toBe('light')
  })

  it('follows the system theme when nothing is saved', () => {
    mockSystemTheme(true)
    expect(getInitialTheme()).toBe('dark')
  })

  it('prefers the saved choice over the system theme', () => {
    mockSystemTheme(true)
    localStorage.setItem(THEME_STORAGE_KEY, 'light')
    expect(getInitialTheme()).toBe('light')
  })

  it('ignores an invalid saved value', () => {
    mockSystemTheme(true)
    localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    expect(getInitialTheme()).toBe('dark')
  })
})

describe('useTheme', () => {
  it('applies the system theme to <html> without saving it', () => {
    mockSystemTheme(true)
    const { result } = renderHook(() => useTheme())

    expect(result.current.theme).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('toggles the class on <html> and saves the choice', () => {
    mockSystemTheme(false)
    const { result } = renderHook(() => useTheme())
    expect(document.documentElement).not.toHaveClass('dark')

    act(() => result.current.toggleTheme())
    expect(result.current.theme).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    act(() => result.current.toggleTheme())
    expect(result.current.theme).toBe('light')
    expect(document.documentElement).not.toHaveClass('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('restores the saved theme on the next mount (page reload)', () => {
    mockSystemTheme(false)
    const first = renderHook(() => useTheme())
    act(() => first.result.current.toggleTheme())
    first.unmount()
    document.documentElement.classList.remove('dark')

    const second = renderHook(() => useTheme())
    expect(second.result.current.theme).toBe('dark')
    expect(document.documentElement).toHaveClass('dark')
  })
})
