import { useEffect, useRef, useState } from 'react'

const RATES = [0.5, 1, 1.5, 2]

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds)) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d="M7 4.5v15l12-7.5z" />
    </svg>
  )
}

function MuteIcon({ muted }: { muted: boolean }) {
  return muted ? (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d="M4 9v6h4l5 5V4L8 9z" />
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="m16 9 5 5m0-5-5 5" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path fill="currentColor" d="M4 9v6h4l5 5V4L8 9z" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12"
      />
    </svg>
  )
}

function RateMenu({ rate, onChange }: { rate: number; onChange: (value: number) => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onClickOutside(e: MouseEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        className="rounded border border-white/20 px-1.5 py-0.5 text-xs text-white/90 hover:bg-white/10"
        onClick={() => setOpen((value) => !value)}
        aria-label="Oynatma hızı"
        aria-expanded={open}
      >
        {rate}x
      </button>
      {open && (
        <div className="absolute right-0 bottom-full z-10 mb-1 overflow-hidden rounded-md border border-zinc-300 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
          {RATES.map((value) => (
            <button
              key={value}
              className={`block w-full px-3 py-1.5 text-left text-sm whitespace-nowrap ${
                value === rate
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
              onClick={() => {
                onChange(value)
                setOpen(false)
              }}
            >
              {value}x
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function FullscreenIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"
      />
    </svg>
  )
}

const controlButton = 'rounded p-1.5 text-white/90 hover:bg-white/10 hover:text-white'

export function ManualCapture({ file, onCapture }: { file: File; onCapture: (image: Blob, time: number) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [rate, setRate] = useState(1)
  const [muted, setMuted] = useState(true)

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

  function togglePlay() {
    const el = video.current!
    if (el.paused) el.play()
    else el.pause()
  }

  function seek(value: number) {
    video.current!.currentTime = value
    setCurrentTime(value)
  }

  function changeRate(value: number) {
    video.current!.playbackRate = value
    setRate(value)
  }

  function toggleMute() {
    const el = video.current!
    el.muted = !el.muted
    setMuted(el.muted)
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
        <div className="relative overflow-hidden rounded-lg bg-black">
          <video
            ref={video}
            muted={muted}
            className="block w-full"
            onClick={togglePlay}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          />
          <div className="flex items-center gap-2 bg-black/80 px-2 py-1.5">
            <button className={controlButton} onClick={togglePlay} aria-label={playing ? 'Duraklat' : 'Oynat'}>
              <PlayIcon playing={playing} />
            </button>
            <span className="font-mono text-xs tabular-nums text-white/80">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
            <input
              type="range"
              className="mx-1 h-1.5 flex-1 accent-red-600"
              min={0}
              max={duration || 0}
              step={0.01}
              value={currentTime}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Konum"
            />
            <RateMenu rate={rate} onChange={changeRate} />
            <button className={controlButton} onClick={toggleMute} aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}>
              <MuteIcon muted={muted} />
            </button>
            <button
              className={controlButton}
              onClick={() => video.current!.requestFullscreen()}
              aria-label="Tam ekran"
            >
              <FullscreenIcon />
            </button>
          </div>
        </div>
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
