import type { PocketMap } from './frontEndMap.ts'
import type { Rect } from './downtown.ts'

// Draws the pocket map (frontEndMap.ts) as SVG in the sheet's own meters: x east, z south, so north is up. The town
// sheet has the Chena along its north edge; the base sheet has no river. Label layout (layoutMapLabels) is pure so
// unit tests can verify zero street or building label overlaps on every sheet.

const NS = 'http://www.w3.org/2000/svg'

const RIVER_FONT = 6
const STREET_FONT = 4.0
const SPOT_FONT = 4.4
const STREET_CHAR = 0.68
const LINE_HEIGHT = 1.18
const SPOT_WRAP = 11
const LABEL_PAD = 1.0
const PLAY_MARGIN = 1.0

export type PlacedLabel = Readonly<{
  id: string
  lines: readonly string[]
  x: number
  y: number
  rotate: boolean
  fontSize: number
  box: Rect
  leader?: Readonly<{ x1: number; y1: number; x2: number; y2: number }>
}>

export type MapLayout = Readonly<{
  river?: PlacedLabel
  streets: readonly PlacedLabel[]
  spots: readonly PlacedLabel[]
}>

export const wrapLabel = (text: string, maxChars: number): readonly string[] => {
  const words = text.trim().split(/\s+/)
  const lines: string[] = []
  for (const w of words) {
    const last = lines.at(-1)
    if (last && last.length + 1 + w.length <= maxChars) lines[lines.length - 1] = `${last} ${w}`
    else lines.push(w)
  }
  return lines
}

export const textBox = (
  x: number,
  y: number,
  lines: readonly string[],
  fontSize: number,
  rotate: boolean,
  charFactor: number,
): Rect => {
  const maxLen = Math.max(1, ...lines.map((l) => l.length))
  const w = maxLen * fontSize * charFactor
  const h = lines.length * fontSize * LINE_HEIGHT
  return rotate ? [x - h / 2, x + h / 2, y - w / 2, y + w / 2] : [x - w / 2, x + w / 2, y - h / 2, y + h / 2]
}

export const rectsOverlap = (a: Rect, b: Rect, pad = 0): boolean =>
  a[0] - pad < b[1] && a[1] + pad > b[0] && a[2] - pad < b[3] && a[3] + pad > b[2]

const insideRect = (inner: Rect, outer: Rect, margin: number): boolean =>
  inner[0] >= outer[0] + margin && inner[1] <= outer[1] - margin && inner[2] >= outer[2] + margin && inner[3] <= outer[3] - margin

const pointInRect = (x: number, y: number, r: Rect): boolean => x >= r[0] && x <= r[1] && y >= r[2] && y <= r[3]

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

const subtractIntervals = (lo: number, hi: number, cuts: readonly (readonly [number, number])[]): readonly (readonly [number, number])[] => {
  const sorted = [...cuts].sort((a, b) => a[0] - b[0])
  const out: [number, number][] = []
  let cur = lo
  for (const [a, b] of sorted) {
    if (b <= cur) continue
    if (a >= hi) break
    if (a > cur) out.push([cur, a])
    cur = Math.max(cur, b)
  }
  if (cur < hi) out.push([cur, hi])
  return out
}

const isVertical = (r: Rect): boolean => r[3] - r[2] > (r[1] - r[0]) * 2

