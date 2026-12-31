import { oneHanded, pov } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { CIGARETTE, focus } from './prologue.ts'

// Wade's one-handed animations (issue #220). While the story's oneHanded(state) holds, the right arm is held in the
// sling over whatever clip he plays, so every clip in the library (the walk and the idle among them) has a one-handed
// form with no new motion. What he does with a hand, opening a door and smoking, his left hand does. All of it is data
// and pure functions here; slingRig.ts puts it on the bones.

// A bone and the way it points, down its length, in Wade's own frame at rest: x to his left, y up, z ahead. A bone with
// no direction keeps its rest pose. Listed parents first.
export type Limb = Readonly<{ bone: string; dir?: readonly [number, number, number] }>

// The right arm in the sling: the upper arm down his side, the forearm up across his chest.
export const SLUNG: readonly Limb[] = [
  { bone: 'RightShoulder' },
  { bone: 'RightArm', dir: [-0.25, -0.9, 0.35] },
  { bone: 'RightForeArm', dir: [0.8, 0.24, 0.56] },
  { bone: 'RightHand', dir: [1, 0.15, 0] },
]

// The left hand on a doorknob, the door pushed open, and a cigarette at his mouth.
export const leftPoses = {
  knob: [
    { bone: 'LeftShoulder' },
    { bone: 'LeftArm', dir: [0.1, -0.7, 0.7] },
    { bone: 'LeftForeArm', dir: [0, -0.1, 1] },
    { bone: 'LeftHand', dir: [-0.1, -0.1, 1] },
  ],
  push: [
    { bone: 'LeftShoulder' },
    { bone: 'LeftArm', dir: [0.05, -0.4, 0.9] },
    { bone: 'LeftForeArm', dir: [0, -0.15, 1] },
    { bone: 'LeftHand', dir: [0, 0.4, 0.9] },
  ],
  smoke: [
    { bone: 'LeftShoulder' },
    { bone: 'LeftArm', dir: [0.29, -0.2, 0.9] },
    { bone: 'LeftForeArm', dir: [-0.33, 1.05, -0.45] },
    { bone: 'LeftHand', dir: [-0.85, 0.5, -0.2] },
  ],
} as const satisfies Readonly<Record<string, readonly Limb[]>>

export type LeftPose = keyof typeof leftPoses

export type LeftAct = 'free' | 'door' | 'smoke'

export type Arms = Readonly<{ left: LeftAct; cigarette: boolean }>

// The spots in the spaces that are a door with a knob (levels.ts, downtown.ts).
const DOORS: readonly string[] = ['door', 'front', 'silverPan', 'boardingHouse', 'landOffice']

const STILL = 0.1

// Stopped at a door he can go through, or trying one that is locked.
const atDoor = (g: Game): boolean => g.panel?.kind === 'locked' || (Math.hypot(g.vel.x, g.vel.z) < STILL && DOORS.includes(focus(g)?.id ?? ''))

// With one lit he takes a drag this often, for this long.
export const DRAG_EVERY = 7
export const DRAG = 2

const smoking = (g: Game): boolean => g.holding?.id === CIGARETTE || (g.lit === true && g.t % DRAG_EVERY < DRAG)

// Which arms Wade plays: undefined for the clip as it is, both hands his own. The story says when (story.ts, oneHanded).
export const armsOf = (g: Game): Arms | undefined =>
  pov(g.story) === 'wade' && oneHanded(g.story)
    ? { left: atDoor(g) ? 'door' : smoking(g) ? 'smoke' : 'free', cigarette: g.lit === true || g.holding?.id === CIGARETTE }
    : undefined

// The left hand as it is now: the act it is in, the seconds since it began, and how far it is from the clip toward the
// act's pose, 0 to 1. It lets go of one act before it starts another.
export type Left = Readonly<{ act: LeftAct; age: number; weight: number }>

const REACH_TIME = 0.35

export const stepLeft = (was: Left | undefined, act: LeftAct, dt: number): Left => {
  if (!was) return { act, age: Infinity, weight: act === 'free' ? 0 : 1 }
  if (act === was.act) return { act, age: was.age + dt, weight: act === 'free' ? 0 : Math.min(1, was.weight + dt / REACH_TIME) }
  const weight = Math.max(0, was.weight - dt / REACH_TIME)
  return weight > 0 ? { ...was, age: was.age + dt, weight } : { act, age: 0, weight: 0 }
}

// The door: hand to the knob, a push, and back to the knob while he stands there.
const PUSH_FROM = 0.5
const PUSH_TIME = 0.9

export const pushAt = (age: number): number => (age > PUSH_FROM && age < PUSH_FROM + PUSH_TIME ? Math.sin(((age - PUSH_FROM) / PUSH_TIME) * Math.PI) : 0)
