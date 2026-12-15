import { useState, type PointerEvent } from 'react'
import { COLORS } from '../core/canvasAnnotator'
import { boxAt, boxFromDrag } from '../core/editing'
import type { Annotation, AnnotationColor, Box, Point } from '../core/types'
import type { ViewStep } from '../hooks/useVideoProcessor'

interface Props {
  step: ViewStep
  index: number
  count: number
  onChange: (changes: Partial<ViewStep>) => void
  onMove: (delta: -1 | 1) => void
  onDelete: () => void
  onDragStart: () => void
  onDragOver: () => void
  onDrop: () => void
}

type ShapeKind = 'box' | 'circle' | 'line' | 'arrow' | 'redact' | 'crop'
type Kind = ShapeKind | 'text'

const KINDS: Kind[] = ['box', 'circle', 'arrow', 'line', 'text', 'redact']
const KIND_LABELS: Record<Kind, string> = {
  box: 'Kutu',
  circle: 'Çember',
  arrow: 'Ok',
  line: 'Çizgi',
  text: 'Metin',
  redact: 'Gizle',
  crop: 'Kırp',
}
const COLOR_ORDER: AnnotationColor[] = ['red', 'yellow', 'green', 'blue', 'black', 'white']
const COLOR_LABELS: Record<AnnotationColor, string> = {
  red: 'Kırmızı',
  yellow: 'Sarı',
  green: 'Yeşil',
  blue: 'Mavi',
  black: 'Siyah',
  white: 'Beyaz',
}
const DEFAULT_SIZE = { width: 0.08, height: 0.06 }
const MIN_DRAG = 0.01

const ARROWHEAD_LENGTH = 0.035
const ARROWHEAD_ANGLE = Math.PI / 7

// editordeki onizleme icin: gercek ok basi tek bir birim-kare SVG'de dogru
// acilarla cizilemez (preserveAspectRatio="none" x/y'yi farkli olcekler),
// bu yuzden iki ayri cizgi olarak cizilir - PDF ciktisinda gercek piksel
// uzayinda dolgu ucgen olarak cizilir (canvasAnnotator.ts)
function arrowheadWings(start: Point, end: Point) {
  const angle = Math.atan2(end.y - start.y, end.x - start.x)
  return [angle - ARROWHEAD_ANGLE, angle + ARROWHEAD_ANGLE].map((wingAngle) => ({
    x1: end.x,
    y1: end.y,
    x2: end.x - ARROWHEAD_LENGTH * Math.cos(wingAngle),
    y2: end.y - ARROWHEAD_LENGTH * Math.sin(wingAngle),
  }))
}

const percent = (value: number) => `${value * 100}%`
const boxStyle = (box: Box) => ({ left: percent(box.x), top: percent(box.y), width: percent(box.width), height: percent(box.height) })

function pointIn(e: PointerEvent<HTMLElement>): Point {
  const rect = e.currentTarget.getBoundingClientRect()
  const clamp = (value: number) => Math.min(Math.max(value, 0), 1)
  return { x: clamp((e.clientX - rect.left) / rect.width), y: clamp((e.clientY - rect.top) / rect.height) }
}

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

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"
      />
    </svg>
  )
}

function GripIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <circle cx="9" cy="6" r="1.3" fill="currentColor" />
      <circle cx="15" cy="6" r="1.3" fill="currentColor" />
      <circle cx="9" cy="12" r="1.3" fill="currentColor" />
      <circle cx="15" cy="12" r="1.3" fill="currentColor" />
      <circle cx="9" cy="18" r="1.3" fill="currentColor" />
      <circle cx="15" cy="18" r="1.3" fill="currentColor" />
    </svg>
  )
}

// surukleme sirasinda tutulan nokta: box/circle/redact/kirpma icin kose-kose,
// cizgi/ok icin uc uca
interface Drag {
  kind: ShapeKind
  start: Point
  current: Point
}

// kirpmayi tutamacla yeniden boyutlandirirken: sabit kalan karsi kose
interface HandleDrag {
  anchor: Point
  current: Point
}

