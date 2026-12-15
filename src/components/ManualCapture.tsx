import { useEffect, useRef } from 'react'

export function ManualCapture({ file, onCapture }: { file: File; onCapture: (image: Blob, time: number) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    video.current!.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  function capture() {
    const source = video.current!
    const canvas = document.createElement('canvas')
    canvas.width = source.videoWidth
    canvas.height = source.videoHeight
    canvas.getContext('2d')!.drawImage(source, 0, 0)
    const time = source.currentTime
    canvas.toBlob((blob) => blob && onCapture(blob, time), 'image/jpeg', 0.85)
  }

  return (
    <details className="group rounded-xl border border-zinc-200 bg-white open:pb-4 dark:border-zinc-800 dark:bg-zinc-950">
      <summary className="flex cursor-pointer list-none items-center gap-2 p-4 font-medium text-zinc-700 dark:text-zinc-200">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-open:rotate-90"
          aria-hidden="true"
        >
          <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="m9 6 6 6-6 6" />
        </svg>
        Videodan elle adım ekle
      </summary>
      <div className="px-4">
        <video ref={video} controls muted className="w-full rounded-lg" />
        <button
          className="mt-3 rounded-md border border-zinc-300 px-3 py-1.5 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          onClick={capture}
        >
          Bu anı adım olarak ekle
        </button>
      </div>
    </details>
  )
}
