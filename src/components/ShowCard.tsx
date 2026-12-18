import { useState } from 'react'
import type { ShowCardData } from '../lib/show'

interface ShowCardProps {
  show: ShowCardData
  onOpen: () => void
}

export function ShowCard({ show, onOpen }: ShowCardProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const showPoster = show.posterUrl !== null && !imageFailed

  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-700 dark:bg-slate-800">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Show details: ${show.title}`}
        className="absolute inset-0 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600"
      />
      <div className="aspect-[2/3] w-full bg-slate-100 dark:bg-slate-700">
        {showPoster ? (
          <img
            src={show.posterUrl ?? undefined}
            alt={`Poster: ${show.title}`}
            loading="lazy"
            className="h-full w-full object-cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center text-sm font-medium text-slate-400 dark:text-slate-500"
            role="img"
            aria-label={`No poster: ${show.title}`}
          >
            No image
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h2 className="text-base font-semibold leading-snug break-words text-slate-900 dark:text-slate-100">
          {show.url !== null ? (
            <a href={show.url} target="_blank" rel="noreferrer" className="relative z-10 hover:underline">
              {show.title}
            </a>
          ) : (
            show.title
          )}
        </h2>

        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-sm text-slate-600 dark:text-slate-300">
          <dt className="text-slate-400 dark:text-slate-500">Year</dt>
          <dd>{show.year}</dd>
          <dt className="text-slate-400 dark:text-slate-500">Rating</dt>
          <dd>{show.rating}</dd>
          <dt className="text-slate-400 dark:text-slate-500">Status</dt>
          <dd className="break-words">{show.status}</dd>
          <dt className="text-slate-400 dark:text-slate-500">Channel</dt>
          <dd className="break-words">{show.channel}</dd>
        </dl>

        {show.genres.length > 0 && (
          <ul className="flex flex-wrap gap-1" aria-label="Genres">
            {show.genres.map((genre) => (
              <li key={genre} className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {genre}
              </li>
            ))}
          </ul>
        )}

        <p className="line-clamp-4 text-sm break-words text-slate-700 dark:text-slate-300">{show.summary}</p>
      </div>
    </article>
  )
}
