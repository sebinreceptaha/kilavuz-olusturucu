import { useRef, useState } from 'react'
import { findDraftStep, loadDraft, saveDraft, videoSignature, type DraftStep } from '../core/draft'
import { applyChanges, insertByTime, move, moveTo } from '../core/editing'
import { extractFrames } from '../core/frameExtractor'
import { frameTimes } from '../core/frameTimes'
import type { DetectedStep } from '../core/stepDetector'
import type { Annotation, GuideStep } from '../core/types'
import type { DetectorRequest, DetectorResponse } from '../workers/detector.worker'

const FPS = 2
const ANALYSIS_WIDTH = 960
const LONG_VIDEO_SECONDS = 600
const HISTORY_LIMIT = 50
const MAX_IN_FLIGHT = 2 // worker'a ayni anda verilen kare sayisi; tam cozunurluklu kareler bellegi doldurmasin

// autoBox: videodaki tiklama yerinden tahmin edilen kutu; yalnizca "Otomatik kutular" acikken annotations'a eklenir
export type ViewStep = GuideStep & { url: string; autoBox: Annotation | null }

// adim basina geri al/ileri al yalnizca kullanicinin duzenledigi alanlari tutar
type Editable = Pick<ViewStep, 'annotations' | 'crop' | 'title' | 'description' | 'needsCheck'>
interface StepHistory {
  past: Editable[]
  future: Editable[]
}
const TEXT_COALESCE_MS = 1200

function pickEditable(step: ViewStep): Editable {
  return { annotations: step.annotations, crop: step.crop, title: step.title, description: step.description, needsCheck: step.needsCheck }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Görüntü oluşturulamadı.'))), 'image/jpeg', 0.85),
  )
}

async function buildSteps(
  file: Blob,
  signal: AbortSignal,
  onProgress: (text: string) => void,
  onLongVideo: () => void,
): Promise<ViewStep[]> {
  const worker = new Worker(new URL('../workers/detector.worker.ts', import.meta.url), { type: 'module' })
  const send = (message: DetectorRequest, transfer: Transferable[] = []) => worker.postMessage(message, transfer)
  let inFlight = 0
  let failure: Error | null = null
  let wake: (() => void) | null = null
  let onResult: ((steps: DetectedStep[]) => void) | null = null
  let onFailure: ((error: Error) => void) | null = null
  worker.onmessage = (e: MessageEvent<DetectorResponse>) => {
    if (e.data.type === 'ack') {
      inFlight--
      wake?.()
    } else {
      onResult?.(e.data.steps)
    }
  }
  worker.onerror = () => {
    failure = new Error('Analiz sırasında hata oluştu.')
    wake?.()
    onFailure?.(failure)
  }
  const drain = async (limit: number) => {
    while (inFlight > limit && !failure) await new Promise<void>((resolve) => (wake = resolve))
    if (failure) throw failure
  }
  try {
    const analysis = document.createElement('canvas')
    const context = analysis.getContext('2d', { willReadFrequently: true })!
    let done = 0

    const pickTimes = (duration: number) => {
      if (duration > LONG_VIDEO_SECONDS) onLongVideo()
      return frameTimes(duration, FPS)
    }
    for await (const frame of extractFrames(file, pickTimes, signal)) {
      const width = Math.min(ANALYSIS_WIDTH, frame.canvas.width)
      const height = Math.round((frame.canvas.height / frame.canvas.width) * width)
      if (analysis.width !== width) analysis.width = width
      if (analysis.height !== height) analysis.height = height
      context.drawImage(frame.canvas, 0, 0, width, height)
      const rgba = context.getImageData(0, 0, width, height).data
      const { width: fullWidth, height: fullHeight } = frame.canvas
      const full = frame.canvas.getContext('2d')!.getImageData(0, 0, fullWidth, fullHeight).data
      send(
        { type: 'frame', rgba, width, height, full, fullWidth, fullHeight, time: frame.time },
        [rgba.buffer, full.buffer],
      )
      inFlight++
      await drain(MAX_IN_FLIGHT)
      onProgress(`Analiz: ${++done} / ${frame.total} kare`)
    }
    await drain(0)

    onProgress('Adımlar belirleniyor')
    const detected = await new Promise<DetectedStep[]>((resolve, reject) => {
      onResult = resolve
      onFailure = reject
      if (failure) reject(failure)
      else send({ type: 'finish' })
    })

    // secilen anlar ikinci gecisle tam cozunurlukte alinir, tum kareler bellekte tutulmaz
    const images = new Map<number, Blob>()
    const times = [...new Set(detected.map((s) => s.imageTime))].sort((a, b) => a - b)
    for await (const frame of extractFrames(file, () => times, signal)) {
      images.set(frame.time, await toBlob(frame.canvas))
      onProgress(`Görseller: ${images.size} / ${times.length}`)
    }
    if (signal.aborted) return []

    return detected.map((step) => ({
      id: crypto.randomUUID(),
      source: 'auto',
      timestamp: step.time,
      image: images.get(step.imageTime)!,
      url: URL.createObjectURL(images.get(step.imageTime)!),
      annotations: [],
      autoBox: step.box
        ? {
            id: `auto-${step.time.toFixed(2)}`,
            kind: 'box' as const,
            color: 'red' as const,
            box: {
              x: step.box.x / analysis.width,
              y: step.box.y / analysis.height,
              width: step.box.width / analysis.width,
              height: step.box.height / analysis.height,
            },
          }
        : null,
      crop: null,
      needsCheck: !step.box,
      title: '',
      description: '',
    }))
  } finally {
    worker.terminate()
  }
}

