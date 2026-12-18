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

/**
 * Loads one page of the TVmaze show index (up to 250 shows).
 * HTTP 404 marks the end of the index, so it returns an empty last page.
 */
export async function fetchShowsPage(page: number, signal?: AbortSignal): Promise<ShowsPage> {
  const response = await fetch(`${API_BASE}/shows?page=${page}`, { signal })
  if (response.status === 404) {
    return { shows: [], isLastPage: true }
  }
  if (!response.ok) {
    throw new HttpError(response.status)
  }
  const shows = (await response.json()) as TvmazeShow[]
  return { shows, isLastPage: false }
}
