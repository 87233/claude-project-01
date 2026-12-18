import type { TvmazeShow } from '../api/tvmaze'

export const EMPTY_VALUE = '—'
export const NO_DESCRIPTION = 'No description.'

export interface ShowCardData {
  id: number
  url: string | null
  title: string
  posterUrl: string | null
  year: string
  rating: string
  genres: string[]
  status: string
  channel: string
  summary: string
}

// Block elements whose text must not run into the next block's text.
const BLOCK_SELECTOR = 'p, div, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, tr, td, th'

/** Returns the plain text of an HTML fragment. DOMParser does not run scripts or load images. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.body.querySelectorAll('script, style').forEach((node) => node.remove())
  doc.body.querySelectorAll('br').forEach((node) => node.replaceWith(' '))
  doc.body.querySelectorAll(BLOCK_SELECTOR).forEach((node) => node.append(' '))
  return (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim()
}

export function toShowCard(show: TvmazeShow): ShowCardData {
  return buildShowCard(show, stripHtml(show.summary))
}

function buildShowCard(show: TvmazeShow, summaryText: string): ShowCardData {
  const average = show.rating?.average
  return {
    id: show.id,
    url: httpUrlOrNull(show.url),
    title: show.name?.trim() || 'Untitled',
    posterUrl: show.image?.medium ?? show.image?.original ?? null,
    year: show.premiered?.slice(0, 4) || EMPTY_VALUE,
    rating: typeof average === 'number' ? average.toFixed(1) : EMPTY_VALUE,
    genres: (show.genres ?? []).slice(0, 3),
    status: show.status || EMPTY_VALUE,
    channel: show.network?.name || show.webChannel?.name || EMPTY_VALUE,
    summary: summaryText || NO_DESCRIPTION,
  }
}

export interface ShowDetailsData {
  title: string
  posterUrl: string | null
  type: string | null
  language: string | null
  runtime: string | null
  premiered: string | null
  ended: string | null
  rating: string | null
  status: string | null
  network: string | null
  streaming: string | null
  tvmazeUrl: string | null
  imdbUrl: string | null
  genres: string[]
  summary: string | null
}

export interface ShowEntry extends ShowCardData {
  details: ShowDetailsData
}

function textOrNull(value: string | null | undefined): string | null {
  return value?.trim() || null
}

function httpUrlOrNull(value: string | null | undefined): string | null {
  const text = textOrNull(value)
  if (text === null) return null
  try {
    const { protocol } = new URL(text)
    return protocol === 'http:' || protocol === 'https:' ? text : null
  } catch {
    return null
  }
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })

export function formatDate(value: string | null | undefined): string | null {
  const text = textOrNull(value)
  if (text === null || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const date = new Date(`${text}T00:00:00Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) return null
  return DATE_FORMAT.format(date)
}

function formatRuntime(show: TvmazeShow): string | null {
  const minutes = [show.runtime, show.averageRuntime].find((value) => typeof value === 'number' && value > 0)
  return typeof minutes === 'number' ? `${minutes} min` : null
}

export function toShowDetails(show: TvmazeShow): ShowDetailsData {
  return buildShowDetails(show, stripHtml(show.summary))
}

function buildShowDetails(show: TvmazeShow, summaryText: string): ShowDetailsData {
  const average = show.rating?.average
  const imdb = textOrNull(show.externals?.imdb)
  return {
    title: show.name?.trim() || 'Untitled',
    posterUrl: show.image?.original ?? show.image?.medium ?? null,
    type: textOrNull(show.type),
    language: textOrNull(show.language),
    runtime: formatRuntime(show),
    premiered: formatDate(show.premiered),
    ended: formatDate(show.ended),
    rating: typeof average === 'number' ? average.toFixed(1) : null,
    status: textOrNull(show.status),
    network: textOrNull(show.network?.name),
    streaming: textOrNull(show.webChannel?.name),
    tvmazeUrl: httpUrlOrNull(show.url),
    imdbUrl: imdb !== null && /^tt\d+$/.test(imdb) ? `https://www.imdb.com/title/${imdb}/` : null,
    genres: (show.genres ?? []).map((genre) => genre.trim()).filter((genre) => genre !== ''),
    summary: summaryText || null,
  }
}

export function toShowEntry(show: TvmazeShow): ShowEntry {
  const summaryText = stripHtml(show.summary)
  return { ...buildShowCard(show, summaryText), details: buildShowDetails(show, summaryText) }
}
