import { findCursor, type Point } from '../core/cursor'
import { toGray } from '../core/diff'
import { createStepDetector, type DetectedStep } from '../core/stepDetector'

export type DetectorRequest =
  | {
      type: 'frame'
      rgba: Uint8ClampedArray
      width: number
      height: number
      full: Uint8ClampedArray // imlec tam cozunurlukte aranir
      fullWidth: number
      fullHeight: number
      time: number
    }
  | { type: 'finish' }

export type DetectorResponse = { type: 'ack' } | { type: 'result'; steps: DetectedStep[] }

let detector: ReturnType<typeof createStepDetector> | null = null
let cursor: Point | null = null

self.onmessage = ({ data }: MessageEvent<DetectorRequest>) => {
  if (data.type === 'finish') {
    self.postMessage({ type: 'result', steps: detector?.finish() ?? [] } satisfies DetectorResponse)
    return
  }
  detector ??= createStepDetector(data.width, data.height)
  const found = findCursor(toGray(data.full), data.fullWidth, data.fullHeight, cursor, data.full)
  cursor = found ?? cursor
  const scale = data.width / data.fullWidth
  detector.push(toGray(data.rgba), data.time, found && { x: found.x * scale, y: found.y * scale })
  self.postMessage({ type: 'ack' } satisfies DetectorResponse)
}