function toDraftSteps(steps: ViewStep[]): DraftStep[] {
  return steps.map((s) => ({ timestamp: s.timestamp, annotations: s.annotations, crop: s.crop, title: s.title, description: s.description }))
}

export function useVideoProcessor() {
  const [steps, setSteps] = useState<ViewStep[]>([])
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [video, setVideo] = useState<File | null>(null) // analizi biten video
  const [past, setPast] = useState<ViewStep[][]>([])
  const [future, setFuture] = useState<ViewStep[][]>([])
  const controller = useRef<AbortController>(null)
  const signature = useRef<string | null>(null)
  const [autoBoxes, setAutoBoxesState] = useState(false)
  const [stepHistory, setStepHistory] = useState<Record<string, StepHistory>>({})
  const lastTextEdit = useRef<{ id: string; key: string; time: number } | null>(null)

  // gecmise eklemeden dogrudan gosterilen durumu degistirir (video degisimi, geri al/ileri al)
  function replace(next: ViewStep[]) {
    setSteps(next)
    if (signature.current) saveDraft(signature.current, toDraftSteps(next))
  }

  // kullanicinin yaptigi bir degisikligi gecmise ekleyip uygular
  function commit(next: ViewStep[]) {
    setPast((all) => [...all, steps].slice(-HISTORY_LIMIT))
    setFuture([])
    replace(next)
  }

  // baslik/aciklamada art arda yazilan harfler tek geri al adimi sayilir
  function recordStepEdit(step: ViewStep, changes: Partial<ViewStep>) {
    const keys = Object.keys(changes)
    const textOnly = keys.every((k) => k === 'title' || k === 'description')
    const key = keys.join()
    const now = Date.now()
    const last = lastTextEdit.current
    const coalesce = textOnly && last !== null && last.id === step.id && last.key === key && now - last.time < TEXT_COALESCE_MS
    lastTextEdit.current = textOnly ? { id: step.id, key, time: now } : null
    if (coalesce) return
    setStepHistory((all) => {
      const current = all[step.id] ?? { past: [], future: [] }
      return { ...all, [step.id]: { past: [...current.past, pickEditable(step)].slice(-HISTORY_LIMIT), future: [] } }
    })
  }

  function stepUndo(id: string) {
    const history = stepHistory[id]
    const step = steps.find((s) => s.id === id)
    if (!history || history.past.length === 0 || !step) return
    const previous = history.past[history.past.length - 1]
    setStepHistory((all) => ({ ...all, [id]: { past: history.past.slice(0, -1), future: [pickEditable(step), ...history.future] } }))
    lastTextEdit.current = null
    commit(steps.map((s) => (s.id === id ? { ...s, ...previous } : s)))
  }

  function stepRedo(id: string) {
    const history = stepHistory[id]
    const step = steps.find((s) => s.id === id)
    if (!history || history.future.length === 0 || !step) return
    const next = history.future[0]
    setStepHistory((all) => ({ ...all, [id]: { past: [...history.past, pickEditable(step)], future: history.future.slice(1) } }))
    lastTextEdit.current = null
    commit(steps.map((s) => (s.id === id ? { ...s, ...next } : s)))
  }

  // genel geri al tum adimlari birden geri getirir; adim gecmisleri bununla tutarsiz kalir, sifirlanir
  function undo() {
    if (past.length === 0) return
    setStepHistory({})
    setFuture((all) => [steps, ...all])
    setPast((all) => all.slice(0, -1))
    replace(past[past.length - 1])
  }

  function redo() {
    if (future.length === 0) return
    setStepHistory({})
    setPast((all) => [...all, steps])
    setFuture((all) => all.slice(1))
    replace(future[0])
  }

  async function process(file: File) {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    steps.forEach((step) => URL.revokeObjectURL(step.url))
    setSteps([])
    setVideo(null)
    setPast([])
    setFuture([])
    setStepHistory({})
    setError('')
    setWarning('')
    setProgress('Video açılıyor')
    try {
      const result = await buildSteps(
        file,
        current.signal,
        (text) => {
          if (!current.signal.aborted) setProgress(text)
        },
        () => setWarning('Video 10 dakikadan uzun, işlem yavaş olabilir.'),
      )
      if (current.signal.aborted) return
      signature.current = videoSignature(file)
      const draft = loadDraft(signature.current)
      const merged = result.map((step) => {
        const found = draft && findDraftStep(draft, step.timestamp)
        if (found) {
          return { ...step, annotations: found.annotations, crop: found.crop, title: found.title, description: found.description, needsCheck: false }
        }
        return autoBoxes && step.autoBox ? { ...step, annotations: [step.autoBox] } : step
      })
      setSteps(merged)
      setVideo(file)
      setProgress('')
    } catch (e) {
      if (current.signal.aborted) return
      setProgress('')
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  function update(id: string, changes: Partial<ViewStep>) {
    const step = steps.find((other) => other.id === id)
    if (step) recordStepEdit(step, changes)
    commit(steps.map((step) => (step.id === id ? applyChanges(step, changes) : step)))
  }

  function reorder(index: number, delta: -1 | 1) {
    commit(move(steps, index, delta))
  }

  function reorderTo(from: number, to: number) {
    commit(moveTo(steps, from, to))
  }

  function remove(step: ViewStep) {
    // url hemen iptal edilmez: adim gecmiste (geri al) hala referans edilebilir,
    // yalnizca yeni bir video yuklenince (gecmis sifirlanirken) topluca iptal edilir
    commit(steps.filter((other) => other.id !== step.id))
  }

  function setAutoBoxes(on: boolean) {
    setAutoBoxesState(on)
    setStepHistory({})
    commit(
      steps.map((step) => {
        const box = step.autoBox
        if (!box) return step
        const present = step.annotations.some((a) => a.id === box.id)
        if (on && !present) return { ...step, annotations: [...step.annotations, box] }
        if (!on && present) return { ...step, annotations: step.annotations.filter((a) => a.id !== box.id) }
        return step
      }),
    )
  }

  function clearAllContent() {
    lastTextEdit.current = null
    setStepHistory((all) => {
      const next = { ...all }
      for (const step of steps) {
        if (step.annotations.length === 0 && step.crop === null) continue
        const current = next[step.id] ?? { past: [], future: [] }
        next[step.id] = { past: [...current.past, pickEditable(step)].slice(-HISTORY_LIMIT), future: [] }
      }
      return next
    })
    commit(steps.map((step) => ({ ...step, annotations: [], crop: null })))
  }

  function addManual(image: Blob, timestamp: number) {
    const step: ViewStep = {
      id: crypto.randomUUID(),
      source: 'manual',
      timestamp,
      image,
      url: URL.createObjectURL(image),
      annotations: [],
      autoBox: null,
      crop: null,
      needsCheck: false,
      title: '',
      description: '',
    }
    commit(insertByTime(steps, step))
  }

  return {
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
    canStepUndo: (id: string) => (stepHistory[id]?.past.length ?? 0) > 0,
    canStepRedo: (id: string) => (stepHistory[id]?.future.length ?? 0) > 0,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}
