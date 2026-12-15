import type { Box, Point } from './types'

export function move<T>(items: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta
  if (target < 0 || target >= items.length) return items
  const result = [...items]
  ;[result[index], result[target]] = [result[target], result[index]]
  return result
}

// surukle-birak ile serbest konuma tasima; delta -1/1'den farkli olarak dogrudan hedef indeks alir
export function moveTo<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= items.length || to < 0 || to >= items.length) return items
  const result = [...items]
  const [item] = result.splice(from, 1)
  result.splice(to, 0, item)
  return result
}

export function insertByTime<T extends { timestamp: number }>(items: T[], item: T): T[] {
  const index = items.findIndex((other) => other.timestamp > item.timestamp)
  return items.toSpliced(index < 0 ? items.length : index, 0, item)
}

// Bir sekil eklemek/silmek ya da tasimak, "kontrol edin" uyarisini kapatir
export function applyChanges<T extends { needsCheck: boolean }>(step: T, changes: Partial<T>): T {
  return { ...step, ...changes, ...('annotations' in changes ? { needsCheck: false } : {}) }
}

export function boxFromDrag(a: Point, b: Point): Box {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) }
}

export function boxAt(point: Point, size: { width: number; height: number }): Box {
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)
  return {
    x: clamp(point.x - size.width / 2, 1 - size.width),
    y: clamp(point.y - size.height / 2, 1 - size.height),
    width: size.width,
    height: size.height,
  }
}
