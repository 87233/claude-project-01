import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchShowsPage, HttpError, searchShows, type TvmazeShow } from './tvmaze'

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const show = { id: 1, name: 'The Office' } as TvmazeShow

describe('searchShows', () => {
  it('encodes the query and unwraps the shows', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ score: 0.9, show }]))

    await expect(searchShows('the office & co')).resolves.toEqual([show])
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.tvmaze.com/search/shows?q=the%20office%20%26%20co')
  })

  it('returns an empty list when nothing matches', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]))

    await expect(searchShows('zzqq')).resolves.toEqual([])
  })

  it('throws HttpError for a non-2xx status', async () => {
    fetchMock.mockResolvedValue(new Response('fail', { status: 500 }))

    await expect(searchShows('office')).rejects.toEqual(new HttpError(500))
  })
})

describe('fetchShowsPage', () => {
  it('treats 404 as the last page and other errors as HttpError', async () => {
    fetchMock.mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
    await expect(fetchShowsPage(5)).resolves.toEqual({ shows: [], isLastPage: true })

    fetchMock.mockResolvedValueOnce(new Response('fail', { status: 500 }))
    await expect(fetchShowsPage(5)).rejects.toBeInstanceOf(HttpError)
  })
})
