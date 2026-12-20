import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

  it('hides results whose title does not contain the query', async () => {
    mockApi(() =>
      jsonResponse([
        { score: 2, show: makeShow(10, 'The Office') },
        { score: 1, show: makeShow(11, 'Parks and Recreation') },
      ]),
    )
    render(<App />)
    await screen.findByText('Catalog Show')

    await userEvent.type(searchBox(), 'office')

    expect(await screen.findByText('The Office')).toBeInTheDocument()
    expect(screen.queryByText('Parks and Recreation')).not.toBeInTheDocument()
    expect(screen.getByText('1 shows found')).toBeInTheDocument()
  })

  it('matches the title case-insensitively', async () => {
    mockApi(() => jsonResponse([{ score: 1, show: makeShow(10, 'The Office') }]))
    render(<App />)
    await screen.findByText('Catalog Show')

    await userEvent.type(searchBox(), 'OFFICE')

    expect(await screen.findByText('The Office')).toBeInTheDocument()
    expect(screen.getByText('1 shows found')).toBeInTheDocument()
  })

  it('shows the no-match message when no title contains the query', async () => {
    mockApi(() => jsonResponse([{ score: 1, show: makeShow(11, 'Parks and Recreation') }]))
    render(<App />)
    await screen.findByText('Catalog Show')

    await userEvent.type(searchBox(), 'office')

    expect(await screen.findByText('No shows match "office".')).toBeInTheDocument()
    expect(screen.queryByText('Parks and Recreation')).not.toBeInTheDocument()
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

describe('App show details dialog', () => {
  const longSummary = `<p>${'Long description sentence. '.repeat(40)}The very end.</p>`

  function detailedShow(): TvmazeShow {
    return {
      ...makeShow(1, 'Detailed Show'),
      genres: ['Drama', 'Comedy', 'Crime', 'Thriller', 'Mystery'],
      summary: longSummary,
      type: 'Scripted',
      language: 'English',
      runtime: 60,
      ended: null,
      externals: { imdb: 'tt0000001' },
    }
  }

  async function openDialog(show: TvmazeShow) {
    fetchMock.mockResolvedValue(jsonResponse([show]))
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: `Show details: ${show.name}` }))
    return screen.getByRole('dialog', { name: show.name })
  }

  it('opens the dialog with full details on card click', async () => {
    const dialog = await openDialog(detailedShow())

    expect(within(dialog).getByText(/The very end\.$/)).toBeInTheDocument()
    const genres = within(within(dialog).getByRole('list', { name: 'Genres' })).getAllByRole('listitem')
    expect(genres.map((item) => item.textContent)).toEqual(['Drama', 'Comedy', 'Crime', 'Thriller', 'Mystery'])
    expect(within(dialog).getByText('Scripted')).toBeInTheDocument()
    expect(within(dialog).getByText('60 min')).toBeInTheDocument()
    expect(within(dialog).getByText('Jan 1, 2020')).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'IMDb' })).toHaveAttribute('href', 'https://www.imdb.com/title/tt0000001/')
    expect(within(dialog).getByRole('link', { name: 'TVmaze' })).toHaveAttribute('href', 'https://www.tvmaze.com/shows/1')
    expect(within(dialog).queryByText('Ended')).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('shows no empty, null or undefined values', async () => {
    const dialog = await openDialog({
      ...makeShow(2, 'Sparse Show'),
      genres: null,
      status: null,
      premiered: null,
      rating: null,
      network: null,
      summary: null,
    })

    expect(dialog.textContent).not.toMatch(/undefined|null|—/)
    expect(within(dialog).queryByRole('list', { name: 'Genres' })).not.toBeInTheDocument()
    for (const dd of dialog.querySelectorAll('dd')) expect(dd.textContent?.trim()).not.toBe('')
    expect(dialog.querySelectorAll('dt')).toHaveLength(0)
  })

  it('closes with the close button', async () => {
    document.body.style.overflow = ''
    const dialog = await openDialog(detailedShow())

    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).toBe('')
  })

  it('closes on a backdrop click but not on a click inside', async () => {
    const dialog = await openDialog(detailedShow())

    await userEvent.click(within(dialog).getByText(/The very end\.$/))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await userEvent.click(dialog)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays open when a text selection ends on the backdrop', async () => {
    const dialog = await openDialog(detailedShow())

    fireEvent.pointerDown(within(dialog).getByText(/The very end\.$/))
    fireEvent.click(dialog)

    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('lets the keyboard focus the scrollable body', async () => {
    const dialog = await openDialog(detailedShow())

    within(dialog).getByRole('button', { name: 'Close' }).focus()
    await userEvent.tab()

    expect(document.activeElement).toBe(within(dialog).getByRole('region', { name: 'Detailed Show' }))
  })

  it('reserves the scrollbar width while open', async () => {
    Object.defineProperty(document.documentElement, 'clientWidth', { configurable: true, value: window.innerWidth - 15 })
    document.body.style.paddingRight = ''
    try {
      const dialog = await openDialog(detailedShow())
      expect(document.body.style.paddingRight).toBe('15px')

      await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
      expect(document.body.style.paddingRight).toBe('')
    } finally {
      delete (document.documentElement as { clientWidth?: number }).clientWidth
    }
  })

  it('closes when the browser closes the dialog with Escape', async () => {
    const dialog = await openDialog(detailedShow())

    dialog.removeAttribute('open')
    fireEvent(dialog, new Event('close'))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the card title as a TVmaze link', async () => {
    fetchMock.mockResolvedValue(jsonResponse([makeShow(1, 'Linked Show')]))
    render(<App />)

    const link = await screen.findByRole('link', { name: 'Linked Show' })
    expect(link).toHaveAttribute('href', 'https://www.tvmaze.com/shows/1')
    link.addEventListener('click', (event) => event.preventDefault())
    await userEvent.click(link)

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders the card title as plain text for a non-http URL', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ ...makeShow(1, 'Unsafe Show'), url: 'javascript:alert(1)' }]))
    render(<App />)

    const heading = await screen.findByRole('heading', { name: 'Unsafe Show' })
    expect(within(heading).queryByRole('link')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Show details: Unsafe Show' }))
    expect(screen.getByRole('dialog', { name: 'Unsafe Show' })).toBeInTheDocument()
  })
})
