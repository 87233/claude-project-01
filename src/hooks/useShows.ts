import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchShowsPage, HttpError } from '../api/tvmaze'
import { toShowCard, type ShowCardData } from '../lib/show'

export type Phase = 'loading' | 'error' | 'ready'

export const EMPTY_LIST_MESSAGE = 'No shows found.'

export function describeError(error: unknown): string {
  if (error instanceof HttpError) {
    if (error.status === 429) return 'Too many requests (HTTP 429). Wait a few seconds and try again.'
    return `The server returned an error (HTTP ${error.status}).`
  }
  if (error instanceof TypeError) {
    return 'Network error. Check your connection and try again.'
  }
  return 'Something went wrong while loading shows.'
}

export function useShows() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState<string | null>(null)
  const [shows, setShows] = useState<ShowCardData[]>([])
  const [nextPage, setNextPage] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  // State is only set in promise callbacks, after the response, never synchronously.
  const loadPage = useCallback((page: number) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    const isFirstPage = page === 0

    return fetchShowsPage(page, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        if (isFirstPage && result.shows.length === 0) {
          setError(EMPTY_LIST_MESSAGE)
          setPhase('error')
          return
        }
        const cards = result.shows.map(toShowCard)
        setShows((prev) => (isFirstPage ? cards : [...prev, ...cards]))
        setNextPage(page + 1)
        setHasMore(!result.isLastPage)
        if (isFirstPage) setPhase('ready')
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        const message = describeError(err)
        if (isFirstPage) {
          setError(message)
          setPhase('error')
        } else {
          setMoreError(message)
        }
      })
      .finally(() => {
        if (controllerRef.current === controller) {
          setLoadingMore(false)
        }
      })
  }, [])

  useEffect(() => {
    void loadPage(0)
    return () => controllerRef.current?.abort()
  }, [loadPage])

  const retry = useCallback(() => {
    setPhase('loading')
    setError(null)
    void loadPage(0)
  }, [loadPage])

  const loadMore = useCallback(() => {
    setLoadingMore(true)
    setMoreError(null)
    void loadPage(nextPage)
  }, [loadPage, nextPage])

  return { phase, error, shows, hasMore, loadingMore, moreError, retry, loadMore }
}
