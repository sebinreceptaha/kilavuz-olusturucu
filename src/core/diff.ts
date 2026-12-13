import type { Box } from './types'

const PIXEL_THRESHOLD = 30 // gri ton farki; altindakiler sikistirma gurultusu sayilir
const CELL = 8
const MIN_PIXELS_PER_CELL = 4

export function toGray(rgba: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < gray.length; i++) {
    gray[i] = (rgba[i * 4] * 299 + rgba[i * 4 + 1] * 587 + rgba[i * 4 + 2] * 114) / 1000
  }
  return gray
}

interface Cell {
  count: number
  left: number
  top: number
  right: number
  bottom: number
}

// Degisen pikseller izgara hucrelerinde toplanir, komsu dolu hucreler tek bolge olur.
export function findChangedRegions(before: Uint8Array, after: Uint8Array, width: number, height: number): Box[] {
  const columns = Math.ceil(width / CELL)
  const rows = Math.ceil(height / CELL)
  const cells: (Cell | undefined)[] = new Array(columns * rows)

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      if (Math.abs(before[i] - after[i]) <= PIXEL_THRESHOLD) continue
      const c = Math.floor(y / CELL) * columns + Math.floor(x / CELL)
      const cell = (cells[c] ??= { count: 0, left: x, top: y, right: x, bottom: y })
      cell.count++
      cell.left = Math.min(cell.left, x)
      cell.right = Math.max(cell.right, x)
      cell.bottom = y
    }
  }

  const visited = new Uint8Array(cells.length)
  const isActive = (c: number) => !visited[c] && (cells[c]?.count ?? 0) >= MIN_PIXELS_PER_CELL
  const regions: Box[] = []

  for (let start = 0; start < cells.length; start++) {
    if (!isActive(start)) continue
    visited[start] = 1
    const stack = [start]
    let left = width, top = height, right = 0, bottom = 0

    while (stack.length > 0) {
      const c = stack.pop()!
      const cell = cells[c]!
      left = Math.min(left, cell.left)
      top = Math.min(top, cell.top)
      right = Math.max(right, cell.right)
      bottom = Math.max(bottom, cell.bottom)

      const column = c % columns
      const row = Math.floor(c / columns)
      for (let r = Math.max(row - 1, 0); r <= Math.min(row + 1, rows - 1); r++) {
        for (let k = Math.max(column - 1, 0); k <= Math.min(column + 1, columns - 1); k++) {
          const next = r * columns + k
          if (isActive(next)) {
            visited[next] = 1
            stack.push(next)
          }
        }
      }
    }
    regions.push({ x: left, y: top, width: right - left + 1, height: bottom - top + 1 })
  }

  return regions.sort((a, b) => b.width * b.height - a.width * a.height)
}
