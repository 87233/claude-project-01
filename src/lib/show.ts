import type { TvmazeShow } from '../api/tvmaze'

export const EMPTY_VALUE = '—'
export const NO_DESCRIPTION = 'No description.'

export interface ShowCardData {
  id: number
  url: string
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
  const average = show.rating?.average
  return {
    id: show.id,
    url: show.url,
    title: show.name?.trim() || 'Untitled',
    posterUrl: show.image?.medium ?? show.image?.original ?? null,
    year: show.premiered?.slice(0, 4) || EMPTY_VALUE,
    rating: typeof average === 'number' ? average.toFixed(1) : EMPTY_VALUE,
    genres: (show.genres ?? []).slice(0, 3),
    status: show.status || EMPTY_VALUE,
    channel: show.network?.name || show.webChannel?.name || EMPTY_VALUE,
    summary: stripHtml(show.summary) || NO_DESCRIPTION,
  }
}
