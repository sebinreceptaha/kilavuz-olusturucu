import { expect, test } from 'vitest'
import { createStepDetector } from './stepDetector'
import type { Box } from './types'

const WIDTH = 400
const HEIGHT = 300

const button: Box = { x: 40, y: 40, width: 80, height: 40 }
const menu: Box = { x: 150, y: 50, width: 200, height: 220 }

function frame(...boxes: Box[]): Uint8Array {
  const gray = new Uint8Array(WIDTH * HEIGHT).fill(255)
  for (const box of boxes) {
    for (let y = box.y; y < box.y + box.height; y++) {
      gray.fill(0, y * WIDTH + box.x, y * WIDTH + box.x + box.width)
    }
  }
  return gray
}

// kareler 0.5 saniye arayla gelir
function detect(frames: Uint8Array[]) {
  const detector = createStepDetector(WIDTH, HEIGHT)
  frames.forEach((gray, i) => detector.push(gray, i / 2))
  return detector.finish()
}

const hold = (gray: Uint8Array, count = 4) => Array<Uint8Array>(count).fill(gray)

test('degisiklik yoksa adim yok', () => {
  expect(detect(hold(frame()))).toEqual([])
})

test('kucuk degisim: onceki kare, degisen yerde kutu', () => {
  expect(detect([...hold(frame()), ...hold(frame(button))])).toEqual([{ time: 2, imageTime: 1.5, box: button }])
})

test('buyuk degisim, oncesinde ipucu yok: kutu bos', () => {
  expect(detect([...hold(frame()), ...hold(frame(menu))])).toEqual([{ time: 2, imageTime: 1.5, box: null }])
})

test('uzerine gelme + menu tek adim olur, kutu tiklanan yerde', () => {
  const steps = detect([...hold(frame()), ...hold(frame(button)), ...hold(frame(button, menu))])
  expect(steps).toEqual([{ time: 4, imageTime: 3.5, box: button }])
})

test('animasyon surerken ara adim uretilmez', () => {
  const growing = [60, 120, 180].map((height) => frame({ ...menu, height }))
  expect(detect([...hold(frame()), ...growing, ...hold(frame(menu))])).toHaveLength(1)
})

test('yazi yazma tek adim, gorsel yazi bittikten sonra', () => {
  const text = (width: number) => frame({ x: 40, y: 200, width, height: 12 })
  const steps = detect([...hold(frame()), ...hold(text(40)), ...hold(text(80)), ...hold(text(120))])
  expect(steps).toHaveLength(1)
  expect(steps[0].box).toEqual({ x: 40, y: 200, width: 120, height: 12 })
  expect(steps[0].imageTime).toBeGreaterThanOrEqual(steps[0].time)
})

test('imlecin yer degistirmesi adim degil', () => {
  const at = (x: number) => frame({ x, y: 100, width: 10, height: 16 })
  expect(detect([...hold(at(20)), ...hold(at(300))])).toEqual([])
})

test('tek onay kutusu adimdir', () => {
  expect(detect([...hold(frame()), ...hold(frame({ x: 50, y: 50, width: 14, height: 14 }))])).toHaveLength(1)
})

test('video biterken suren degisim kaybolmaz', () => {
  expect(detect([...hold(frame()), frame(button)])).toHaveLength(1)
})

test('yarim saniye arayla iki ayri tiklama iki adimdir', () => {
  const other = { x: 280, y: 220, width: 80, height: 40 }
  const steps = detect([...hold(frame()), ...hold(frame(button), 2), ...hold(frame(button, other))])
  expect(steps).toHaveLength(2)
})

test('harf harf yavas yazma kaybolmaz', () => {
  const text = (width: number) => frame({ x: 40, y: 200, width, height: 12 })
  const typed = [8, 16, 24, 32, 40, 48, 56].flatMap((width) => hold(text(width), 2))
  const steps = detect([...hold(frame()), ...typed])
  expect(steps).toHaveLength(1)
  expect(steps[0].box!.width).toBe(56)
})

test('imlec biliniyorsa buyuk degisimde kutu tiklanan yere konur', () => {
  const detector = createStepDetector(WIDTH, HEIGHT)
  const frames = [...hold(frame()), ...hold(frame(menu))]
  frames.forEach((gray, i) => detector.push(gray, i / 2, { x: 80, y: 60 }))
  expect(detector.finish()[0].box).toEqual({ x: 52, y: 40, width: 56, height: 40 })
})

test('konumu bilinen imlecin kisa hareketi adim degil', () => {
  const at = (x: number) => frame({ x, y: 100, width: 10, height: 16 })
  const detector = createStepDetector(WIDTH, HEIGHT)
  const frames = [...hold(at(20)), ...hold(at(26))]
  frames.forEach((gray, i) => detector.push(gray, i / 2, { x: i < 4 ? 20 : 26, y: 100 }))
  expect(detector.finish()).toEqual([])
})
