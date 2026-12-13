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
    const rendered = await renderStep(step.image, step.box, step.redactions)
    pages.push({ title: step.title, description: step.description, ...rendered })
  }
  const name = title.replace(/[\\/:*?"<>|]/g, '').trim() || 'kilavuz'
  buildPdf(title, pages, { regular, bold }).save(`${name}.pdf`)
}

export function ExportBar({ steps }: { steps: GuideStep[] }) {
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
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

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      <input
        className="min-w-0 flex-1 rounded border p-2"
        placeholder="Kılavuz başlığı"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <button
        className="rounded bg-gray-800 px-4 py-2 text-white disabled:opacity-40 dark:bg-gray-200 dark:text-black"
        disabled={busy || steps.length === 0}
        onClick={handleClick}
      >
        {busy ? 'Hazırlanıyor' : 'PDF indir'}
      </button>
      {error && <p className="w-full text-red-600">{error}</p>}
    </div>
  )
}
