import { expect, test } from 'vitest'
import { applyChanges, boxFromDrag, boxAt, insertByTime, move } from './editing'

test('adimi yukari ve asagi tasir, sinir disina cikmaz', () => {
  expect(move(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c'])
  expect(move(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b'])
  expect(move(['a', 'b'], 0, -1)).toEqual(['a', 'b'])
  expect(move(['a', 'b'], 1, 1)).toEqual(['a', 'b'])
})

test('elle eklenen adim zaman sirasina girer', () => {
  const at = (timestamp: number) => ({ timestamp })
  expect(insertByTime([at(1), at(5)], at(3))).toEqual([at(1), at(3), at(5)])
  expect(insertByTime([at(1)], at(9))).toEqual([at(1), at(9)])
})

test('her yone suruklemede ayni kutu', () => {
  const box = { x: 0.25, y: 0.25, width: 0.5, height: 0.25 }
  expect(boxFromDrag({ x: 0.25, y: 0.25 }, { x: 0.75, y: 0.5 })).toEqual(box)
  expect(boxFromDrag({ x: 0.75, y: 0.5 }, { x: 0.25, y: 0.25 })).toEqual(box)
})

test('tiklanan yere ortalanan kutu goruntunun disina tasmaz', () => {
  const size = { width: 0.25, height: 0.25 }
  expect(boxAt({ x: 0.5, y: 0.5 }, size)).toEqual({ x: 0.375, y: 0.375, ...size })
  expect(boxAt({ x: 0, y: 1 }, size)).toEqual({ x: 0, y: 0.75, ...size })
})

test('kutuya dokunmak kontrol uyarisini kaldirir', () => {
  const step = { needsCheck: true, box: null as object | null, title: '' }
  expect(applyChanges(step, { title: 'a' }).needsCheck).toBe(true)
  expect(applyChanges(step, { box: { x: 0, y: 0, width: 1, height: 1 } }).needsCheck).toBe(false)
  expect(applyChanges(step, { box: null }).needsCheck).toBe(false)
})
