import type { Annotation, AnnotationColor, Box } from './types'

export const COLORS: Record<AnnotationColor, string> = {
  red: '#dc2626',
  yellow: '#ca8a04',
  green: '#16a34a',
  blue: '#2563eb',
  black: '#000000',
  white: '#ffffff',
}

function drawArrowhead(context: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }, size: number) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x)
  context.beginPath()
  context.moveTo(to.x, to.y)
  context.lineTo(to.x - size * Math.cos(angle - Math.PI / 7), to.y - size * Math.sin(angle - Math.PI / 7))
  context.lineTo(to.x - size * Math.cos(angle + Math.PI / 7), to.y - size * Math.sin(angle + Math.PI / 7))
  context.closePath()
  context.fill()
}

// Kapatma piksellere islenir: kapatilan icerik ciktida hic bulunmaz. Digerleri ustune cizilir.
function draw(context: CanvasRenderingContext2D, annotation: Annotation, width: number, height: number) {
  if (annotation.kind === 'redact') {
    const r = annotation.box
    context.fillStyle = '#000'
    // disa yuvarlanir ki kenarda piksel kalmasin
    const x = Math.floor(r.x * width)
    const y = Math.floor(r.y * height)
    context.fillRect(x, y, Math.ceil((r.x + r.width) * width) - x, Math.ceil((r.y + r.height) * height) - y)
    return
  }

  const color = COLORS[annotation.color]
  const lineWidth = Math.max(3, Math.round(width / 300))
  context.strokeStyle = color
  context.fillStyle = color
  context.lineWidth = lineWidth

  if (annotation.kind === 'box') {
    const b = annotation.box
    context.strokeRect(b.x * width, b.y * height, b.width * width, b.height * height)
  } else if (annotation.kind === 'circle') {
    const b = annotation.box
    context.beginPath()
    context.ellipse(
      (b.x + b.width / 2) * width,
      (b.y + b.height / 2) * height,
      (b.width / 2) * width,
      (b.height / 2) * height,
      0,
      0,
      2 * Math.PI,
    )
    context.stroke()
  } else if (annotation.kind === 'line' || annotation.kind === 'arrow') {
    const from = { x: annotation.start.x * width, y: annotation.start.y * height }
    const to = { x: annotation.end.x * width, y: annotation.end.y * height }
    context.beginPath()
    context.moveTo(from.x, from.y)
    context.lineTo(to.x, to.y)
    context.stroke()
    if (annotation.kind === 'arrow') drawArrowhead(context, from, to, lineWidth * 5)
  } else if (annotation.kind === 'text') {
    const fontSize = Math.round((width / 35) * (annotation.size ?? 1))
    context.font = `bold ${fontSize}px sans-serif`
    context.textBaseline = 'top'
    context.fillText(annotation.text, annotation.point.x * width, annotation.point.y * height)
  }
}

export async function renderStep(image: Blob, annotations: Annotation[], crop: Box | null) {
  const bitmap = await createImageBitmap(image)
  const { width, height } = bitmap
  const full = document.createElement('canvas')
  full.width = width
  full.height = height
  const fullContext = full.getContext('2d')!
  fullContext.drawImage(bitmap, 0, 0)
  bitmap.close()
  for (const annotation of annotations) draw(fullContext, annotation, width, height)

  if (!crop) return { image: full.toDataURL('image/jpeg', 0.9), width, height }

  const cropX = Math.round(crop.x * width)
  const cropY = Math.round(crop.y * height)
  const cropWidth = Math.max(1, Math.round(crop.width * width))
  const cropHeight = Math.max(1, Math.round(crop.height * height))
  const canvas = document.createElement('canvas')
  canvas.width = cropWidth
  canvas.height = cropHeight
  canvas.getContext('2d')!.drawImage(full, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight)
  return { image: canvas.toDataURL('image/jpeg', 0.9), width: cropWidth, height: cropHeight }
}
