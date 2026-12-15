import { expect, test } from 'vitest'
import { ARROW, findCursor } from './cursor'

const WIDTH = 120
const HEIGHT = 100

function screen(background: number, x?: number, y?: number, scale = 1): Uint8Array {
  const gray = new Uint8Array(WIDTH * HEIGHT).fill(background)
  if (x === undefined || y === undefined) return gray
  for (let row = 0; row < Math.round(ARROW.length * scale); row++) {
    const line = ARROW[Math.floor(row / scale)]
    for (let column = 0; column < Math.round(12 * scale); column++) {
      const pixel = line[Math.floor(column / scale)]
      if (pixel === 'X') gray[(y + row) * WIDTH + x + column] = 0
      if (pixel === '.') gray[(y + row) * WIDTH + x + column] = 255
    }
  }
  return gray
}

const find = (gray: Uint8Array) => findCursor(gray, WIDTH, HEIGHT)

for (const background of [10, 128, 245]) {
  test(`oku ${background} tonlu zeminde bulur`, () => {
    expect(find(screen(background, 37, 52))).toEqual({ x: 37, y: 52 })
  })
}

test('%150 olcekli oku bulur', () => {
  expect(find(screen(30, 60, 40, 1.5))).toEqual({ x: 60, y: 40 })
})

test('imlec yoksa null', () => {
  expect(find(screen(245))).toBeNull()
  expect(find(screen(10))).toBeNull()
})

function neutralRgba(fill: number): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    rgba[i * 4] = fill
    rgba[i * 4 + 1] = fill
    rgba[i * 4 + 2] = fill
    rgba[i * 4 + 3] = 255
  }
  return rgba
}

test('renkli (kirmizi) bir dolgu oku taklit etse bile elenir', () => {
  const gray = screen(10, 37, 52)
  const rgba = neutralRgba(10)
  for (let i = 0; i < WIDTH * HEIGHT; i++) rgba[i * 4] = 220 // R yuksek, G ve B dusuk: doymus kirmizi
  expect(findCursor(gray, WIDTH, HEIGHT, null, rgba)).toBeNull()
})

test('renk dogrulamasi gercek (notr) imleci engellemez', () => {
  const gray = screen(10, 37, 52)
  const rgba = neutralRgba(240)
  expect(findCursor(gray, WIDTH, HEIGHT, null, rgba)).toEqual({ x: 37, y: 52 })
})
