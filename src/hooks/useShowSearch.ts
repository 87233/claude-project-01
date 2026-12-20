import { useCallback, useEffect, useState } from 'react'
import { searchShows } from '../api/tvmaze'
import { toShowEntry, type ShowEntry } from '../lib/show'
import { describeError } from './useShows'

export type SearchPhase = 'idle' | 'loading' | 'error' | 'ready'

export const SEARCH_DEBOUNCE_MS = 300

interface SearchResult {
  key: string
  shows: ShowEntry[]
  error: string | null
}

export function useShowSearch(query: string) {
  const trimmed = query.trim()
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<SearchResult | null>(null)
  const key = `${attempt}:${trimmed}`

  // State is only set after the debounce timer and the response, never synchronously in the effect.
  useEffect(() => {
    if (trimmed === '') return
    const controller = new AbortController()
    const needle = trimmed.toLowerCase()
    const timer = setTimeout(() => {
      searchShows(trimmed, controller.signal)
        .then((shows) => {
          const matches = shows.map(toShowEntry).filter((entry) => entry.title.toLowerCase().includes(needle))
          setResult({ key, shows: matches, error: null })
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return
          setResult({ key, shows: [], error: describeError(err) })
        })
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, trimmed])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  let phase: SearchPhase
  if (trimmed === '') phase = 'idle'
  else if (result === null || result.key !== key) phase = 'loading'
  else phase = result.error === null ? 'ready' : 'error'

  const current = phase === 'ready' || phase === 'error' ? result : null
  return {
    phase,
    query: trimmed,
    shows: current?.shows ?? [],
    error: current?.error ?? null,
    retry,
  }
}