const placeStreet = (
  s: Readonly<{ name: string; rect: Rect }>,
  allStreets: readonly Readonly<{ name: string; rect: Rect }>[],
  play: Rect,
  placed: readonly Rect[],
): PlacedLabel => {
  const vertical = isVertical(s.rect)
  const lines = [s.name]
  const crossStreets = allStreets.filter((o) => o !== s && isVertical(o.rect) !== vertical && rectsOverlap(s.rect, o.rect, 0.5))
  const lo = Math.max(vertical ? s.rect[2] : s.rect[0], vertical ? play[2] : play[0])
  const hi = Math.min(vertical ? s.rect[3] : s.rect[1], vertical ? play[3] : play[1])
  const cuts = crossStreets.map((o): readonly [number, number] => (vertical ? [o.rect[2] - 0.5, o.rect[3] + 0.5] : [o.rect[0] - 0.5, o.rect[1] + 0.5]))
  const segments = [...subtractIntervals(lo, hi, cuts)].sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
  const fixed = vertical ? (s.rect[0] + s.rect[1]) / 2 : (s.rect[2] + s.rect[3]) / 2
  const halfLen = (s.name.length * STREET_FONT * STREET_CHAR) / 2
  const candidates: number[] = []
  for (const [a, b] of segments) {
    const mid = (a + b) / 2
    candidates.push(mid)
    if (b - a >= halfLen * 2) {
      candidates.push(a + (b - a) * 0.35, a + (b - a) * 0.65)
    }
  }
  candidates.push((lo + hi) / 2)

  const tryPos = (coord: number, checkCross: boolean): PlacedLabel | undefined => {
    const x = vertical ? fixed : coord
    const y = vertical ? coord : fixed
    const b = textBox(x, y, lines, STREET_FONT, vertical, STREET_CHAR)
    if (!insideRect(b, play, PLAY_MARGIN)) return undefined
    if (vertical ? b[2] < lo - 0.5 || b[3] > hi + 0.5 : b[0] < lo - 0.5 || b[1] > hi + 0.5) return undefined
    if (placed.some((p) => rectsOverlap(b, p, LABEL_PAD))) return undefined
    if (checkCross && crossStreets.some((o) => rectsOverlap(b, o.rect, 0.25))) return undefined
    return { id: `street:${s.name}`, lines, x, y, rotate: vertical, fontSize: STREET_FONT, box: b }
  }

  for (const c of candidates) {
    const hit = tryPos(c, true)
    if (hit) return hit
  }
  for (const c of candidates) {
    const hit = tryPos(c, false)
    if (hit) return hit
  }
  const x = vertical ? fixed : (lo + hi) / 2
  const y = vertical ? (lo + hi) / 2 : fixed
  return { id: `street:${s.name}`, lines, x, y, rotate: vertical, fontSize: STREET_FONT, box: textBox(x, y, lines, STREET_FONT, vertical, STREET_CHAR) }
}

const leaderFor = (box: Rect, tx: number, ty: number): Readonly<{ x1: number; y1: number; x2: number; y2: number }> => ({
  x1: clamp(tx, box[0], box[1]),
  y1: clamp(ty, box[2], box[3]),
  x2: tx,
  y2: ty,
})

const spotOffsets = (): readonly (readonly [number, number])[] => {
  const out: [number, number][] = [[0, 0]]
  for (let dy = 6; dy <= 54; dy += 4) {
    out.push([0, -dy], [0, dy])
  }
  for (let dx = 6; dx <= 48; dx += 6) {
    for (let dy = 0; dy <= 54; dy += 4) {
      if (dy === 0) out.push([-dx, 0], [dx, 0])
      else out.push([-dx, -dy], [dx, -dy], [-dx, dy], [dx, dy])
    }
  }
  return out.sort((a, b) => Math.hypot(a[0] * 1.15, a[1]) - Math.hypot(b[0] * 1.15, b[1]))
}

const OFFSETS = spotOffsets()

export const layoutMapLabels = (m: PocketMap): MapLayout => {
  const placed: Rect[] = []
  let river: PlacedLabel | undefined
  if (m.water !== undefined) {
    const rx = (m.play[0] + m.play[1]) / 2
    const ry = (m.play[2] + m.water) / 2
    const lines = ['Chena River']
    const b = textBox(rx, ry, lines, RIVER_FONT, false, 0.62)
    river = { id: 'river', lines, x: rx, y: ry, rotate: false, fontSize: RIVER_FONT, box: b }
    placed.push(b)
  }

  const streets: PlacedLabel[] = []
  for (const s of m.streets) {
    const placedStreet = placeStreet(s, m.streets, m.play, placed)
    streets.push(placedStreet)
    placed.push(placedStreet.box)
  }

  const known = m.spots.filter((s) => s.known)
  // Larger footprints claim their own center first; smaller adjacent buildings stagger around them.
  const order = [...known].sort((a, b) => (b.rect[1] - b.rect[0]) * (b.rect[3] - b.rect[2]) - (a.rect[1] - a.rect[0]) * (a.rect[3] - a.rect[2]))
  const byId = new Map<string, PlacedLabel>()

  for (const s of order) {
    const visX0 = Math.max(s.rect[0], m.play[0])
    const visX1 = Math.min(s.rect[1], m.play[1])
    const visZ0 = Math.max(s.rect[2], m.play[2])
    const visZ1 = Math.min(s.rect[3], m.play[3])
    const bx = (visX0 + visX1) / 2
    const bz = (visZ0 + visZ1) / 2
    const lines = wrapLabel(s.name, SPOT_WRAP)

    const trySpot = (avoidRoads: boolean): PlacedLabel | undefined => {
      for (const [dx, dy] of OFFSETS) {
        const x = bx + dx
        const y = bz + dy
        const b = textBox(x, y, lines, SPOT_FONT, false, 0.62)
        if (!insideRect(b, m.play, PLAY_MARGIN)) continue
        if (placed.some((p) => rectsOverlap(b, p, LABEL_PAD))) continue
        if (avoidRoads && !(dx === 0 && dy === 0) && m.streets.some((st) => rectsOverlap(b, st.rect, 0.5))) continue
        return {
          id: s.id,
          lines,
          x,
          y,
          rotate: false,
          fontSize: SPOT_FONT,
          box: b,
          ...(pointInRect(x, y, s.rect) ? {} : { leader: leaderFor(b, bx, bz) }),
        }
      }
      return undefined
    }

    const chosen = trySpot(true) ?? trySpot(false) ?? { id: s.id, lines, x: bx, y: bz, rotate: false, fontSize: SPOT_FONT, box: textBox(bx, bz, lines, SPOT_FONT, false, 0.62) }
    byId.set(s.id, chosen)
    placed.push(chosen.box)
  }

  return {
    ...(river ? { river } : {}),
    streets,
    spots: known.map((s) => byId.get(s.id)!),
  }
}

