export interface Frame {
  time: number
  total: number
  canvas: HTMLCanvasElement // her karede ayni canvas yeniden kullanilir
}

function once(video: HTMLVideoElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      video.removeEventListener(event, done)
      video.removeEventListener('error', fail)
      resolve()
    }
    const fail = () => {
      video.removeEventListener(event, done)
      video.removeEventListener('error', fail)
      reject(new Error('Video okunamadı. MP4 veya WebM deneyin.'))
    }
    video.addEventListener(event, done)
    video.addEventListener('error', fail)
  })
}

async function seek(video: HTMLVideoElement, time: number) {
  const seeked = once(video, 'seeked')
  video.currentTime = time
  await seeked
}

export async function* extractFrames(
  file: Blob,
  pickTimes: (duration: number) => number[],
  signal: AbortSignal,
): AsyncGenerator<Frame> {
  const video = document.createElement('video')
  const url = URL.createObjectURL(file)
  try {
    video.muted = true
    video.preload = 'auto'
    const loaded = once(video, 'loadeddata')
    video.src = url
    await loaded

    // MediaRecorder ile kaydedilen WebM'de sure, sona atlanana kadar Infinity gelir
    if (video.duration === Infinity) await seek(video, Number.MAX_SAFE_INTEGER)

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')!

    const times = pickTimes(video.duration)
    for (const time of times) {
      if (signal.aborted) return
      await seek(video, time)
      context.drawImage(video, 0, 0)
      yield { time, total: times.length, canvas }
    }
  } finally {
    video.removeAttribute('src')
    URL.revokeObjectURL(url)
  }
}
