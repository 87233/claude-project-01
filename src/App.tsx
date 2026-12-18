import { useState } from 'react'
import { ErrorState } from './components/ErrorState'
import { SearchBar } from './components/SearchBar'
import { ShowCard } from './components/ShowCard'
import { ShowCardSkeleton } from './components/ShowCardSkeleton'
import { ShowDetailsDialog } from './components/ShowDetailsDialog'
import { ThemeToggle } from './components/ThemeToggle'
import { useShowSearch } from './hooks/useShowSearch'
import { useShows } from './hooks/useShows'
import { useTheme } from './hooks/useTheme'
import type { ShowDetailsData } from './lib/show'

const GRID_CLASSES = 'grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

function Skeletons({ count }: { count: number }) {
  return Array.from({ length: count }, (_, i) => <ShowCardSkeleton key={i} />)
}

function App() {
  const { phase, error, shows, hasMore, loadingMore, moreError, retry, loadMore } = useShows()
  const [query, setQuery] = useState('')
  const search = useShowSearch(query)
  const { theme, toggleTheme } = useTheme()
  const [selected, setSelected] = useState<ShowDetailsData | null>(null)
  const isSearching = search.phase !== 'idle'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
        <div className="mx-auto flex max-w-7xl items-start justify-between gap-4 px-4 py-6">
          <div>
            <h1 className="text-2xl font-bold">TV Show Catalog</h1>
            {!isSearching && phase === 'ready' && (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{shows.length} shows loaded</p>
            )}
            {search.phase === 'ready' && search.shows.length > 0 && (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{search.shows.length} shows found</p>
            )}
          </div>
          <ThemeToggle theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8">
        <SearchBar value={query} onChange={setQuery} />

        {search.phase === 'loading' && (
          <div role="status" aria-busy="true" aria-label="Searching shows" className={GRID_CLASSES}>
            <Skeletons count={5} />
          </div>
        )}
        {search.phase === 'error' && search.error !== null && (
          <ErrorState message={search.error} onRetry={search.retry} />
        )}
        {search.phase === 'ready' && search.shows.length === 0 && (
          <p role="status" className="py-12 text-center text-slate-600 dark:text-slate-300">
            No shows match "{search.query}".
          </p>
        )}
        {search.phase === 'ready' && search.shows.length > 0 && (
          <ul className={GRID_CLASSES} aria-label="Search results">
            {search.shows.map((show) => (
              <li key={show.id}>
                <ShowCard show={show} onOpen={() => setSelected(show.details)} />
              </li>
            ))}
          </ul>
        )}

        {!isSearching && phase === 'loading' && (
          <div role="status" aria-busy="true" aria-label="Loading shows" className={GRID_CLASSES}>
            <Skeletons count={12} />
          </div>
        )}

        {!isSearching && phase === 'error' && error !== null && <ErrorState message={error} onRetry={retry} />}

        {!isSearching && phase === 'ready' && (
          <>
            <ul className={GRID_CLASSES} aria-label="Shows">
              {shows.map((show) => (
                <li key={show.id}>
                  <ShowCard show={show} onOpen={() => setSelected(show.details)} />
                </li>
              ))}
            </ul>

            {loadingMore && (
              <div role="status" aria-busy="true" aria-label="Loading more shows" className={`mt-6 ${GRID_CLASSES}`}>
                <Skeletons count={5} />
              </div>
            )}

            <div className="mt-8 flex justify-center">
              {moreError !== null && !loadingMore && (
                <ErrorState message={moreError} onRetry={loadMore} compact />
              )}
              {moreError === null && !loadingMore && hasMore && (
                <button
                  type="button"
                  onClick={loadMore}
                  className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-400"
                >
                  Show more
                </button>
              )}
            </div>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
        Data from{' '}
        <a href="https://www.tvmaze.com" target="_blank" rel="noreferrer" className="underline">
          TVmaze
        </a>{' '}
        (
        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
          CC BY-SA 4.0
        </a>
        )
      </footer>

      {selected !== null && <ShowDetailsDialog show={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

export default App