const svg = (tag: string, attrs: Readonly<Record<string, string | number>>, text?: string): SVGElement => {
  const e = document.createElementNS(NS, tag)
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v)))
  if (text !== undefined) e.textContent = text
  return e
}

const box = (r: Rect, cls: string): SVGElement => svg('rect', { x: r[0], y: r[2], width: r[1] - r[0], height: r[3] - r[2], class: cls })

const renderLabel = (l: PlacedLabel, cls: string): SVGElement => {
  const attrs: Record<string, string | number> = { x: l.x, y: l.y, class: cls }
  if (l.rotate) attrs.transform = `rotate(-90 ${l.x} ${l.y})`
  if (l.lines.length === 1) return svg('text', attrs, l.lines[0])
  const el = svg('text', attrs)
  const step = l.fontSize * LINE_HEIGHT
  const firstY = l.y - ((l.lines.length - 1) * step) / 2
  l.lines.forEach((line, i) => {
    el.append(svg('tspan', { x: l.x, y: firstY + i * step }, line))
  })
  return el
}

export const drawMap = (root: HTMLElement, m: PocketMap): void => {
  const [x0, x1, z0, z1] = m.play
  const map = svg('svg', { viewBox: `${x0} ${z0} ${x1 - x0} ${z1 - z0}`, role: 'img', 'aria-label': `Street map: ${m.title}` })
  const river: Rect | undefined = m.water === undefined ? undefined : [x0, x1, z0, m.water]
  const layout = layoutMapLabels(m)
  map.append(
    box(m.play, 'land'),
    ...(river ? [box(river, 'water')] : []),
    ...(layout.river ? [renderLabel(layout.river, 'river')] : []),
    ...m.streets.map((s) => box(s.rect, 'street')),
    ...layout.streets.map((l) => renderLabel(l, 'street-name')),
    ...m.spots.map((s) => box(s.rect, ['spot', s.known ? 'known' : '', s.here ? 'here' : '', s.next ? 'next' : ''].join(' ').trim())),
    ...layout.spots.flatMap((l) => (l.leader ? [svg('line', { ...l.leader, class: 'spot-leader' })] : [])),
    ...layout.spots.map((l) => renderLabel(l, 'spot-name')),
  )
  if (m.you) {
    const { at, facing } = m.you
    const g = svg('g', { class: 'you', transform: `translate(${at.x} ${at.z}) rotate(${(-facing * 180) / Math.PI})` })
    g.append(svg('circle', { r: 3.2 }), svg('path', { d: 'M0 8 L-3 2 L3 2 Z' }))
    map.append(g)
  }
  const margin = document.createElement('ul')
  margin.className = 'margin'
  margin.append(
    ...m.margin.map((p) => {
      const li = Object.assign(document.createElement('li'), { textContent: p.name })
      li.className = [p.here ? 'here' : '', p.next ? 'next' : ''].join(' ').trim()
      return li
    }),
  )
  const where = Object.assign(document.createElement('p'), { className: 'goal', textContent: m.goal ?? '' })
  const legend = Object.assign(document.createElement('p'), { className: 'legend', innerHTML: '<span class="k here"></span>You are here<br><span class="k next"></span>Where to go' })
  const aside = document.createElement('div')
  aside.className = 'aside'
  aside.append(Object.assign(document.createElement('h3'), { className: 'sheet-title', textContent: m.title }), legend, ...(m.margin.length ? [Object.assign(document.createElement('h3'), { textContent: 'Off this map' }), margin] : []))
  root.replaceChildren(where, map, aside)
}
