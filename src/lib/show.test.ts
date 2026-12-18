import { describe, expect, it, vi } from 'vitest'
import type { TvmazeShow } from '../api/tvmaze'
import { EMPTY_VALUE, NO_DESCRIPTION, formatDate, stripHtml, toShowCard, toShowDetails, toShowEntry } from './show'

function makeShow(overrides: Partial<TvmazeShow> = {}): TvmazeShow {
  return {
    id: 1,
    url: 'https://www.tvmaze.com/shows/1/under-the-dome',
    name: 'Under the Dome',
    genres: ['Drama', 'Science-Fiction', 'Thriller'],
    status: 'Ended',
    premiered: '2013-06-24',
    rating: { average: 6.6 },
    network: { name: 'CBS' },
    webChannel: null,
    image: { medium: 'https://example.com/m.jpg', original: 'https://example.com/o.jpg' },
    summary: '<p><b>Under the Dome</b> is a story.</p>',
    ...overrides,
  }
}

describe('stripHtml', () => {
  it('removes tags and collapses whitespace', () => {
    expect(stripHtml('<p><b>Bold</b>   text</p>\n<p>Next</p>')).toBe('Bold text Next')
  })

  it('separates adjacent paragraphs with a space', () => {
    expect(stripHtml('<p>First season.</p><p>Second season.</p>')).toBe('First season. Second season.')
  })

  it('turns line breaks into spaces', () => {
    expect(stripHtml('One<br>Two<br/>Three')).toBe('One Two Three')
  })

  it('separates list items and divs with a space', () => {
    expect(stripHtml('<ul><li>A</li><li>B</li></ul><div>C</div><div>D</div>')).toBe('A B C D')
  })

  it('does not add spaces around inline tags', () => {
    expect(stripHtml('<p>Super<b>man</b>, <i>really</i>.</p>')).toBe('Superman, really.')
  })

  it('decodes HTML entities', () => {
    expect(stripHtml('<p>Tom &amp; Jerry&#39;s &quot;show&quot;</p>')).toBe('Tom & Jerry\'s "show"')
  })

  it('does not keep markup from attributes', () => {
    expect(stripHtml('<p>Hi</p><img src=x onerror="alert(1)">')).toBe('Hi')
  })

  it('drops the text of script and style elements', () => {
    expect(stripHtml('<p>Hi <script>alert(1)</script><style>p{}</style>there</p>')).toBe('Hi there')
  })

  it('returns an empty string for null and empty input', () => {
    expect(stripHtml(null)).toBe('')
    expect(stripHtml('')).toBe('')
  })
})

describe('toShowCard', () => {
  it('maps a full show', () => {
    expect(toShowCard(makeShow())).toEqual({
      id: 1,
      url: 'https://www.tvmaze.com/shows/1/under-the-dome',
      title: 'Under the Dome',
      posterUrl: 'https://example.com/m.jpg',
      year: '2013',
      rating: '6.6',
      genres: ['Drama', 'Science-Fiction', 'Thriller'],
      status: 'Ended',
      channel: 'CBS',
      summary: 'Under the Dome is a story.',
    })
  })

  it('uses fallbacks when fields are null', () => {
    const card = toShowCard(
      makeShow({
        genres: null,
        status: null,
        premiered: null,
        rating: { average: null },
        network: null,
        webChannel: null,
        image: null,
        summary: null,
      }),
    )
    expect(card.posterUrl).toBeNull()
    expect(card.year).toBe(EMPTY_VALUE)
    expect(card.rating).toBe(EMPTY_VALUE)
    expect(card.status).toBe(EMPTY_VALUE)
    expect(card.channel).toBe(EMPTY_VALUE)
    expect(card.genres).toEqual([])
    expect(card.summary).toBe(NO_DESCRIPTION)
  })

  it('uses the web channel when there is no network', () => {
    expect(toShowCard(makeShow({ network: null, webChannel: { name: 'Netflix' } })).channel).toBe('Netflix')
  })

  it('keeps at most 3 genres', () => {
    expect(toShowCard(makeShow({ genres: ['A', 'B', 'C', 'D'] })).genres).toEqual(['A', 'B', 'C'])
  })

  it('formats the rating with one decimal', () => {
    expect(toShowCard(makeShow({ rating: { average: 8 } })).rating).toBe('8.0')
  })

  it('drops non-http URLs', () => {
    expect(toShowCard(makeShow({ url: 'javascript:alert(1)' })).url).toBeNull()
  })
})

