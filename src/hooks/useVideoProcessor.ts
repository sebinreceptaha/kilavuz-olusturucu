import { useRef, useState } from 'react'
import { applyChanges, insertByTime, move } from '../core/editing'
import { extractFrames } from '../core/frameExtractor'
import { frameTimes } from '../core/frameTimes'
import type { DetectedStep } from '../core/stepDetector'
import type { GuideStep } from '../core/types'
import type { DetectorRequest } from '../workers/detector.worker'

const FPS = 2
const ANALYSIS_WIDTH = 960
const LONG_VIDEO_SECONDS = 600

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
      box: step.box && {
        x: step.box.x / analysis.width,
        y: step.box.y / analysis.height,
        width: step.box.width / analysis.width,
        height: step.box.height / analysis.height,
      },
      redactions: [],
      needsCheck: !step.box,
      title: '',
      description: '',
    }))
  } finally {
    worker.terminate()
  }
}

export function useVideoProcessor() {
  const [steps, setSteps] = useState<ViewStep[]>([])
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [video, setVideo] = useState<File | null>(null) // analizi biten video
  const controller = useRef<AbortController>(null)

  async function process(file: File) {
    controller.current?.abort()
    const current = new AbortController()
    controller.current = current
    steps.forEach((step) => URL.revokeObjectURL(step.url))
    setSteps([])
    setVideo(null)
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
      setSteps(result)
      setVideo(file)
      setProgress('')
    } catch (e) {
      if (current.signal.aborted) return
      setProgress('')
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  function update(id: string, changes: Partial<ViewStep>) {
    setSteps((all) => all.map((step) => (step.id === id ? applyChanges(step, changes) : step)))
  }

  function reorder(index: number, delta: -1 | 1) {
    setSteps((all) => move(all, index, delta))
  }

  function remove(step: ViewStep) {
    URL.revokeObjectURL(step.url)
    setSteps((all) => all.filter((other) => other.id !== step.id))
  }

  function addManual(image: Blob, timestamp: number) {
    const step: ViewStep = {
      id: crypto.randomUUID(),
      source: 'manual',
      timestamp,
      image,
      url: URL.createObjectURL(image),
      box: null,
      redactions: [],
      needsCheck: false,
      title: '',
      description: '',
    }
    setSteps((all) => insertByTime(all, step))
  }

  return { steps, video, progress, error, warning, process, update, reorder, remove, addManual }
}
