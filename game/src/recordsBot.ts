import type { Game } from './prologue.ts'
import { focus } from './prologue.ts'
import type { LabStep, Points } from './photoLabBot.ts'
import { act } from './photoLabBot.ts'
import type { Search, Way } from './recordsSearch.ts'
import { COUNTER_SPOT, LOCK_SPOT, MAP_SPOT, PULL_SPOT, PUSH_SPOT, RETURN_SPOT, TAKE_SPOT, inMapRoom, spotter } from './recordsSearch.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, distance, vec } from './world.ts'

// A player for Lucy's search of the land office (recordsSearch.ts), as the mission tests, the notes ratchet and the Act 2
// smoke run play it. The custodian's round and the patrol car's passes are data, so it can see them coming: it goes to
// the next thing to do when there is time to do it and get back out of sight, and waits in the map room when there isn't.

const HIDE = vec(2.4, 6.1)
// The clear lane along the clerks' side, and the way round the counter's east end.
const LANE_Z = 3.65
const GAP_X = 2.4

// Where she stands to use each spot.
const STAND: Readonly<Record<string, Vec>> = {
  [PULL_SPOT.id]: vec(-4.05, 3.65),
  [PUSH_SPOT.id]: vec(-4.05, 3.65),
  [TAKE_SPOT.id]: vec(-4.6, 2.9),
  [RETURN_SPOT.id]: vec(-4.6, 2.9),
  [COUNTER_SPOT.id]: vec(0.6, -0.3),
  [MAP_SPOT.id]: vec(3.0, 6.7),
  [LOCK_SPOT.id]: vec(-2.1, 4.3),
}

// Between a place and the lane.
const toLane = (p: Vec): Points => (p.z < 0.95 ? [[GAP_X, -0.3], [GAP_X, LANE_Z]] : inMapRoom(p) ? [[GAP_X, 6.1], [GAP_X, LANE_Z]] : [[p.x, LANE_Z]])

export const pathTo = (from: Vec, to: Vec): Points => [...(inMapRoom(from) && inMapRoom(to) ? [] : [...toLane(from), ...[...toLane(to)].reverse()]), [to.x, to.z]]

// The pace it plans at, a little under a walk for the turns; how much later than planned it allows itself to be; and the
// slack on top.
const PACE = 1.2
const LATE = 1.25
const MARGIN = 2
const SAMPLE = 0.25

type Leg = Readonly<{ points: Points; stay: number; holding?: string }>
type Moment = Readonly<{ at: Vec; t: number; holding?: string }>

const samples = (from: Vec, legs: readonly Leg[]): readonly Moment[] => {
  const out: Moment[] = []
  let at = from
  let t = 0
  legs.forEach((l) => {
    l.points.forEach(([x, z]) => {
      const to = vec(x, z)
      const d = distance(at, to)
      const n = Math.max(1, Math.ceil(d / (PACE * SAMPLE)))
      for (let i = 1; i <= n; i++) out.push({ at: vec(at.x + ((to.x - at.x) * i) / n, at.z + ((to.z - at.z) * i) / n), t: t + (d / PACE) * (i / n) })
      at = to
      t += d / PACE
    })
    for (let u = 0; u <= l.stay; u += SAMPLE) out.push({ at, t: t + u, holding: l.holding })
    t += l.stay
  })
  return out
}

// Whether nobody would catch her on this plan, started now, even running late.
export const clear = (s: Search, from: Vec, legs: readonly Leg[], drawerOut = s.drawerOut): boolean =>
  samples(from, legs).every(({ at, t, holding }) => {
    for (let u = t; u <= t * LATE + MARGIN; u += SAMPLE) if (spotter(s.clock + u, { at, flashlight: holding === MAP_SPOT.id, drawerOut })) return false
    return true
  })

const WAIT: LabStep = { kind: 'wait', seconds: 0.5 }

// A walk ends turned to what she is going to use; with no points it is only the turn.
const walk = (from: Vec, points: Points, look: Vec): LabStep => {
  const [x, z] = points.at(-1) ?? [from.x, from.z]
  return { kind: 'walk', spot: 'records', points, yaw: angleTo(vec(x, z), look) }
}

// The next thing the search needs, reading `way`.
const nextSpot = (s: Search, way: Way): Interactable & Readonly<{ hold: number }> => {
  if (s.drawerOut) return PUSH_SPOT
  if (s.phase === 'files') return s.looked ? TAKE_SPOT : PULL_SPOT
  if (s.phase === 'book') return way === COUNTER_SPOT.note ? COUNTER_SPOT : MAP_SPOT
  return s.phase === 'read' ? RETURN_SPOT : LOCK_SPOT
}

// What a player does next in the search.
export const recordsNext = (g: Game, way: Way): LabStep => {
  const s = g.records
  if (!s) throw new Error('no search of the land office')
  if (g.cutscene) return { kind: 'key', key: 'Enter' }
  // Every panel here has one button: on along the line, close it, or try again.
  if (g.panel) return { kind: 'key', key: '1' }
  if (g.holding || s.caught) return WAIT
  const spot = nextSpot(s, way)
  const stand = STAND[spot.id]!
  const there = distance(g.pos, stand) < 0.4
  // Pulling the drawer means pushing it back in too, before anyone comes by.
  const stay = spot.id === PULL_SPOT.id ? spot.hold + PUSH_SPOT.hold + 1 : spot.hold
  const back: Leg = { points: spot.id === LOCK_SPOT.id ? [] : pathTo(stand, HIDE), stay: 0 }
  const use = { points: there ? [] : pathTo(g.pos, stand), stay, holding: spot.id }
  if (s.drawerOut || clear(s, g.pos, [use, back], spot.id === PULL_SPOT.id)) {
    if (!there) return walk(g.pos, pathTo(g.pos, stand), spot)
    return focus(g)?.id === spot.id ? { kind: 'interact', spot: spot.id, hold: true } : walk(g.pos, [], spot)
  }
  return distance(g.pos, HIDE) < 0.6 ? WAIT : walk(g.pos, pathTo(g.pos, HIDE), vec(HIDE.x, 8))
}

// The whole search from where it starts to the back door locked.
export const playRecords = (g: Game, way: Way, steps = 1000): Game => {
  let cur = g
  for (let n = 0; cur.records && cur.space === 'records'; n++) {
    if (n > steps) throw new Error(`the records bot is stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)}, ${cur.records.phase}, clock ${cur.records.clock.toFixed(1)}`)
    cur = act(cur, recordsNext(cur, way))
  }
  return cur
}