describe('toShowDetails', () => {
  it('maps all fields of a complete show', () => {
    const details = toShowDetails(
      makeShow({
        type: 'Scripted',
        language: 'English',
        runtime: 60,
        averageRuntime: 58,
        ended: '2015-09-10',
        webChannel: { name: 'Paramount+' },
        externals: { imdb: 'tt1553656' },
        genres: ['Drama', 'Science-Fiction', 'Thriller', 'Mystery'],
        summary: '<p>First part.</p><p>Second part.</p>',
      }),
    )
    expect(details).toEqual({
      title: 'Under the Dome',
      posterUrl: 'https://example.com/o.jpg',
      type: 'Scripted',
      language: 'English',
      runtime: '60 min',
      premiered: 'Jun 24, 2013',
      ended: 'Sep 10, 2015',
      rating: '6.6',
      status: 'Ended',
      network: 'CBS',
      streaming: 'Paramount+',
      tvmazeUrl: 'https://www.tvmaze.com/shows/1/under-the-dome',
      imdbUrl: 'https://www.imdb.com/title/tt1553656/',
      genres: ['Drama', 'Science-Fiction', 'Thriller', 'Mystery'],
      summary: 'First part. Second part.',
    })
  })

  it('falls back to averageRuntime', () => {
    expect(toShowDetails(makeShow({ runtime: null, averageRuntime: 45 })).runtime).toBe('45 min')
  })

  it('returns null for missing and empty values', () => {
    const details = toShowDetails(
      makeShow({
        type: '  ',
        language: null,
        runtime: 0,
        premiered: null,
        ended: 'not a date',
        rating: { average: null },
        status: '',
        network: null,
        webChannel: null,
        externals: { imdb: null },
        genres: null,
        image: null,
        summary: '<p> </p>',
      }),
    )
    const { title, genres, tvmazeUrl, ...rest } = details
    expect(title).toBe('Under the Dome')
    expect(genres).toEqual([])
    expect(tvmazeUrl).toBe('https://www.tvmaze.com/shows/1/under-the-dome')
    for (const value of Object.values(rest)) expect(value).toBeNull()
  })

  it('rejects non-http links and malformed IMDb ids', () => {
    const details = toShowDetails(
      makeShow({ url: 'data:text/html,x', externals: { imdb: 'abc' } }),
    )
    expect(details.tvmazeUrl).toBeNull()
    expect(details.imdbUrl).toBeNull()
  })
})

describe('formatDate', () => {
  it('formats ISO dates and rejects invalid ones', () => {
    expect(formatDate('2013-01-01')).toBe('Jan 1, 2013')
    expect(formatDate('2013-02-30')).toBeNull()
    expect(formatDate('2013')).toBeNull()
    expect(formatDate(undefined)).toBeNull()
  })
})

describe('toShowDetails runtime', () => {
  it('falls back to averageRuntime when runtime is 0', () => {
    expect(toShowDetails(makeShow({ runtime: 0, averageRuntime: 45 })).runtime).toBe('45 min')
  })
})

describe('toShowEntry', () => {
  it('parses the summary HTML once', () => {
    const parse = vi.spyOn(DOMParser.prototype, 'parseFromString')
    try {
      const entry = toShowEntry(makeShow())
      expect(parse).toHaveBeenCalledTimes(1)
      expect(entry.summary).toBe('Under the Dome is a story.')
      expect(entry.details.summary).toBe('Under the Dome is a story.')
    } finally {
      parse.mockRestore()
    }
  })
})
