import type { Brawl } from './barfight.ts'
import { WARN_AT, hangs, thingsNow, who } from './barfight.ts'
import type { Fight, Fighter, ThingKind } from './combat.ts'
import { BURN_TIME, HIT_STAGGER, PUNCH_COOL, PUNCH_WINDUP, RISE_TIME, SHOVE_TIME } from './combat.ts'
import { COUNTER, STOVE } from './silverPan.ts'
import type { Vec } from './world.ts'
import { add, hits, length, scale, vec } from './world.ts'

// What the barfight looks like (#540): how each man carries himself, where the bottles and the rack are, a burnt man's
// smoke and the patrol car's headlights, read off the fight (combat.ts) as data. fightBodies.ts draws it. Everything is
// a body, a thing or a light in the room: no marks over heads, no sparks. With reduced motion a tell is a held pose:
// nothing ramps, lunges, drifts or sweeps, and every cue is still there.

// Arms: hanging; cocked back to throw; one out (a punch thrown); both out (a shove, a hand on a collar, the rack);
// carrying a bottle.
export type Arms = 'down' | 'cocked' | 'punch' | 'both' | 'carry'

// Degrees the body tips, ahead (to the way he faces) and to his left, about his feet; meters he leans into it; and how
// far a burnt man's smoke has thinned, from 1 to 0.
export type Tell = Readonly<{ ahead: number; left: number; lunge: number; arms: Arms; smoke: number }>

export const still: Tell = { ahead: 0, left: 0, lunge: 0, arms: 'down', smoke: 0 }

export const LAID_OUT = -80
const COCK = -16
const THROW = 14
const LUNGE = 16
const LUNGE_BY = 0.15
const ROCK = 22
const BURNT = 26
// How long a punch thrown shows after it lands or misses.
export const SWING_TIME = 0.22
// A man smokes this long after he comes off the stove.
export const SMOKE_TIME = 4

const forward = (facing: number): Vec => vec(Math.sin(facing), Math.cos(facing))

const clamp = (x: number): number => Math.max(0, Math.min(1, x))

// Seconds since he threw, while it still shows. A punch sets `cool` to PUNCH_COOL, and it runs down from there; the
// drunk's friends open the fight with a longer one already running (barfight.ts), which on its way down is no punch.
const OPENING = 2
const thrown = (x: Fighter, t: number): number | undefined => {
  const since = PUNCH_COOL - x.cool
  return since >= 0 && since < SWING_TIME && x.cool + t > OPENING + 0.01 ? since : undefined
}

// Rocked by a shove or a punch: he tips the way he was sent, and straightens as it wears off.
const rocked = (x: Fighter, k: number): Tell => {
  const speed = length(x.vel)
  const f = forward(x.facing)
  const way = speed > 0.05 ? scale(x.vel, 1 / speed) : scale(f, -1)
  return { ...still, ahead: ROCK * k * (way.x * f.x + way.z * f.z), left: ROCK * k * (way.x * f.z - way.z * f.x) }
}

const byStance = (x: Fighter, reduced: boolean): Tell | undefined => {
  if (x.stance === 'down') return { ...still, ahead: LAID_OUT }
  if (x.stance === 'rising') return { ...still, ahead: LAID_OUT * (reduced ? 0.5 : clamp(x.timer / RISE_TIME)) }
  if (x.stance === 'staggered') return rocked(x, reduced ? 0.6 : clamp(x.timer / HIT_STAGGER))
  if (x.stance === 'held') return { ...still, ahead: 12 }
  if (x.stance === 'burned') return { ...still, ahead: BURNT, smoke: reduced ? (x.timer > BURN_TIME - SMOKE_TIME ? 0.6 : 0) : clamp((x.timer - BURN_TIME + SMOKE_TIME) / SMOKE_TIME) }
  if (x.stance === 'pinned') return { ...still, ahead: -8 }
  if (x.stance === 'wary') return { ...still, ahead: -10 }
  return undefined
}

