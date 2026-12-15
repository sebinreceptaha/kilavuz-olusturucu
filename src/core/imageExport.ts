import JSZip from 'jszip'
import { renderStep } from './canvasAnnotator'
import type { GuideStep } from './types'

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',')
  const mime = header.match(/:(.*?);/)![1]
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

function fileName(step: Pick<GuideStep, 'title'>, index: number): string {
  return step.title.replace(/[\\/:*?"<>|]/g, '').trim() || `adim-${index + 1}`
}

export async function downloadStepImage(step: GuideStep, index: number) {
  const rendered = await renderStep(step.image, step.annotations, step.crop)
  triggerDownload(dataUrlToBlob(rendered.image), `${fileName(step, index)}.jpg`)
}

export async function downloadAllImages(title: string, steps: GuideStep[]) {
  const zip = new JSZip()
  for (const [index, step] of steps.entries()) {
    const rendered = await renderStep(step.image, step.annotations, step.crop)
    zip.file(`${String(index + 1).padStart(2, '0')}-${fileName(step, index)}.jpg`, dataUrlToBlob(rendered.image))
  }
  const name = title.replace(/[\\/:*?"<>|]/g, '').trim() || 'adim-gorselleri'
  triggerDownload(await zip.generateAsync({ type: 'blob' }), `${name}.zip`)
}
