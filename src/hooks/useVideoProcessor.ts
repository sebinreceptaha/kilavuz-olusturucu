import { useRef, useState } from 'react'
import { findDraftStep, loadDraft, saveDraft, videoSignature, type DraftStep } from '../core/draft'
import { applyChanges, insertByTime, move, moveTo } from '../core/editing'
import { extractFrames } from '../core/frameExtractor'
import { frameTimes } from '../core/frameTimes'
import type { DetectedStep } from '../core/stepDetector'
import type { GuideStep } from '../core/types'
import type { DetectorRequest } from '../workers/detector.worker'

const FPS = 2
const ANALYSIS_WIDTH = 960
const LONG_VIDEO_SECONDS = 600
const HISTORY_LIMIT = 50

export type ViewStep = GuideStep & { url: string }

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
      onProgress(`Analiz: ${++done} / ${frame.total} kare`)
    }

    const detected = await new Promise<DetectedStep[]>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<DetectedStep[]>) => resolve(e.data)
      worker.onerror = () => reject(new Error('Analiz sırasında hata oluştu.'))
      send({ type: 'finish' })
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
      annotations: step.box
        ? [
            {
              id: crypto.randomUUID(),
              kind: 'box' as const,
              color: 'red' as const,
              box: {
                x: step.box.x / analysis.width,
                y: step.box.y / analysis.height,
                width: step.box.width / analysis.width,
                height: step.box.height / analysis.height,
              },
            },
          ]
        : [],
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

  function undo() {
    if (past.length === 0) return
    setFuture((all) => [steps, ...all])
    setPast((all) => all.slice(0, -1))
    replace(past[past.length - 1])
  }

  function redo() {
    if (future.length === 0) return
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
      const merged = draft
        ? result.map((step) => {
            const found = findDraftStep(draft, step.timestamp)
            return found
              ? { ...step, annotations: found.annotations, crop: found.crop, title: found.title, description: found.description, needsCheck: false }
              : step
          })
        : result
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

  function clearAllContent() {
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
    addManual,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  }
}
