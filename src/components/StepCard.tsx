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

const button = 'rounded border px-2 py-1 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40'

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
    <li className="rounded-lg border p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto font-semibold">
          Adım {index + 1} <span className="font-normal text-gray-500">({step.timestamp.toFixed(1)} sn)</span>
        </h2>
        <button className={button} disabled={index === 0} onClick={() => onMove(-1)}>
          Yukarı
        </button>
        <button className={button} disabled={index === count - 1} onClick={() => onMove(1)}>
          Aşağı
        </button>
        <button className={`${button} text-red-700`} onClick={onDelete}>
          Sil
        </button>
      </div>

      <input
        className="mb-2 w-full rounded border p-2"
        placeholder="Başlık, örn: Kaydet düğmesine tıklayın"
        value={step.title}
        onChange={(e) => onChange({ title: e.target.value })}
      />

      <div className="mb-2 flex flex-wrap gap-2">
        {(['box', 'redact'] as const).map((value) => (
          <button
            key={value}
            className={`${button} ${mode === value ? 'bg-gray-800 text-white hover:bg-gray-800 dark:bg-gray-200 dark:text-black dark:hover:bg-gray-200' : ''}`}
            aria-pressed={mode === value}
            onClick={() => setMode(value)}
          >
            {value === 'box' ? 'Kırmızı kutu' : 'Bilgi kapat'}
          </button>
        ))}
        {step.box && (
          <button className={button} onClick={() => onChange({ box: null })}>
            Kutuyu kaldır
          </button>
        )}
      </div>

      {step.needsCheck && (
        <p className="mb-2 text-amber-700 dark:text-amber-400">
          Tıklanan yer bulunamadı. Doğru yere tıklayın ya da kutu gerekmiyorsa olduğu gibi bırakın.
        </p>
      )}

      <div
        className="relative cursor-crosshair touch-none select-none"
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
        <img src={step.url} alt={`Adım ${index + 1}`} className="w-full rounded border" draggable={false} />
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
        {shownBox && <div className="absolute border-4 border-red-600" style={position(shownBox)} />}
      </div>

      <textarea
        className="mt-2 w-full rounded border p-2"
        rows={2}
        placeholder="Açıklama (isteğe bağlı)"
        value={step.description}
        onChange={(e) => onChange({ description: e.target.value })}
      />
    </li>
  )
}
