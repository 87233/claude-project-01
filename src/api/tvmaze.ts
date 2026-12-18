const API_BASE = 'https://api.tvmaze.com'

export interface TvmazeChannel {
  name: string
}

export interface TvmazeShow {
  id: number
  url: string
  name: string
  genres: string[] | null
  status: string | null
  premiered: string | null
  rating: { average: number | null } | null
  network: TvmazeChannel | null
  webChannel: TvmazeChannel | null
  image: { medium: string; original: string } | null
  summary: string | null
  type?: string | null
  language?: string | null
  runtime?: number | null
  averageRuntime?: number | null
  ended?: string | null
  externals?: { imdb: string | null } | null
}

export class HttpError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`HTTP ${status}`)
    this.name = 'HttpError'
    this.status = status
  }
}

export interface ShowsPage {
  shows: TvmazeShow[]
  isLastPage: boolean
}

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, { signal })
  if (!response.ok) {
    throw new HttpError(response.status)
  }
  return (await response.json()) as T
}

/**
 * Loads one page of the TVmaze show index (up to 250 shows).
 * HTTP 404 marks the end of the index, so it returns an empty last page.
 */
export async function fetchShowsPage(page: number, signal?: AbortSignal): Promise<ShowsPage> {
  try {
    const shows = await requestJson<TvmazeShow[]>(`/shows?page=${page}`, signal)
    return { shows, isLastPage: false }
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      return { shows: [], isLastPage: true }
    }
    throw error
  }
}

interface TvmazeSearchResult {
  score: number
  show: TvmazeShow
}

/**
 * Searches shows by title (TVmaze fuzzy search, up to 10 results).
 * No matches is HTTP 200 with an empty array.
 */
export async function searchShows(query: string, signal?: AbortSignal): Promise<TvmazeShow[]> {
  const results = await requestJson<TvmazeSearchResult[]>(`/search/shows?q=${encodeURIComponent(query)}`, signal)
  return results.map((result) => result.show)
}
