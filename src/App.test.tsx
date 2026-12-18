import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TvmazeShow } from './api/tvmaze'
import App from './App'

function makeShow(id: number, name: string): TvmazeShow {
  return {
    id,
    url: `https://www.tvmaze.com/shows/${id}`,
    name,
    genres: ['Drama'],
    status: 'Running',
    premiered: '2020-01-01',
    rating: { average: 7.5 },
    network: { name: 'HBO' },
    webChannel: null,
    image: null,
    summary: '<p>Summary</p>',
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('App', () => {
  it('shows skeletons while loading and removes them after the response', async () => {
    let resolve: (value: Response) => void = () => {}
    fetchMock.mockReturnValue(new Promise<Response>((r) => (resolve = r)))

    render(<App />)
    expect(screen.getByRole('status', { name: 'Loading shows' })).toBeInTheDocument()
    expect(screen.getAllByTestId('show-card-skeleton').length).toBeGreaterThan(0)

    resolve(jsonResponse([makeShow(1, 'First Show')]))

    expect(await screen.findByText('First Show')).toBeInTheDocument()
    expect(screen.queryByTestId('show-card-skeleton')).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('renders card fields and fallbacks for null values', async () => {
    const show: TvmazeShow = {
      ...makeShow(2, 'Empty Show'),
      premiered: null,
      rating: null,
      network: null,
      status: null,
      summary: null,
      genres: null,
    }
    fetchMock.mockResolvedValue(jsonResponse([show]))

    render(<App />)
    expect(await screen.findByText('Empty Show')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'No poster: Empty Show' })).toHaveTextContent('No image')
    expect(screen.getAllByText('—')).toHaveLength(4)
    expect(screen.getByText('No description.')).toBeInTheDocument()
  })

  it('shows an error and retries after a network failure', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse([makeShow(1, 'Recovered Show')]))

    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Recovered Show')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('shows an error with the status for an HTTP error', async () => {
    fetchMock.mockResolvedValue(new Response('fail', { status: 500 }))

    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 500')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('shows an error for an empty list', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]))

    render(<App />)
    expect(await screen.findByRole('alert')).toHaveTextContent('No shows found.')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('loads the next page and hides "Show more" after the last page', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse([makeShow(1, 'Page Zero Show')]))
      .mockResolvedValueOnce(jsonResponse([makeShow(300, 'Page One Show')]))
      .mockResolvedValueOnce(new Response('Not Found', { status: 404 }))

    render(<App />)
    await screen.findByText('Page Zero Show')

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(await screen.findByText('Page One Show')).toBeInTheDocument()
    expect(screen.getByText('Page Zero Show')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      'https://api.tvmaze.com/shows?page=0',
      'https://api.tvmaze.com/shows?page=1',
      'https://api.tvmaze.com/shows?page=2',
    ])
  })

  it('keeps cards and shows an inline error when "Show more" fails', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse([makeShow(1, 'Kept Show')]))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse([makeShow(300, 'Later Show')]))

    render(<App />)
    await screen.findByText('Kept Show')

    await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')
    expect(screen.getByText('Kept Show')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Later Show')).toBeInTheDocument()
    expect(fetchMock.mock.calls[2]?.[0]).toBe('https://api.tvmaze.com/shows?page=1')
  })
})

describe('App search', () => {
  function mockApi(search: (query: string) => Response | Promise<Response>) {
    fetchMock.mockImplementation((input) => {
      const url = new URL(String(input))
      if (url.pathname === '/search/shows') return Promise.resolve(search(url.searchParams.get('q') ?? ''))
      return Promise.resolve(jsonResponse([makeShow(1, 'Catalog Show'), makeShow(2, 'Another Show')]))
    })
  }

  function searchBox() {
    return screen.getByRole('searchbox', { name: 'Search shows by title' })
  }

  it('shows only matching cards and restores the catalog when cleared', async () => {
    mockApi(() => jsonResponse([{ score: 1, show: makeShow(10, 'The Office') }]))
    render(<App />)
    await screen.findByText('Catalog Show')

    await userEvent.type(searchBox(), 'office')

    expect(await screen.findByText('The Office')).toBeInTheDocument()
    expect(screen.queryByText('Catalog Show')).not.toBeInTheDocument()
    expect(screen.queryByText('Another Show')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
    expect(screen.getByText('1 shows found')).toBeInTheDocument()
    const searchCalls = fetchMock.mock.calls.filter(([url]) => String(url).includes('/search/shows'))
    expect(searchCalls.map(([url]) => String(url))).toEqual(['https://api.tvmaze.com/search/shows?q=office'])

    await userEvent.clear(searchBox())

    expect(screen.getByText('Catalog Show')).toBeInTheDocument()
    expect(screen.queryByText('The Office')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
  })

  it('shows a message when nothing is found', async () => {
    mockApi(() => jsonResponse([]))
    render(<App />)
    await screen.findByText('Catalog Show')

    await userEvent.type(searchBox(), 'zzqq')

    expect(await screen.findByText('No shows match "zzqq".')).toBeInTheDocument()
    expect(screen.queryByText('Catalog Show')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows an error with Retry when the search fails', async () => {
    let fail = true
    mockApi(() => {
      if (fail) return Promise.reject(new TypeError('Failed to fetch'))
      return jsonResponse([{ score: 1, show: makeShow(10, 'Found Later') }])
    })
    render(<App />)
    await screen.findByText('Catalog Show')

    await userEvent.type(searchBox(), 'later')
    expect(await screen.findByRole('alert')).toHaveTextContent('Network error')

    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Found Later')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