export function StepCard({ step, index, count, onChange, onMove, onDelete, onDragStart, onDragOver, onDrop }: Props) {
  const [mode, setMode] = useState<Kind>('box')
  const [color, setColor] = useState<AnnotationColor>('red')
  const [drag, setDrag] = useState<Drag | null>(null)
  const [handleDrag, setHandleDrag] = useState<HandleDrag | null>(null)
  const [editingText, setEditingText] = useState<{ id: string; value: string } | null>(null)
  const [downloading, setDownloading] = useState(false)

  async function handleDownload() {
    setDownloading(true)
    try {
      const { downloadStepImage } = await import('../core/imageExport')
      await downloadStepImage(step, index)
    } finally {
      setDownloading(false)
    }
  }

  function addAnnotation(annotation: Annotation) {
    onChange({ annotations: [...step.annotations, annotation] })
  }

  function removeAnnotation(id: string) {
    onChange({ annotations: step.annotations.filter((a) => a.id !== id) })
  }

  function startDraw(e: PointerEvent<HTMLElement>) {
    if (e.button !== 0) return
    // tarayicinin varsayilan odak davranisi az sonra olusacak metin kutusunu
    // hemen blur edip siler; bunu engeller
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const start = pointIn(e)
    if (mode === 'text') {
      const id = crypto.randomUUID()
      addAnnotation({ id, kind: 'text', color, point: start, text: '' })
      setEditingText({ id, value: '' })
      return
    }
    setDrag({ kind: mode, start, current: start })
  }

  function moveDraw(e: PointerEvent<HTMLElement>) {
    if (drag) setDrag({ ...drag, current: pointIn(e) })
    else if (handleDrag) setHandleDrag({ ...handleDrag, current: pointIn(e) })
  }

  function finishDraw(e: PointerEvent<HTMLElement>) {
    if (handleDrag) {
      onChange({ crop: boxFromDrag(handleDrag.anchor, pointIn(e)) })
      setHandleDrag(null)
      return
    }
    if (!drag) return
    const current = pointIn(e)
    const box = boxFromDrag(drag.start, current)
    const dragged = box.width > MIN_DRAG || box.height > MIN_DRAG
    if (drag.kind === 'box' || drag.kind === 'circle') {
      addAnnotation({ id: crypto.randomUUID(), kind: drag.kind, color, box: dragged ? box : boxAt(current, DEFAULT_SIZE) })
    } else if (drag.kind === 'redact' && dragged) {
      addAnnotation({ id: crypto.randomUUID(), kind: 'redact', box })
    } else if (drag.kind === 'crop' && dragged) {
      onChange({ crop: box })
    } else if ((drag.kind === 'line' || drag.kind === 'arrow') && dragged) {
      addAnnotation({ id: crypto.randomUUID(), kind: drag.kind, color, start: drag.start, end: current })
    }
    setDrag(null)
  }

  function startHandleDrag(e: PointerEvent<HTMLElement>, anchor: Point) {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setHandleDrag({ anchor, current: anchor })
  }

  const lines = step.annotations.filter((a): a is Annotation & { kind: 'line' | 'arrow' } => a.kind === 'line' || a.kind === 'arrow')
  const shapes = step.annotations.filter((a): a is Annotation & { kind: 'box' | 'circle' } => a.kind === 'box' || a.kind === 'circle')
  const redactions = step.annotations.filter((a): a is Annotation & { kind: 'redact' } => a.kind === 'redact')
  const texts = step.annotations.filter((a): a is Annotation & { kind: 'text' } => a.kind === 'text')

  const previewBox = drag && drag.kind !== 'line' && drag.kind !== 'arrow' ? boxFromDrag(drag.start, drag.current) : null
  const previewLine = drag && (drag.kind === 'line' || drag.kind === 'arrow') ? drag : null
  const previewCrop = handleDrag ? boxFromDrag(handleDrag.anchor, handleDrag.current) : step.crop

  return (
    <li
      className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950"
      onDragOver={(e) => {
        e.preventDefault()
        onDragOver()
      }}
      onDrop={(e) => {
        e.preventDefault()
        onDrop()
      }}
    >
      <div className="flex items-start gap-3 border-b border-zinc-200 p-4 dark:border-zinc-800">
        <button
          className={`${iconButton} mt-1 cursor-grab active:cursor-grabbing`}
          draggable
          onDragStart={onDragStart}
          aria-label="Sürükleyerek sırala"
          title="Sürükleyerek sırala"
        >
          <GripIcon />
        </button>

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
          <button
            className={iconButton}
            disabled={downloading}
            onClick={handleDownload}
            aria-label="Görseli indir"
            title="Bu adımın görselini indir"
          >
            <DownloadIcon />
          </button>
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

      <div className="flex flex-wrap items-center gap-3 px-4 pt-3">
        <div className="inline-flex flex-wrap rounded-md border border-zinc-300 p-0.5 dark:border-zinc-700">
          {KINDS.map((value) => (
            <button
              key={value}
              className={`rounded px-2.5 py-1 text-sm font-medium transition-colors ${
                mode === value
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                  : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
            >
              {KIND_LABELS[value]}
            </button>
          ))}
          <button
            className={`rounded px-2.5 py-1 text-sm font-medium transition-colors ${
              mode === 'crop'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
            aria-pressed={mode === 'crop'}
            onClick={() => setMode('crop')}
          >
            Kırp
          </button>
        </div>

        {mode !== 'redact' && mode !== 'crop' && (
          <div className="flex gap-2">
            {COLOR_ORDER.map((value) => (
              <button
                key={value}
                className={`h-6 w-6 rounded-full ring-1 ring-inset ring-black/15 ring-offset-2 ring-offset-white transition-shadow dark:ring-white/20 dark:ring-offset-zinc-950 ${
                  color === value ? '!ring-2 !ring-red-600' : ''
                }`}
                style={{ backgroundColor: COLORS[value] }}
                aria-label={COLOR_LABELS[value]}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
              />
            ))}
          </div>
        )}

        {step.crop && (
          <button
            className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            onClick={() => onChange({ crop: null })}
          >
            Kırpmayı kaldır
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
        className="relative mx-4 mt-3 touch-none overflow-hidden rounded-lg bg-zinc-100 select-none dark:bg-zinc-900"
        style={{ cursor: mode === 'text' ? 'text' : 'crosshair' }}
        onPointerDown={startDraw}
        onPointerMove={moveDraw}
        onPointerUp={finishDraw}
        onPointerCancel={() => {
          setDrag(null)
          setHandleDrag(null)
        }}
      >
        <img src={step.url} alt={`Adım ${index + 1}`} className="block w-full" draggable={false} />

        {previewCrop && (
          <>
            <div
              className="pointer-events-none absolute inset-x-0 top-0"
              style={{ height: percent(previewCrop.y), background: 'rgba(0,0,0,0.55)' }}
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0"
              style={{ height: percent(1 - previewCrop.y - previewCrop.height), background: 'rgba(0,0,0,0.55)' }}
            />
            <div
              className="pointer-events-none absolute"
              style={{
                left: 0,
                top: percent(previewCrop.y),
                width: percent(previewCrop.x),
                height: percent(previewCrop.height),
                background: 'rgba(0,0,0,0.55)',
              }}
            />
            <div
              className="pointer-events-none absolute"
              style={{
                left: percent(previewCrop.x + previewCrop.width),
                top: percent(previewCrop.y),
                right: 0,
                height: percent(previewCrop.height),
                background: 'rgba(0,0,0,0.55)',
              }}
            />
          </>
        )}

        {redactions.map((a) => (
          <button
            key={a.id}
            className="absolute cursor-pointer bg-black"
            style={boxStyle(a.box)}
            aria-label="Kapatmayı kaldır"
            title="Kaldırmak için tıklayın"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => removeAnnotation(a.id)}
          />
        ))}

        {shapes.map((a) => (
          <button
            key={a.id}
            className={`absolute border-[3px] ${a.kind === 'circle' ? 'rounded-full' : ''}`}
            style={{ ...boxStyle(a.box), borderColor: COLORS[a.color] }}
            aria-label={`${KIND_LABELS[a.kind]} şeklini kaldır`}
            title="Kaldırmak için tıklayın"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => removeAnnotation(a.id)}
          />
        ))}

        {lines.length > 0 && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {lines.map((a) => (
              <line
                key={a.id}
                x1={a.start.x}
                y1={a.start.y}
                x2={a.end.x}
                y2={a.end.y}
                stroke={COLORS[a.color]}
                strokeWidth={2}
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        )}
        {lines.map((a) => (
          <button
            key={a.id}
            className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
            style={{ left: percent((a.start.x + a.end.x) / 2), top: percent((a.start.y + a.end.y) / 2) }}
            aria-label={`${KIND_LABELS[a.kind]} şeklini kaldır`}
            title="Kaldırmak için tıklayın"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => removeAnnotation(a.id)}
          />
        ))}
        {lines.some((a) => a.kind === 'arrow') && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {lines
              .filter((a) => a.kind === 'arrow')
              .flatMap((a) => arrowheadWings(a.start, a.end).map((wing, i) => ({ ...wing, key: `${a.id}-${i}`, color: a.color })))
              .map((wing) => (
                <line
                  key={wing.key}
                  x1={wing.x1}
                  y1={wing.y1}
                  x2={wing.x2}
                  y2={wing.y2}
                  stroke={COLORS[wing.color]}
                  strokeWidth={2}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
          </svg>
        )}

        {texts.map((a) =>
          editingText?.id === a.id ? (
            <input
              key={a.id}
              autoFocus
              className="absolute min-w-16 -translate-y-1/2 rounded border px-1 py-0.5 text-sm"
              style={{ left: percent(a.point.x), top: percent(a.point.y), color: COLORS[a.color], borderColor: COLORS[a.color] }}
              value={editingText.value}
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => setEditingText({ id: a.id, value: e.target.value })}
              onBlur={() => {
                const value = editingText.value.trim()
                if (!value) removeAnnotation(a.id)
                else onChange({ annotations: step.annotations.map((o) => (o.id === a.id ? { ...o, text: value } : o)) })
                setEditingText(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') {
                  removeAnnotation(a.id)
                  setEditingText(null)
                }
              }}
            />
          ) : (
            <button
              key={a.id}
              className="absolute -translate-y-1/2 rounded px-1 text-left text-sm font-bold whitespace-nowrap"
              style={{ left: percent(a.point.x), top: percent(a.point.y), color: COLORS[a.color] }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setEditingText({ id: a.id, value: a.text })}
              title="Düzenlemek için tıklayın"
            >
              {a.text}
            </button>
          ),
        )}

        {previewBox && (
          <div
            className="pointer-events-none absolute"
            style={{
              ...boxStyle(previewBox),
              ...(drag?.kind === 'redact'
                ? { background: 'rgba(0,0,0,0.7)' }
                : drag?.kind === 'crop'
                  ? { outline: '2px dashed white' }
                  : { border: `3px dashed ${COLORS[color]}`, borderRadius: drag?.kind === 'circle' ? '9999px' : 0 }),
            }}
          />
        )}
        {previewLine && (
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 1 1"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <line
              x1={previewLine.start.x}
              y1={previewLine.start.y}
              x2={previewLine.current.x}
              y2={previewLine.current.y}
              stroke={COLORS[color]}
              strokeWidth={2}
              strokeDasharray="0.01 0.01"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}

        {mode === 'crop' && step.crop && !handleDrag && (
          <>
            {(
              [
                ['tl', step.crop.x, step.crop.y, { x: step.crop.x + step.crop.width, y: step.crop.y + step.crop.height }],
                ['tr', step.crop.x + step.crop.width, step.crop.y, { x: step.crop.x, y: step.crop.y + step.crop.height }],
                ['bl', step.crop.x, step.crop.y + step.crop.height, { x: step.crop.x + step.crop.width, y: step.crop.y }],
                ['br', step.crop.x + step.crop.width, step.crop.y + step.crop.height, { x: step.crop.x, y: step.crop.y }],
              ] as const
            ).map(([key, hx, hy, anchor]) => (
              <div
                key={key}
                className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize rounded-sm border-2 border-white bg-zinc-900"
                style={{ left: percent(hx), top: percent(hy) }}
                onPointerDown={(e) => startHandleDrag(e, anchor)}
                onPointerMove={moveDraw}
                onPointerUp={finishDraw}
              />
            ))}
          </>
        )}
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
