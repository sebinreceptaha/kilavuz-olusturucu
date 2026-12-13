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
    <details className="mt-4 rounded-lg border p-4">
      <summary className="cursor-pointer font-semibold">Videodan elle adım ekle</summary>
      <video ref={video} controls muted className="mt-3 w-full" />
      <button className="mt-2 rounded border px-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-700" onClick={capture}>
        Bu anı adım olarak ekle
      </button>
    </details>
  )
}
