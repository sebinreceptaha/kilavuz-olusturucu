import { expect, test } from 'vitest'
import { findChangedRegions, toGray } from './diff'
import type { Box } from './types'

const WIDTH = 100
const HEIGHT = 80

function frame(...boxes: Box[]): Uint8Array {
  const gray = new Uint8Array(WIDTH * HEIGHT).fill(255)
  for (const box of boxes) {
    for (let y = box.y; y < box.y + box.height; y++) {
      gray.fill(0, y * WIDTH + box.x, y * WIDTH + box.x + box.width)
    }
  }
  return gray
}

const diff = (before: Uint8Array, after: Uint8Array) => findChangedRegions(before, after, WIDTH, HEIGHT)

test('ayni kareler: bolge yok', () => {
  expect(diff(frame(), frame())).toEqual([])
})

test('tek degisiklik: tam sinirlar', () => {
  const box = { x: 10, y: 20, width: 15, height: 9 }
  expect(diff(frame(), frame(box))).toEqual([box])
})

test('uzak iki degisiklik: ayri kutular, buyuk olan once', () => {
  const small = { x: 2, y: 2, width: 6, height: 6 }
  const large = { x: 60, y: 40, width: 30, height: 30 }
  expect(diff(frame(), frame(small, large))).toEqual([large, small])
})

test('kucuk onay kutusu kacmaz', () => {
  const box = { x: 41, y: 41, width: 4, height: 4 }
  expect(diff(frame(), frame(box))).toEqual([box])
})

test('sikistirma gurultusu yoksayilir', () => {
  const after = frame()
  after[500] = 0
  for (let i = 1000; i < 1100; i++) after[i] = 240
  expect(diff(frame(), after)).toEqual([])
})

test('gri tona cevirme', () => {
  const rgba = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255])
  expect([...toGray(rgba)]).toEqual([255, 0, 76])
})
