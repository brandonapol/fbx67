import type { Brawl } from './barfight.ts'
import { PLAYER, wade } from './barfight.ts'
import type { Block, Rig } from './camera.ts'
import { FOV, TOO_CLOSE, blocks, pivot, reach, wanted } from './camera.ts'
import type { Space } from './levels.ts'
import type { Vec } from './world.ts'
import { add, angleBetween, angleTo, distance, scale, vec } from './world.ts'

// The camera in the barfight (#540). The rig is the game's own (camera.ts: level, 1.8 m back, over the right shoulder);
// what the fight decides is what the arm runs into and which way it settles. Elsewhere it settles behind the player's
// back. Here Wade turns with every shove, often with his back to the bar, so it settles on the heading that keeps the
// arm out and Eli and the men near Wade in the frame.

// A fighter's shoulders, below Wade's eye (bodies.wade.eye) minus camera.ts's MARGIN, so a level arm swings over the
// crowd's heads instead of folding on the man beside Wade — whether he wears a cast rig or a gray box — while a
// pitched-down arm still stops against his torso.
const fighterTop = (height: number): number => height * 0.62 + 0.38

// The top of a man sitting it out.
const SITTING = 1.35

// How wide a man is to the arm. Men brawling stand shoulder to shoulder, 0.7 m apart (world.ts, RADIUS): as wide as a
// figure in a quiet room, the one beside Wade would be in the arm's way whichever way it turned.
const MAN = 0.2
const ON_TOP = 0.5

// What stops the camera: the room, and everyone where he is now. The space's own figures are where the fighters stood
// at the shove, so left in they are walls nobody can see. A man laid out is under the arm, one Wade has by the
// collar is in front of him, and one right over Wade when he is down would stop it before it left.
export const fightBlocks = (b: Brawl, s: Space): readonly Block[] => {
  const men = b.fight.fighters
  const inIt = new Set(men.map((x) => x.id))
  const around = men.filter((x) => x.id !== PLAYER && x.heldBy !== PLAYER && x.stance !== 'down' && distance(x.pos, wade(b).pos) > ON_TOP)
  const topOf = (id: string): number => {
    const f = s.figures.find((x) => x.id === id)
    return f === undefined ? 0 : fighterTop(f.height)
  }
  const figures = s.figures.filter((f) => !inIt.has(f.id) && !f.when)
  return [
    ...blocks({ ...s, figures }),
    ...around.map((x) => ({ box: { x: x.pos.x, z: x.pos.z, w: MAN, d: MAN }, y0: 0, y1: x.stance === 'seated' ? Math.min(SITTING, topOf(x.id)) : topOf(x.id) })),
  ]
}

// Who has to be in the frame, and what each costs out of it: Eli above all, wherever he is in the room, then the men on
// the other side near enough to swing. While Wade has a man by the collar or the rack in his hands, what he has hold of,
// in front of him, comes first: it is what the next press acts on.
const NEAR = 3
const ELI = 2
const FOE = 0.5
const IN_HAND = 3
const watched = (b: Brawl): readonly (readonly [Vec, number])[] => {
  const me = wade(b)
  const inHand = me.holding === undefined ? [] : [[add(me.pos, scale(vec(Math.sin(me.facing), Math.cos(me.facing)), 0.8)), IN_HAND] as const]
  const people = b.fight.fighters
    .filter((x) => x.id !== PLAYER && x.stance !== 'seated')
    .flatMap((x): readonly (readonly [Vec, number])[] => (x.id === 'eli' ? [[x.pos, ELI]] : x.side !== me.side && distance(x.pos, me.pos) <= NEAR ? [[x.pos, FOE]] : []))
  return [...inHand, ...people]
}

// Half the frame's width at 16:9, less a margin so a man is not cut by its edge.
const HALF_WIDTH = Math.atan(Math.tan((FOV * Math.PI) / 360) * (16 / 9)) - (4 * Math.PI) / 180

export const inFrame = (eye: Vec, yaw: number, at: Vec): boolean => angleBetween(yaw, angleTo(eye, at)) <= HALF_WIDTH

const HEADINGS = 24
const HIDDEN = 5

// The heading to settle on: of a ring of them and the one it is on, the cheapest. Wade hidden costs most, then the
// people out of the frame, then a short arm; turning costs a little, so it holds still when nothing is gained.
export const fightHeading = (b: Brawl, s: Space, rig: Rig, height: number, bs: readonly Block[] = fightBlocks(b, s)): number => {
  const from = pivot(wade(b).pos, 0, height)
  const people = watched(b)
  const cost = (yaw: number): number => {
    const aim = wanted({ ...rig, yaw, pitch: 0 }, from)
    const k = reach(from, aim, s, bs)
    const eye = vec(from[0] + (aim[0] - from[0]) * k, from[2] + (aim[2] - from[2]) * k)
    const arm = Math.hypot(aim[0] - from[0], aim[2] - from[2]) * k
    const missed = people.reduce((n, [at, w]) => n + (inFrame(eye, yaw, at) ? 0 : w), 0)
    return (arm < TOO_CLOSE + 0.1 ? HIDDEN : 0) + missed + 0.5 * (1 - k) + (0.4 * angleBetween(rig.yaw, yaw)) / Math.PI
  }
  const ring = Array.from({ length: HEADINGS }, (_, i) => rig.yaw + (i * 2 * Math.PI) / HEADINGS)
  return ring.map((yaw) => [yaw, cost(yaw)] as const).reduce((best, x) => (x[1] < best[1] ? x : best))[0]
}
