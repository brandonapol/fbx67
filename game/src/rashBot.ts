import type { Game } from './prologue.ts'
import { available, focus, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { nextPress } from './rashPlans.ts'
import type { LabStep, Points } from './photoLabBot.ts'
import { act } from './photoLabBot.ts'
import { CAR_SPOT, DOORWAYS, FRONT_DOOR, HIDE_X, STOP_WITHIN, intercepted, lit } from './rashNight.ts'
import { nav } from './eielson.ts'
import type { Vec } from './world.ts'
import { angleTo, distance, sub, vec } from './world.ts'

// A steady player for the rash plan lead-ins (burn and gunpoint) through the wired game (prologue.ts), for the
// headless runs (notesRatchet.ts and the tests): lets the one-handed staged beat play out, takes cover if the hazard
// sweeps, and walks forward until Lucy intercepts and sends the mission's notes. A game with no rash plan under way is
// returned as it is.
const DT = 1 / 30

export const rashOut = (g: Game, limit = 10000): Game => {
  let cur = g
  for (let k = 0; cur.rash && k < limit; k++) {
    const id = nextPress(cur.rash)
    cur = id ? press(cur, id) : tick(cur, still, DT)
  }
  return cur
}

// A player for the rash plans (rashNight.ts), as the mission tests, the notes ratchet and the Act 3 smoke run play them:
// each step of the charge and each look at the office held to its end; down Cushman from doorway to doorway, waiting in
// each until the patrol car leaves time to reach the next; and from the barracks door out along the base's ways to the
// car at the gate.

// A step, or a steer: head for a point a moment, then look again, as on skis (skiBot.ts).
export type RashStep = LabStep | Readonly<{ kind: 'steer'; x: number; z: number; getUp: false }>

const STEER_TICKS = 10

// The line he walks on Cushman's east walk, clear of the piers, the lamp and the street signs.
const LINE_X = 4.4
// The pace it plans at, a little under a walk, and how much later than planned it allows itself to be.
const PACE = 1.3
const LATE = 1.08
const MARGIN = 1

const steer = (p: Vec): RashStep => ({ kind: 'steer', x: p.x, z: p.z, getUp: false })

// Along the walk from where he is to a doorway and into it, or to where Lucy stops him.
const legTo = (from: Vec, door: number | undefined): readonly Vec[] => [
  vec(LINE_X, from.z),
  ...(door === undefined ? [vec(LINE_X, FRONT_DOOR.z - STOP_WITHIN + 1)] : [vec(LINE_X, door), vec(HIDE_X, door)]),
]

// Whether the headlights miss him all the way there, set off now, even running late.
const clear = (t: number, from: Vec, points: readonly Vec[]): boolean => {
  const go = (at: Vec, rest: readonly Vec[], s: number): boolean => {
    const to = rest[0]
    if (!to || intercepted(0, at)) return true
    for (let u = s; u <= s * LATE + MARGIN; u += 0.25) if (lit(t + u, at)) return false
    const d = distance(at, to)
    if (d < 0.4) return go(to, rest.slice(1), s + d / PACE)
    return go(vec(at.x + ((to.x - at.x) * 0.4) / d, at.z + ((to.z - at.z) * 0.4) / d), rest, s + 0.4 / PACE)
  }
  return go(from, points, 0)
}

const walkNext = (g: Game, t: number): RashStep => {
  const here = DOORWAYS.find((z) => Math.abs(g.pos.z - z) < 0.4)
  const next = legTo(g.pos, DOORWAYS.find((z) => z > g.pos.z + 0.4))
  if (here !== undefined && !clear(t, g.pos, next)) {
    const hide = vec(HIDE_X, here)
    return distance(g.pos, hide) < 0.15 ? { kind: 'wait', seconds: 0.5 } : steer(hide)
  }
  // Off the doorway's step onto the walk first, then along it.
  return steer(Math.abs(g.pos.x - LINE_X) > 0.3 ? next[0]! : next[1]!)
}

const OUT: Points = ['dormHallEast', 'dormHall', 'dormEntry', 'dormFrontOut', 'dormLotFoot', 'gateSouthWalk', 'eielsonGate']
  .map((id) => nav.nodes[id]!)
  .map((p) => [p.x, p.z] as const)
const TO_CAR: Points = [...OUT, [-5, 4], [CAR_SPOT.x + 0.4, CAR_SPOT.z - 0.9]]

// What a player does next on a plan; its panels are the caller's but for a stop by the patrol car.
export const rashNext = (g: Game): RashStep => {
  if (g.cutscene) return { kind: 'key', key: 'Enter' }
  const r = g.rashNight
  if (!r) throw new Error('no rash plan under way')
  if (g.panel) return { kind: 'key', key: '1' }
  const spot = available(g)[0]
  if (r.phase === 'walk' && r.caught === undefined) return walkNext(g, r.t)
  if (g.holding || !spot) return { kind: 'wait', seconds: 0.5 }
  if (focus(g)?.id === spot.id) return { kind: 'interact', spot: spot.id, hold: spot.hold !== undefined }
  const d = distance(g.pos, spot)
  const k = d <= spot.r * 0.8 ? 1 : (spot.r * 0.8) / d
  const near = vec(spot.x + (g.pos.x - spot.x) * k, spot.z + (g.pos.z - spot.z) * k)
  const points: Points = d <= spot.r ? [] : r.phase === 'called' ? TO_CAR : [[near.x, near.z]]
  const [x, z] = points.at(-1) ?? [g.pos.x, g.pos.z]
  return { kind: 'walk', spot: spot.id, points, yaw: angleTo(vec(x, z), spot) }
}

export const doStep = (g: Game, s: RashStep): Game => {
  if (s.kind === 'key' && s.key === 'Enter' && g.cutscene) return skipActiveCutscene(g)
  if (s.kind !== 'steer') return act(g, s)
  const to = vec(s.x, s.z)
  const go = (cur: Game, n: number): Game =>
    n === 0 || cur.panel || cur.rashNight?.phase !== g.rashNight?.phase ? cur : go(tick(cur, distance(cur.pos, to) > 0.1 ? { dir: sub(to, cur.pos), hold: false, limit: distance(cur.pos, to) } : still, DT), n - 1)
  return go(g, STEER_TICKS)
}

// A plan from the prompt that picks it to where the story moves on, every step seen on the way.
export const playRash = (g: Game, note: 'none' | 'safe', watch: (g: Game) => void = () => undefined): Game => {
  const picked = press(g, `note:${note}`)
  let cur = picked
  for (let n = 0; cur.story === picked.story; n++) {
    if (n > 1500) throw new Error(`the rash plan bot is stuck in ${cur.space} at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)}, ${cur.rashNight?.phase}`)
    watch(cur)
    cur = doStep(cur, rashNext(cur))
  }
  return cur
}