export const tellOf = (f: Fight, x: Fighter, reduced: boolean): Tell => {
  if (x.stance === 'seated') return still
  const bound = byStance(x, reduced)
  if (bound) return bound
  if (x.shoving > 0) {
    const k = reduced ? 0.6 : clamp(x.shoving / SHOVE_TIME)
    return { ...still, ahead: LUNGE * k, lunge: reduced ? 0 : LUNGE_BY * k, arms: 'both' }
  }
  if (x.windup !== undefined) return { ...still, ahead: COCK * (reduced ? 1 : clamp(x.windup / PUNCH_WINDUP)), arms: 'cocked' }
  const since = thrown(x, f.t)
  if (since !== undefined) return { ...still, ahead: THROW * (reduced ? 0.6 : 1 - since / SWING_TIME), arms: 'punch' }
  if (x.holding === undefined) return still
  return { ...still, ahead: -4, arms: f.things.find((t) => t.id === x.holding)?.kind === 'bottle' ? 'carry' : 'both' }
}

// The tell for one man in the brawl; none for a man who isn't in it.
export const tellFor = (b: Brawl, id: string, reduced: boolean): Tell | undefined => {
  const x = who(b, id)
  return x && tellOf(b.fight, x, reduced)
}

// --- The bottles and the rack ----------------------------------------------------------------------------------------

export const BAR_TOP = 1.16

// Where a thing is: over the door, on the bar, in a man's hands, or dropped on the floor. `y` is its middle.
export type Shown = Readonly<{ id: string; kind: ThingKind; where: 'wall' | 'bar' | 'hand' | 'floor'; at: Vec; y: number; facing: number; broken: boolean; by?: string }>

export const BOTTLE = { h: 0.28, r: 0.045 } as const

// He carries the rack at his chest, high enough that the frame, cut at his waist, shows it.
const RACK_HELD = 1.4

export const shownThings = (b: Brawl | undefined): readonly Shown[] =>
  thingsNow(b).map((t): Shown => {
    const base = { id: t.id, kind: t.kind, broken: t.broken === true }
    const by = t.by === undefined ? undefined : b && who(b, t.by)
    if (by) return { ...base, where: 'hand', at: add(by.pos, scale(forward(by.facing), t.kind === 'rack' ? 0.6 : 0.5)), y: t.kind === 'rack' ? RACK_HELD : 1.15, facing: by.facing, by: by.id }
    if (hangs(t)) return { ...base, where: 'wall', at: t.pos, y: 2.45, facing: 0 }
    if (hits(t.pos, COUNTER, 0.01)) return { ...base, where: 'bar', at: t.pos, y: BAR_TOP + BOTTLE.h / 2, facing: 0 }
    return { ...base, where: 'floor', at: t.pos, y: t.kind === 'rack' ? 0.08 : BOTTLE.r, facing: 0 }
  })

// --- The stove -------------------------------------------------------------------------------------------------------

// How bright the stove's grate is: lit all through, and brighter while a man it has just burnt comes off it.
export const GRATE = 1
export const stoveGlow = (b: Brawl | undefined, reduced: boolean): number =>
  GRATE + (b ? Math.max(0, ...b.fight.fighters.map((x) => tellOf(b.fight, x, reduced).smoke)) : 0)

export const GRATE_AT = { x: STOVE.x + STOVE.w / 2, y: 0.42, z: STOVE.z } as const

// --- The headlights --------------------------------------------------------------------------------------------------

// The warning: a patrol car's headlights come through the front windows and sweep the room as it pulls up, then stand
// on the door until the law is through it. One sweep, no strobe; with reduced motion they come up on the door and stay.
export const SWEEP = 2.5
const COME_UP = 0.4
// The beam crosses the room from the back bar to the door.
const FROM_Z = -4
const TO_Z = 4.4

export type Beam = Readonly<{ level: number; z: number }>

export const headlights = (b: Brawl | undefined, reduced: boolean): Beam | undefined => {
  if (!b || b.fight.t < WARN_AT) return undefined
  const since = b.fight.t - WARN_AT
  const k = reduced ? 1 : clamp(since / SWEEP)
  return { level: clamp(since / COME_UP), z: FROM_Z + (TO_Z - FROM_Z) * k }
}

// How much of the beam is in a window at z: all of it as the light passes, half once the car has stopped.
export const paneLight = (beam: Beam, z: number): number => beam.level * Math.max(0.5, 1 - Math.abs(beam.z - z) / 3)

