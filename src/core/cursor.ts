// Windows 11 okunun beyaz dolgusu, gercek bir ekran kaydindan alindi
const FILL = [
  '.',
  '..',
  '...',
  '....',
  '.....',
  '......',
  '.......',
  '........',
  '.........',
  '..........',
  '......',
  '... ..',
  '..   ..',
  '.    ..',
  '      ..',
  '      ..',
]

const isFill = (x: number, y: number) => FILL[y]?.[x] === '.'

// dolgunun cevresindeki 1 piksel siyah kenardir: X siyah, . beyaz
export const ARROW = Array.from({ length: FILL.length + 2 }, (_, y) =>
  Array.from({ length: 12 }, (_, x) => {
    if (isFill(x - 1, y - 1)) return '.'
    const column = x - 1
    const row = y - 1
    const edge = isFill(column - 1, row) || isFill(column + 1, row) || isFill(column, row - 1) || isFill(column, row + 1)
    return edge ? 'X' : ' '
  }).join(''),
)

const SCALES = [1, 1.25, 1.5]
const WHITE = 200
const EDGE = 200 // beyaz zeminde yumusatma capraz kenari acik griye cevirir
const LEFT_EDGE = 100 // duz sol kenar her zeminde siyah kalir
const MIN_MATCH = 0.85

interface Template {
  scale: number
  width: number
  height: number
  white: [number, number][]
  black: [number, number][]
}

const TEMPLATES: Template[] = SCALES.map((scale) => {
  const template: Template = { scale, width: Math.round(12 * scale), height: Math.round(ARROW.length * scale), white: [], black: [] }
  for (let y = 0; y < template.height; y++) {
    for (let x = 0; x < template.width; x++) {
      const pixel = ARROW[Math.floor(y / scale)][Math.floor(x / scale)]
      if (pixel === '.') template.white.push([x, y])
      if (pixel === 'X') template.black.push([x, y])
    }
  }
  return template
})

export type Point = { x: number; y: number }

const NEAR = 200

function search(gray: Uint8Array, width: number, left: number, top: number, right: number, bottom: number): Point | null {
  let best: Point | null = null
  let bestScore = MIN_MATCH

  for (const template of TEMPLATES) {
    // beyaz ve siyah donusumlu denenir: hem acik hem koyu zeminde aday erken elenir
    const points: [offset: number, white: boolean, limit: number][] = []
    for (let i = 0; i < Math.max(template.white.length, template.black.length); i++) {
      if (template.white[i]) points.push([template.white[i][1] * width + template.white[i][0], true, WHITE])
      if (template.black[i]) {
        const [x, y] = template.black[i]
        points.push([y * width + x, false, x === 0 ? LEFT_EDGE : EDGE])
      }
    }
    const allowedWhite = template.white.length * (1 - MIN_MATCH)
    const allowedBlack = template.black.length * (1 - MIN_MATCH)

    // on eleme: sol kenarda siyah piksel ve hemen saginda beyaz olmayan konumlar atlanir
    const edge = Math.round(8 * template.scale) * width
    const fill = edge + Math.round(1.5 * template.scale)

    for (let y = top; y <= bottom - template.height; y++) {
      for (let x = left; x <= right - template.width; x++) {
        const origin = y * width + x
        if (gray[origin + edge] >= LEFT_EDGE || gray[origin + fill] <= WHITE) continue
        // ayri sinirlar: duz beyaz ya da duz siyah zemin eslesmesin
        let white = 0
        let black = 0
        for (let i = 0; i < points.length && white <= allowedWhite && black <= allowedBlack; i++) {
          const [offset, isWhite, limit] = points[i]
          if (isWhite) {
            if (gray[origin + offset] <= limit) white++
          } else if (gray[origin + offset] >= limit) black++
        }
        if (white > allowedWhite || black > allowedBlack) continue
        const score = 1 - (white + black) / points.length
        if (score <= bestScore) continue
        bestScore = score
        best = { x, y }
      }
    }
  }
  return best
}

// Okun ucunu dondurur. Onceki konum verilirse once cevresine bakilir.
export function findCursor(gray: Uint8Array, width: number, height: number, previous?: Point | null): Point | null {
  const near = previous && search(
    gray, width,
    Math.max(previous.x - NEAR, 0), Math.max(previous.y - NEAR, 0),
    Math.min(previous.x + NEAR, width), Math.min(previous.y + NEAR, height),
  )
  return near || search(gray, width, 0, 0, width, height)
}
