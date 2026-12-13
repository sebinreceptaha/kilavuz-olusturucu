export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type StepSource = 'auto' | 'manual' | 'marker' // 'marker' V2 kayit programindan gelecek

export interface GuideStep {
  id: string
  source: StepSource
  timestamp: number // saniye
  image: Blob
  box: Box | null // gorsel boyutuna oranla, 0-1 arasi
  redactions: Box[]
  needsCheck: boolean // tiklama yeri bulunamadi
  title: string
  description: string
}
