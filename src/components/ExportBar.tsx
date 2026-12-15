import { useState } from 'react'
import boldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'
import regularUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
import { renderStep } from '../core/canvasAnnotator'
import type { GuideStep } from '../core/types'

async function toBase64(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Yazı tipi yüklenemedi.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

async function download(title: string, steps: GuideStep[]) {
  // jsPDF yalnizca indirme sirasinda yuklenir
  const [{ buildPdf }, regular, bold] = await Promise.all([
    import('../core/exporters/pdfExporter'),
    toBase64(regularUrl),
    toBase64(boldUrl),
  ])
  const pages = []
  for (const step of steps) {
    const rendered = await renderStep(step.image, step.annotations, step.crop)
    pages.push({ title: step.title, description: step.description, ...rendered })
  }
  const name = title.replace(/[\\/:*?"<>|]/g, '').trim() || 'kilavuz'
  buildPdf(title, pages, { regular, bold }).save(`${name}.pdf`)
}

export function ExportBar({ steps }: { steps: GuideStep[] }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [imagesBusy, setImagesBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleClick() {
    setBusy(true)
    setError('')
    try {
      await download(title, steps)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  async function handleImagesClick() {
    setImagesBusy(true)
    setError('')
    try {
      const { downloadAllImages } = await import('../core/imageExport')
      await downloadAllImages(title, steps)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setImagesBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <input
        className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-3 py-2 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:placeholder:text-zinc-600"
        placeholder="Kılavuz başlığı"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button
        className="rounded-md bg-red-600 px-4 py-2 font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-red-600 dark:hover:bg-red-500"
        disabled={busy || steps.length === 0}
        onClick={handleClick}
      >
        {busy ? 'Hazırlanıyor…' : 'PDF indir'}
      </button>
      <button
        className="rounded-md border border-zinc-300 px-4 py-2 font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        disabled={imagesBusy || steps.length === 0}
        onClick={handleImagesClick}
      >
        {imagesBusy ? 'Hazırlanıyor…' : 'Tüm görselleri indir'}
      </button>
      {error && <p className="w-full text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
