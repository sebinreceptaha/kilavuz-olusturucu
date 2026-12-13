import type { Point } from './cursor'
import { findChangedRegions } from './diff'
import type { Box } from './types'

export interface DetectedStep {
  time: number // degisimin goruldugu an
  imageTime: number // kilavuzda gosterilecek karenin ani
  box: Box | null // analiz karesi piksellerinde
}

const TINY = 32 // iki kenari da bundan kucuk bolge imlec boyutundadir
const LARGE_RATIO = 0.03 // ekranin bu oranindan buyuk degisim: menu, pencere, sayfa
const NEAR = 40 // art arda degisimler bu mesafedeyse ayni alandir
const TYPING_GAP = 6 // saniye
const HOVER_GAP = 2 // saniye
const BUTTON_HEIGHT = 48 // uzerine gelme vurgusu bundan yuksek olmaz
const SCREEN_CHANGE = 12 // bu kadar ayri bolge: pencere ya da sayfa degisimi
const CURSOR_STILL = 60 // imlec bundan az oynadiysa tiklama yeni konumdadir
const CLICK = { width: 56, height: 40 }

const isTiny = (box: Box) => box.width <= TINY && box.height <= TINY

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  }
}

const isTextLine = (box: Box) => box.height <= TINY && box.width >= box.height * 3

// ayni satirda, onceki degisimin saginda devam eden kucuk degisim
function extendsText(text: Box, r: Box, gap: number) {
  const right = text.x + text.width
  return r.height <= TINY && text.height <= TINY && r.y < text.y + text.height && r.y + r.height > text.y &&
    r.x >= text.x && r.x <= right + gap && r.x + r.width > right
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// bolge tamamen imlecin kapladigi alanin icinde mi
const covers = (tip: Point, r: Box) =>
  r.x >= tip.x - 8 && r.y >= tip.y - 8 && r.x + r.width <= tip.x + 24 && r.y + r.height <= tip.y + 32

function withoutCursor(regions: Box[], from: Point | null, to: Point | null) {
  if (!from || !to || distance(from, to) < 2) return regions
  return regions.filter((r) => !covers(from, r) && !covers(to, r))
}

const containsPoint = (r: Box, p: Point) =>
  p.x >= r.x - 8 && p.x <= r.x + r.width + 8 && p.y >= r.y - 8 && p.y <= r.y + r.height + 8

export function createStepDetector(width: number, height: number) {
  const steps: (DetectedStep & { small: boolean; typing: boolean })[] = []
  let previous: Uint8Array | null = null
  let stable: Uint8Array | null = null
  let stableTime = 0
  let time = 0
  let changeTime: number | null = null
  let cursor: Point | null = null // son bulunan konum
  let stableCursor: Point | null = null
  let seen: Point | null = null // yalnizca bu karede bulunan konum; bulunamazsa tiklama yeri bilinmiyor
  let click: Point | null = null // degisim baslarken tiklandigi tahmin edilen yer

  const isLarge = (box: Box) => box.width * box.height > width * height * LARGE_RATIO

  const clickBox = (p: Point): Box => ({
    x: Math.max(Math.min(p.x - CLICK.width / 2, width - CLICK.width), 0),
    y: Math.max(Math.min(p.y - CLICK.height / 2, height - CLICK.height), 0),
    ...CLICK,
  })

  function startChange(at: number, before: Point | null) {
    if (changeTime !== null) return
    changeTime = at
    click = before && seen && distance(before, seen) < CURSOR_STILL ? seen : before
  }

  function settle(current: Uint8Array) {
    const regions = withoutCursor(findChangedRegions(stable!, current, width, height), stableCursor, cursor)
    const last = steps.at(-1)
    // ilk harfte henuz yazi oldugu bilinmiyor, bu yuzden bitisik olmasi aranir
    const typed = last?.small && changeTime! - last.time <= TYPING_GAP
      ? regions.find((r) => extendsText(last.box!, r, last.typing ? NEAR : TINY / 4))
      : undefined

    if (last && typed) {
      last.box = union(last.box!, typed)
      last.time = changeTime!
      last.imageTime = time
      last.typing = true
    } else if (regions.length === 1 || !regions.every(isTiny)) {
      addStep(regions)
    } else {
      // birden fazla minik bolge: imlec. Referans kare korunur ki yavas yazilan harfler birikebilsin.
      stableTime = time
      changeTime = null
      return
    }
    stable = current
    stableCursor = cursor
    stableTime = time
    changeTime = null
  }

  function addStep(regions: Box[]) {
    const main = regions[0] // en buyuk bolge
    const at = changeTime!
    const last = steps.at(-1)

    if (regions.some(isLarge) || regions.length >= SCREEN_CHANGE) {
      // hemen oncesindeki dugme boyutunda degisim uzerine gelme vurgusudur: tiklanan yer orasi
      const hovered = last?.small && last.box!.height <= BUTTON_HEIGHT && at - last.time <= HOVER_GAP
      const hoverBox = hovered ? steps.pop()!.box : null
      const box = click ? clickBox(click) : hoverBox
      steps.push({ time: at, imageTime: stableTime, box, small: false, typing: false })
      return
    }

    const typing = isTextLine(main)
    // tiklanan yer degisen bolgenin disindaysa (menu, secim vb.) kutu imlece konur
    const box = !typing && click && !containsPoint(main, click) ? clickBox(click) : main
    steps.push({ time: at, imageTime: typing ? time : stableTime, box, small: true, typing })
  }

  return {
    push(gray: Uint8Array, at: number, found: Point | null = null) {
      time = at
      const before = seen
      const lastKnown = cursor
      seen = found
      cursor = found ?? cursor
      if (!previous) {
        previous = stable = gray
        stableCursor = cursor
        stableTime = at
        return
      }
      const motion = withoutCursor(findChangedRegions(previous, gray, width, height), lastKnown, cursor)
        .filter((r) => !isTiny(r))
      previous = gray

      if (motion.length > 0) {
        startChange(at, before)
        return
      }

      const changed = withoutCursor(findChangedRegions(stable!, gray, width, height), stableCursor, cursor).length > 0
      if (!changed) {
        stableTime = at
        stable = gray
        stableCursor = cursor
        changeTime = null
        } else {
        startChange(at, before)
        settle(gray)
      }
    },

    finish(): DetectedStep[] {
      if (changeTime !== null) settle(previous!)
      return steps.map(({ time, imageTime, box }) => ({ time, imageTime, box }))
    },
  }
}
