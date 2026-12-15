import { useState } from 'react'

export function VideoDropzone({ onFile }: { onFile: (file: File) => void }) {
  const [dragging, setDragging] = useState(false)

  return (
    <label
      className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
        dragging
          ? 'border-red-600 bg-red-50 dark:border-red-500 dark:bg-red-950/30'
          : 'border-zinc-300 hover:border-zinc-400 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:border-zinc-600 dark:hover:bg-zinc-900'
      }`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        const file = e.dataTransfer.files[0]
        if (file) onFile(file)
      }}
    >
      <svg viewBox="0 0 24 24" className="h-8 w-8 text-zinc-400 dark:text-zinc-500" aria-hidden="true">
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 15V4m0 0 4 4m-4-4-4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"
        />
      </svg>
      <span className="font-medium text-zinc-700 dark:text-zinc-200">Videoyu buraya sürükle ya da tıklayıp seç</span>
      <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">MP4 · WEBM — cihazınızdan çıkmaz</span>
      <input
        type="file"
        accept="video/mp4,video/webm"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onFile(file)
          e.target.value = ''
        }}
      />
    </label>
  )
}
