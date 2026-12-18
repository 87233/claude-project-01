import { useEffect, useId, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { ShowDetailsData } from '../lib/show'

interface ShowDetailsDialogProps {
  show: ShowDetailsData
  onClose: () => void
}

const LINK_CLASSES = 'text-indigo-700 underline hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200'

export function ShowDetailsDialog({ show, onClose }: ShowDetailsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    const { style } = document.body
    const previous = { overflow: style.overflow, paddingRight: style.paddingRight }
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    style.overflow = 'hidden'
    if (scrollbarWidth > 0) style.paddingRight = `${scrollbarWidth}px`
    return () => {
      style.overflow = previous.overflow
      style.paddingRight = previous.paddingRight
    }
  }, [])

  const pressedOnBackdropRef = useRef(false)

  function handlePointerDown(event: PointerEvent<HTMLDialogElement>) {
    pressedOnBackdropRef.current = event.target === event.currentTarget
  }

  function handleClick(event: MouseEvent<HTMLDialogElement>) {
    const pressedOnBackdrop = pressedOnBackdropRef.current
    pressedOnBackdropRef.current = false
    if (pressedOnBackdrop && event.target === event.currentTarget) dialogRef.current?.close()
  }

  const rows: [string, string | null][] = [
    ['Type', show.type],
    ['Language', show.language],
    ['Runtime', show.runtime],
    ['Premiered', show.premiered],
    ['Ended', show.ended],
    ['Rating', show.rating],
    ['Status', show.status],
    ['Network', show.network],
    ['Streaming', show.streaming],
  ]
  const filledRows = rows.filter((row): row is [string, string] => row[1] !== null)
  const showPoster = show.posterUrl !== null && !imageFailed
  const hasLinks = show.tvmazeUrl !== null || show.imdbUrl !== null

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className="m-auto max-h-[90dvh] w-[min(42rem,calc(100%-2rem))] flex-col overflow-hidden rounded-xl bg-white p-0 text-slate-900 shadow-xl open:flex backdrop:bg-black/60 dark:bg-slate-800 dark:text-slate-100"
    >
      <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-700">
        <h2 id={titleId} className="text-lg font-semibold leading-snug break-words">
          {show.title}
        </h2>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close"
          className="-m-1 shrink-0 cursor-pointer rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={titleId}
        className="min-h-0 flex-1 overflow-y-auto px-5 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600"
        data-testid="show-details-body"
      >
        <div className="flex flex-col gap-5 sm:flex-row">
          {showPoster && (
            <img
              src={show.posterUrl ?? undefined}
              alt={`Poster: ${show.title}`}
              className="mx-auto w-full max-w-60 shrink-0 self-start rounded-lg sm:mx-0 sm:w-56"
              onError={() => setImageFailed(true)}
            />
          )}

          <div className="flex min-w-0 flex-1 flex-col gap-4">
            {filledRows.length > 0 && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                {filledRows.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-slate-500 dark:text-slate-400">{label}</dt>
                    <dd className="break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {show.genres.length > 0 && (
              <ul className="flex flex-wrap gap-1" aria-label="Genres">
                {show.genres.map((genre) => (
                  <li key={genre} className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {genre}
                  </li>
                ))}
              </ul>
            )}

            {hasLinks && (
              <p className="flex flex-wrap gap-4 text-sm">
                {show.tvmazeUrl !== null && (
                  <a href={show.tvmazeUrl} target="_blank" rel="noreferrer" className={LINK_CLASSES}>
                    TVmaze
                  </a>
                )}
                {show.imdbUrl !== null && (
                  <a href={show.imdbUrl} target="_blank" rel="noreferrer" className={LINK_CLASSES}>
                    IMDb
                  </a>
                )}
              </p>
            )}
          </div>
        </div>

        {show.summary !== null && (
          <p className="mt-5 text-sm leading-relaxed break-words text-slate-700 dark:text-slate-300">{show.summary}</p>
        )}
      </div>
    </dialog>
  )
}
