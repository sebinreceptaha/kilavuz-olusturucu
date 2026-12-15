import { useState, type PointerEvent } from 'react'
import { boxAt, boxFromDrag } from '../core/editing'
import type { Box } from '../core/types'
import type { ViewStep } from '../hooks/useVideoProcessor'

const DEFAULT_SIZE = { width: 0.06, height: 0.05 }
const MIN_DRAG = 0.01

interface Props {
  step: ViewStep
  index: number
  count: number
  onChange: (changes: Partial<ViewStep>) => void
  onMove: (delta: -1 | 1) => void
  onDelete: () => void
}

const percent = (value: number) => `${value * 100}%`
const position = (box: Box) => ({
  left: percent(box.x),
  top: percent(box.y),
  width: percent(box.width),
  height: percent(box.height),
})

const iconButton =
  'rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

function ArrowIcon({ direction }: { direction: 'up' | 'down' }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-4 w-4 ${direction === 'down' ? 'rotate-180' : ''}`} aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="m6 15 6-6 6 6" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0-.7 12.1a2 2 0 0 1-2 1.9H8.7a2 2 0 0 1-2-1.9L6 7"
      />
    </svg>
  )
}

function pointIn(e: PointerEvent<HTMLElement>) {
  const rect = e.currentTarget.getBoundingClientRect()
  const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
  return { x: clamp((e.clientX - rect.left) / rect.width), y: clamp((e.clientY - rect.top) / rect.height) }
}

export function StepCard({ step, index, count, onChange, onMove, onDelete }: Props) {
  const [mode, setMode] = useState<'box' | 'redact'>('box')
  const [drag, setDrag] = useState<{ start: { x: number; y: number }; box: Box } | null>(null)

  function finish(e: PointerEvent<HTMLElement>) {
    if (!drag) return
    const end = pointIn(e)
    const box = boxFromDrag(drag.start, end)
    const dragged = box.width > MIN_DRAG || box.height > MIN_DRAG
    if (mode === 'box') onChange({ box: dragged ? box : boxAt(end, step.box ?? DEFAULT_SIZE) })
    else if (dragged) onChange({ redactions: [...step.redactions, box] })
    setDrag(null)
  }

  const shownBox = mode === 'box' && drag && drag.box.width > MIN_DRAG ? drag.box : step.box

  return (
    <li className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-start gap-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-2 border-red-600 font-mono text-lg font-bold text-red-600 dark:border-red-500 dark:text-red-500"
          aria-hidden="true"
        >
          {index + 1}
        </span>

        <div className="min-w-0 flex-1">
          <p className="mb-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">{step.timestamp.toFixed(1)} sn</p>
          <input
            className="w-full rounded-md border border-transparent bg-transparent px-0 py-0.5 font-medium placeholder:font-normal placeholder:text-zinc-400 focus:border-zinc-300 focus:bg-zinc-50 focus:px-2 focus:py-1 focus:outline-none dark:placeholder:text-zinc-600 dark:focus:border-zinc-700 dark:focus:bg-zinc-900"
            placeholder="Başlık, örn: Kaydet düğmesine tıklayın"
            value={step.title}
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </div>

        <div className="flex shrink-0 gap-0.5">
          <button className={iconButton} disabled={index === 0} onClick={() => onMove(-1)} aria-label="Yukarı taşı" title="Yukarı taşı">
            <ArrowIcon direction="up" />
          </button>
          <button
            className={iconButton}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
            aria-label="Aşağı taşı"
            title="Aşağı taşı"
          >
            <ArrowIcon direction="down" />
          </button>
          <button
            className={`${iconButton} hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/50 dark:hover:text-red-400`}
            onClick={onDelete}
            aria-label="Adımı sil"
            title="Adımı sil"
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
        <div className="inline-flex rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700">
          {(['box', 'redact'] as const).map((value) => (
            <button
              key={value}
              className={`rounded px-3 py-1 text-sm font-medium transition-colors ${
                mode === value
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {value === 'box' ? 'Kırmızı kutu' : 'Bilgi kapat'}
            </button>
          ))}
        </div>
        {step.box && (
          <button
            className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            onClick={() => onChange({ box: null })}
          >
            Kutuyu kaldır
          </button>
        )}
      </div>

      {step.needsCheck && (
        <p className="mx-4 mt-3 flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
          Tıklanan yer bulunamadı. Doğru yere tıklayın ya da kutu gerekmiyorsa olduğu gibi bırakın.
        </p>
      )}

      <div
        className="relative mx-4 mt-3 cursor-crosshair touch-none overflow-hidden rounded-lg bg-zinc-100 select-none dark:bg-zinc-900"
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          const start = pointIn(e)
          setDrag({ start, box: boxFromDrag(start, start) })
        }}
        onPointerMove={(e) => {
          if (drag) setDrag({ start: drag.start, box: boxFromDrag(drag.start, pointIn(e)) })
        }}
        onPointerUp={finish}
        onPointerCancel={() => setDrag(null)}
      >
        <img src={step.url} alt={`Adım ${index + 1}`} className="block w-full" draggable={false} />
        {step.redactions.map((box, i) => (
          <button
            key={i}
            className="absolute cursor-pointer bg-black"
            style={position(box)}
            aria-label={`${i + 1}. kapatmayı kaldır`}
            title="Kaldırmak için tıklayın"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onChange({ redactions: step.redactions.filter((_, other) => other !== i) })}
          />
        ))}
        {mode === 'redact' && drag && <div className="absolute bg-black/70" style={position(drag.box)} />}
        {shownBox && <div className="pointer-events-none absolute border-4 border-red-600" style={position(shownBox)} />}
      </div>

      <div className="p-4">
        <label className="mb-1 block font-mono text-xs text-zinc-500 dark:text-zinc-400">Açıklama (isteğe bağlı)</label>
        <textarea
          className="w-full resize-y rounded-md border border-zinc-300 bg-white p-2 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:placeholder:text-zinc-600"
          rows={2}
          placeholder="Örn: Form kaydedilmeden önce zorunlu alanları doldurun."
          value={step.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </div>
    </li>
  )
}
