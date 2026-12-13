import { jsPDF } from 'jspdf'

export interface PdfStep {
  title: string
  description: string
  image: string // kutu ve kapatmalar cizilmis data URL
  width: number
  height: number
}

export interface PdfFonts {
  regular: string // base64 TTF
  bold: string
}

const PAGE = { width: 210, height: 297 } // A4, mm
const MARGIN = 15
const CONTENT = PAGE.width - 2 * MARGIN
const MAX_IMAGE_HEIGHT = 102 // sayfaya iki adim sigar
const LINE = 6

export function buildPdf(title: string, steps: PdfStep[], fonts: PdfFonts): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  for (const [style, data] of [['normal', fonts.regular], ['bold', fonts.bold]] as const) {
    doc.addFileToVFS(`${style}.ttf`, data)
    doc.addFont(`${style}.ttf`, 'DejaVu', style)
  }

  let y = MARGIN
  const fit = (height: number) => {
    if (y + height <= PAGE.height - MARGIN) return
    doc.addPage()
    y = MARGIN
  }
  const wrap = (text: string, style: 'normal' | 'bold', size: number): string[] => {
    doc.setFont('DejaVu', style).setFontSize(size)
    return doc.splitTextToSize(text, CONTENT)
  }
  const write = (lines: string[]) => {
    for (const line of lines) {
      fit(LINE)
      doc.text(line, MARGIN, y, { baseline: 'top' })
      y += LINE
    }
  }

  if (title) {
    write(wrap(title, 'bold', 16))
    y += 4
  }

  steps.forEach((step, i) => {
    const scale = Math.min(CONTENT / step.width, MAX_IMAGE_HEIGHT / step.height)
    const width = step.width * scale
    const height = step.height * scale
    const heading = wrap(`Adım ${i + 1}${step.title ? `: ${step.title}` : ''}`, 'bold', 12)
    fit(heading.length * LINE + height) // baslik gorselinden ayrilmaz
    write(heading)
    doc.addImage(step.image, MARGIN, y, width, height)
    y += height + 3
    if (step.description) write(wrap(step.description, 'normal', 11))
    y += 8
  })

  return doc
}
