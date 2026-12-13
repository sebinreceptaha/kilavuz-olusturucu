import { expect, test } from 'vitest'
import { frameTimes } from './frameTimes'

test('saniyede 2 kare, 0 dahil', () => {
  expect(frameTimes(2, 2)).toEqual([0, 0.5, 1, 1.5])
})

test('yarim kalan aralik da kare alir', () => {
  expect(frameTimes(1.2, 2)).toEqual([0, 0.5, 1])
})

test('suresi sifir olan video', () => {
  expect(frameTimes(0, 2)).toEqual([])
})
