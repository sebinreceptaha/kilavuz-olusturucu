import { useEffect, useRef, useState } from 'react'
import { ControlPanel } from './components/ControlPanel'
import { InfoPanel } from './components/InfoPanel'
import { ManualCapture } from './components/ManualCapture'
import { StepCard } from './components/StepCard'
import { VideoDropzone } from './components/VideoDropzone'
import { useDarkMode } from './hooks/useDarkMode'
import { useVideoProcessor } from './hooks/useVideoProcessor'

const cornerButton =
  'flex h-9 w-9 items-center justify-center rounded-full border border-zinc-300 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path fill="currentColor" d="M11 10h2v7h-2z" />
      <circle cx="12" cy="7.2" r="1.2" fill="currentColor" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M12 2v2.5M12 19.5V22M22 12h-2.5M4.5 12H2M19.07 4.93l-1.77 1.77M6.7 17.3l-1.77 1.77M19.07 19.07l-1.77-1.77M6.7 6.7 4.93 4.93"
      />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
    </svg>
  )
}

// metin her degistiginde (key) sifirlanir: ayni adimda 5 sn'den uzun kalindiginda gecen sureyi gosterir
function Elapsed() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => clearInterval(id)
  }, [])
  return seconds >= 5 ? <span>· {seconds} sn</span> : null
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
    clearAllContent,
    autoBoxes,
    setAutoBoxes,
    addManual,
    undo,
    redo,
    stepUndo,
    stepRedo,
    canStepUndo,
    canStepRedo,
    canUndo,
    canRedo,
  } = useVideoProcessor()

  const unchecked = autoBoxes ? steps.filter((step) => step.needsCheck).length : 0
  const dragIndex = useRef<number | null>(null)
  const { dark, toggle: toggleDark } = useDarkMode()
  const [infoOpen, setInfoOpen] = useState(false)

  // surukleme kenara yaklasinca sayfayi kaydirir: HTML5 dnd varsayilan olarak
  // bunu yapmaz, bu yuzden sadece ekrandaki komsu adimlarla yer degistirilebilirdi
  useEffect(() => {
    const EDGE = 80
    const MAX_SPEED = 18
    let dragging = false
    let lastY = 0
    let lastEvent = 0
    let frame = 0

    function tick() {
      // dragover surukleme suresince duzenli gelir; sayfadan cikip birakilan dis
      // suruklemelerde dragend/drop hic gelmez, olaylar kesilince dongu kendini durdurur
      if (!dragging || performance.now() - lastEvent > 800) {
        dragging = false
        return
      }
      if (lastY < EDGE) window.scrollBy(0, -MAX_SPEED * (1 - lastY / EDGE))
      else if (lastY > window.innerHeight - EDGE) window.scrollBy(0, MAX_SPEED * (1 - (window.innerHeight - lastY) / EDGE))
      frame = requestAnimationFrame(tick)
    }

    function onDragOver(e: DragEvent) {
      lastY = e.clientY
      lastEvent = performance.now()
      if (!dragging) {
        dragging = true
        frame = requestAnimationFrame(tick)
      }
    }
    function stop() {
      dragging = false
      cancelAnimationFrame(frame)
    }

    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragend', stop)
    window.addEventListener('drop', stop)
    return () => {
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragend', stop)
      window.removeEventListener('drop', stop)
      cancelAnimationFrame(frame)
    }
  }, [])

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
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 font-mono text-2xl font-bold tracking-tight">
              <span className="inline-block h-3 w-3 rounded-sm bg-red-600" aria-hidden="true" />
              Kılavuz Oluşturucu
            </h1>
            <p className="mt-2 max-w-prose text-zinc-600 dark:text-zinc-400">
              Ekran kaydından adım adım kılavuz üretir.
              <br />
              Her şey tarayıcınızda çalışır.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button className={cornerButton} onClick={() => setInfoOpen(true)} aria-label="Bilgi" title="Bilgi">
              <InfoIcon />
            </button>
            <button
              className={cornerButton}
              onClick={toggleDark}
              aria-label={dark ? 'Açık moda geç' : 'Koyu moda geç'}
              title={dark ? 'Açık moda geç' : 'Koyu moda geç'}
            >
              {dark ? <SunIcon /> : <MoonIcon />}
            </button>
          </div>
        </header>

        {infoOpen && <InfoPanel onClose={() => setInfoOpen(false)} />}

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
              <span
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-zinc-300 border-t-red-600 dark:border-zinc-700 dark:border-t-red-500"
                aria-hidden="true"
              />
              <Elapsed key={progress} />
            </p>
          )}
        </div>

        {video && (
          <div className="mt-6 space-y-4">
            <ControlPanel
              steps={steps}
              unchecked={unchecked}
              canUndo={canUndo}
              canRedo={canRedo}
              undo={undo}
              redo={redo}
              clearAllContent={clearAllContent}
              autoBoxes={autoBoxes}
              onAutoBoxes={setAutoBoxes}
            />
            <ManualCapture key={video.name + video.lastModified} file={video} onCapture={addManual} />
          </div>
        )}

        <ol className="mt-6 space-y-6">
          {steps.map((step, index) => (
            <StepCard
              key={step.id}
              step={step}
              showCheck={autoBoxes}
              index={index}
              count={steps.length}
              onChange={(changes) => update(step.id, changes)}
              onMove={(delta) => reorder(index, delta)}
              onDelete={() => remove(step)}
              canUndo={canStepUndo(step.id)}
              canRedo={canStepRedo(step.id)}
              onUndo={() => stepUndo(step.id)}
              onRedo={() => stepRedo(step.id)}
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
