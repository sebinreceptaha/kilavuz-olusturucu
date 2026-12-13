import type { Box } from './types'

// Kapatma ve kutu piksellere islenir: kapatilan icerik ciktida hic bulunmaz
export async function renderStep(image: Blob, box: Box | null, redactions: Box[]) {
  const bitmap = await createImageBitmap(image)
  const canvas = document.createElement('canvas')
  const { width, height } = bitmap
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()

  context.fillStyle = '#000'
  for (const r of redactions) {
    // disa yuvarlanir ki kenarda piksel kalmasin
    const x = Math.floor(r.x * width)
    const y = Math.floor(r.y * height)
    context.fillRect(x, y, Math.ceil((r.x + r.width) * width) - x, Math.ceil((r.y + r.height) * height) - y)
  }

  if (box) {
    context.strokeStyle = '#dc2626'
    context.lineWidth = Math.max(3, Math.round(width / 300))
    context.strokeRect(box.x * width, box.y * height, box.width * width, box.height * height)
  }

  return { image: canvas.toDataURL('image/jpeg', 0.9), width, height }
}
