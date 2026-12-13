export function frameTimes(duration: number, fps: number): number[] {
  return Array.from({ length: Math.ceil(duration * fps) }, (_, i) => i / fps)
}
