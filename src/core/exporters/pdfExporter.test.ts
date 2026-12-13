/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { buildPdf, type PdfStep } from './pdfExporter'

const font = (name: string) => readFileSync(`node_modules/dejavu-fonts-ttf/ttf/${name}.ttf`).toString('base64')
const fonts = { regular: font('DejaVuSans'), bold: font('DejaVuSans-Bold') }

// 1x1 PNG, verilen en-boy oraniyla yerlestirilir
const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNoaGgAAAMEAYFL09IQAAAAAElFTkSuQmCC'
const step: PdfStep = { title: 'Şifreyi girin', description: 'İğne ıslık çöz', image, width: 1280, height: 960 }

const pages = (steps: PdfStep[]) => buildPdf('Kılavuz', steps, fonts).getNumberOfPages()

test('tek adim tek sayfa', () => {
  expect(pages([step])).toBe(1)
})

test('sayfaya iki adim sigar', () => {
  expect(pages([step, step])).toBe(1)
  expect(pages([step, step, step])).toBe(2)
})

test('cok uzun aciklama sonraki sayfaya tasar', () => {
  expect(pages([{ ...step, description: 'satır\n'.repeat(120) }])).toBeGreaterThan(1)
})
