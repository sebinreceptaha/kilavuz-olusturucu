export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type Point = { x: number; y: number }

export type AnnotationColor = 'red' | 'yellow' | 'green' | 'blue' | 'black' | 'white'

export type Annotation =
  | { id: string; kind: 'box' | 'circle'; color: AnnotationColor; box: Box }
  | { id: string; kind: 'line' | 'arrow'; color: AnnotationColor; start: Point; end: Point }
  | { id: string; kind: 'text'; color: AnnotationColor; point: Point; text: string; size: number }
  | { id: string; kind: 'redact'; box: Box } // piksellere islenir, renk secilemez

export type StepSource = 'auto' | 'manual' | 'marker' // 'marker' V2 kayit programindan gelecek

export interface GuideStep {
  id: string
  source: StepSource
  timestamp: number // saniye
  image: Blob
  annotations: Annotation[]
  crop: Box | null // gorsel boyutuna oranla, 0-1 arasi
  needsCheck: boolean // tiklama yeri bulunamadi
  title: string
  description: string
}
