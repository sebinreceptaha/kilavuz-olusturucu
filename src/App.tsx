import { useEffect, useRef } from 'react'
import { ExportBar } from './components/ExportBar'
import { ManualCapture } from './components/ManualCapture'
import { StepCard } from './components/StepCard'
import { VideoDropzone } from './components/VideoDropzone'
import { useVideoProcessor } from './hooks/useVideoProcessor'

const iconButton =
  'rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

function UndoIcon({ redo }: { redo?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 ${redo ? '-scale-x-100' : ''}`} aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 7 3 11l4 4M3 11h11a6 6 0 0 1 0 12h-2"
      />
    </svg>
  )
}

export default function App() {
  const {
    steps,
    video,
    progress,
    error,
    warning,
    process,
    update,
    reorder,
    reorderTo,
    remove,
    addManual,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useVideoProcessor()

  const unchecked = steps.filter((step) => step.needsCheck).length
  const dragIndex = useRef<number | null>(null)

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
      e.preventDefault()
      if (e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [undo, redo])

  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
      <main className="mx-auto max-w-3xl px-6 py-10">
        <header className="mb-8">
          <h1 className="flex items-center gap-2 font-mono text-2xl font-bold tracking-tight">
            <span className="inline-block h-3 w-3 rounded-sm bg-red-600" aria-hidden="true" />
            Kılavuz Oluşturucu
          </h1>
          <p className="mt-2 max-w-prose text-zinc-600 dark:text-zinc-400">
            Ekran kaydından adım adım resimli kullanım kılavuzu üretir. Her şey tarayıcınızda çalışır.
          </p>
        </header>

        <VideoDropzone onFile={process} />

        <div className="mt-4 space-y-2">
          {error && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-red-700 dark:bg-red-950/40 dark:text-red-400">{error}</p>
          )}
          {warning && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {warning}
            </p>
          )}
          {progress && (
            <p className="flex items-center gap-2 font-mono text-sm text-zinc-500 dark:text-zinc-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
              {progress}
            </p>
          )}
        </div>

        {video && (
          <div className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm font-medium text-zinc-700 dark:text-zinc-300">
                {steps.length > 0 ? `${steps.length} adım` : 'Adım yok'}
              </span>
              {unchecked > 0 && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                  {unchecked} kontrol bekliyor
                </span>
              )}
              <div className="ml-auto flex gap-0.5">
                <button className={iconButton} disabled={!canUndo} onClick={undo} aria-label="Geri al" title="Geri al (Ctrl+Z)">
                  <UndoIcon />
                </button>
                <button className={iconButton} disabled={!canRedo} onClick={redo} aria-label="İleri al" title="İleri al (Ctrl+Shift+Z)">
                  <UndoIcon redo />
                </button>
              </div>
            </div>
            <ExportBar steps={steps} />
            <ManualCapture key={video.name + video.lastModified} file={video} onCapture={addManual} />
          </div>
        )}

        <ol className="mt-6 space-y-6">
          {steps.map((step, index) => (
            <StepCard
              key={step.id}
              step={step}
              index={index}
              count={steps.length}
              onChange={(changes) => update(step.id, changes)}
              onMove={(delta) => reorder(index, delta)}
              onDelete={() => remove(step)}
              onDragStart={() => {
                dragIndex.current = index
              }}
              onDragOver={() => {}}
              onDrop={() => {
                if (dragIndex.current !== null) reorderTo(dragIndex.current, index)
                dragIndex.current = null
              }}
            />
          ))}
        </ol>
      </main>
    </div>
  )
}
