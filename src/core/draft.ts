import type { Annotation, Box } from './types'

export interface DraftStep {
  timestamp: number
  annotations: Annotation[]
  crop: Box | null
  title: string
  description: string
}

interface Draft {
  signature: string
  steps: DraftStep[]
}

const KEY = 'kilavuz-taslak'
const MATCH_WINDOW = 0.75 // sn - ayni adim tekrar islendiginde zaman damgasi kucuk kayabilir

// Ayni video tekrar islendiginde (sayfa yenilense bile) eklenen sekiller, basliklar
// ve aciklamalar zaman damgasina gore eslestirilip geri getirilir. Goruntuler ve
// orijinal video hic saklanmaz; bu yuzden "cihazdan cikmaz" sozu bozulmaz.
export function videoSignature(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}

export function saveDraft(signature: string, steps: DraftStep[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ signature, steps } satisfies Draft))
  } catch {
    // depolama dolu ya da kapali: taslak bir rahatlik, calismasi zorunlu degil
  }
}

export function loadDraft(signature: string): DraftStep[] | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const draft = JSON.parse(raw) as Draft
    return draft.signature === signature ? draft.steps : null
  } catch {
    return null
  }
}

export function findDraftStep(steps: DraftStep[], timestamp: number): DraftStep | undefined {
  let best: DraftStep | undefined
  let bestDiff = MATCH_WINDOW
  for (const step of steps) {
    const diff = Math.abs(step.timestamp - timestamp)
    if (diff <= bestDiff) {
      best = step
      bestDiff = diff
    }
  }
  return best
}
