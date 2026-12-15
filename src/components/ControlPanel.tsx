import { useState } from 'react'
import boldUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'
import regularUrl from 'dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'
import { renderStep } from '../core/canvasAnnotator'
import type { GuideStep } from '../core/types'
import { ConfirmDialog } from './ConfirmDialog'

async function toBase64(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Yazı tipi yüklenemedi.')
  const bytes = new Uint8Array(await response.arrayBuffer())
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}

async function buildDoc(title: string, steps: GuideStep[]) {
  // jsPDF yalnizca gerektiginde yuklenir (indirme ya da onizleme)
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
  return buildPdf(title, pages, { regular, bold })
}

const actionButton =
  'flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-zinc-300 px-4 py-2.5 font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800'

const iconButton =
  'rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 disabled:pointer-events-none disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'

function UndoIcon({ redo }: { redo?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-5 w-5 ${redo ? '-scale-x-100' : ''}`} aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 7 3 11l4 4M3 11h11a6 6 0 0 1 0 12h-2"
      />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 7h14M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m2 0-.7 12.1a2 2 0 0 1-2 1.9H8.7a2 2 0 0 1-2-1.9L6 7"
      />
    </svg>
  )
}

function PdfIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7 3h7l4 4v14H7z M14 3v4h4"
      />
      <path fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" d="M9.5 17v-4h1a1.3 1.3 0 0 1 0 2.6h-1M13.5 17v-4h1.3M13.5 15h1" />
    </svg>
  )
}

function ImagesIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <rect x="3" y="7" width="14" height="14" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M7 3h11a1.5 1.5 0 0 1 1.5 1.5V16" />
      <circle cx="7.5" cy="11.5" r="1.3" fill="currentColor" />
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="m5 18 3.5-4 3 3 2-2.5L17 18" />
    </svg>
  )
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
      />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

interface Props {
  steps: GuideStep[]
  unchecked: number
  canUndo: boolean
  canRedo: boolean
  undo: () => void
  redo: () => void
  clearAllContent: () => void
  autoBoxes: boolean
  onAutoBoxes: (on: boolean) => void
}

export function ControlPanel({ steps, unchecked, canUndo, canRedo, undo, redo, clearAllContent, autoBoxes, onAutoBoxes }: Props) {
  const [title, setTitle] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [imagesBusy, setImagesBusy] = useState(false)
  const [previewBusy, setPreviewBusy] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)

  const hasContent = steps.some((step) => step.annotations.length > 0 || step.crop !== null)

  async function handleDownloadPdf() {
    setPdfBusy(true)
    setError('')
    try {
      const doc = await buildDoc(title, steps)
      const name = title.replace(/[\\/:*?"<>|]/g, '').trim() || 'kilavuz'
      doc.save(`${name}.pdf`)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setPdfBusy(false)
    }
  }

  async function handleDownloadImages() {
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

  async function handlePreview() {
    setPreviewBusy(true)
    setError('')
    try {
      const doc = await buildDoc(title, steps)
      setPreviewUrl(doc.output('bloburl').toString())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setPreviewBusy(false)
    }
  }

  function closePreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
  }

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <span className="font-mono text-sm font-medium text-zinc-700 dark:text-zinc-300">
          {steps.length > 0 ? `${steps.length} adım` : 'Adım yok'}
        </span>
        {unchecked > 0 && (
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
            {unchecked} kontrol bekliyor
          </span>
        )}
        <div className="ml-auto flex items-center gap-0.5">
          <label
            className="mr-1 flex cursor-pointer items-center gap-2 pr-2 text-sm text-zinc-700 dark:text-zinc-300"
            title="Videodaki tıklama yerlerine otomatik kırmızı kutu ekler. Kapalıyken kutular eklenmez."
          >
            <button
              role="switch"
              aria-checked={autoBoxes}
              onClick={() => onAutoBoxes(!autoBoxes)}
              className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${autoBoxes ? 'bg-red-600' : 'bg-zinc-300 dark:bg-zinc-700'}`}
              aria-label="Otomatik kutular"
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${autoBoxes ? 'translate-x-4' : ''}`}
              />
            </button>
            Otomatik kutular
          </label>
          <button className={iconButton} disabled={!canUndo} onClick={undo} aria-label="Geri al" title="Geri al (Ctrl+Z)">
            <UndoIcon />
          </button>
          <button className={iconButton} disabled={!canRedo} onClick={redo} aria-label="İleri al" title="İleri al (Ctrl+Shift+Z)">
            <UndoIcon redo />
          </button>
          <button
            className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm font-medium text-zinc-500 hover:bg-red-50 hover:text-red-700 disabled:pointer-events-none disabled:opacity-30 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
            disabled={!hasContent}
            onClick={() => setConfirmClear(true)}
            aria-label="Tüm adımlardaki yazı ve çizimleri temizle"
            title="Tüm adımlardaki yazı ve çizimleri temizle"
          >
            <TrashIcon />
            Tümünü temizle
          </button>
        </div>
      </div>

      <input
        className="mb-3 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:placeholder:text-zinc-600"
        placeholder="Kılavuz başlığı"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />

      <div className="flex flex-wrap gap-2">
        <button className={actionButton} disabled={pdfBusy || steps.length === 0} onClick={handleDownloadPdf}>
          <PdfIcon />
          {pdfBusy ? 'Hazırlanıyor…' : 'PDF indir'}
        </button>
        <button className={actionButton} disabled={imagesBusy || steps.length === 0} onClick={handleDownloadImages}>
          <ImagesIcon />
          {imagesBusy ? 'Hazırlanıyor…' : 'Tüm görselleri indir'}
        </button>
        <button className={actionButton} disabled={previewBusy || steps.length === 0} onClick={handlePreview}>
          <EyeIcon />
          {previewBusy ? 'Hazırlanıyor…' : 'Önizleme'}
        </button>
      </div>

      {error && <p className="mt-3 text-red-600 dark:text-red-400">{error}</p>}

      {previewUrl && (
        <div className="fixed inset-0 z-50 flex flex-col bg-black/70 p-4 sm:p-8">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-sm font-medium text-white">PDF önizleme</span>
            <button
              className="flex items-center gap-1 rounded-md bg-white/10 px-3 py-1.5 text-sm font-medium text-white hover:bg-white/20"
              onClick={closePreview}
            >
              <CloseIcon />
              Kapat
            </button>
          </div>
          <iframe title="PDF önizleme" src={previewUrl} className="min-h-0 flex-1 rounded-lg bg-white" />
        </div>
      )}

      {confirmClear && (
        <ConfirmDialog
          message="Tüm adımlardaki yazı, çizim ve kırpmaları temizlemek istediğinizden emin misiniz? Adımların kendisi silinmeyecek."
          confirmLabel="Temizle"
          onConfirm={() => {
            clearAllContent()
            setConfirmClear(false)
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </div>
  )
}
