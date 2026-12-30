import type { State } from '../../text-game/src/types.ts'
import { mission, oneHanded, place, pov } from '../../text-game/src/story.ts'
import type { Figure } from './levels.ts'
import { offer } from './oneHand.ts'
import type { Shot } from './render.ts'
import type { Interactable, Vec } from './world.ts'
import { add, angleTo, distance, scale, sub, vec } from './world.ts'

// The broken arm (a3_arm into a3_wreck; docs/acts/act3-missions.md section 4, issue #221). Wade comes off the slope to
// the wreck with Lucy at the hatch waving him away, and the one verb there is Reach. The snow gives and he goes down
// against the fuselage on his right arm. The screen is black before he lands: the break is heard, never seen. Then the
// scene's own menu is up over him sitting in the snow, and after its note Lucy climbs out, works a strip of aluminum
// loose at the wing, splints the arm and puts it in a sling.
//
// Both beats are cutscenes, as the crash is (engineOut.ts): everything drawn is a pure function of the seconds since the
// beat began, and interact skips to the end. The story hears only its own notes, from its own menus. Whether the arm is
// broken is the story's oneHanded(state); this module only says when the player sees it.

export type Beat = 'fall' | 'splint'

// The beat Wade is in and the seconds into it; held at its end while the scene's menu is up.
export type Arm = Readonly<{ beat: Beat; t: number }>

// --- Which scene, read off the story ---------------------------------------------------------------------------------

const WRECK_MISSION = 'theWreck'

// Wade at the crash site: before the fall, at the mission's start, and once its first note is sent.
export const atWreck = (s: State): boolean => place(s) === 'crashSite' && pov(s) === 'wade'

export const atFall = (s: State): boolean => atWreck(s) && mission(s)?.id === WRECK_MISSION

export const afterFall = (s: State): boolean => atWreck(s) && !atFall(s)

// --- The beats, in seconds -------------------------------------------------------------------------------------------

// The fall: he reaches, the snow gives, the screen cuts to black, he lands and the arm breaks, and it comes back up.
export const SLIP = 1.6
export const BLACK = 2.05
export const CRACK = 2.3
export const LIGHT = 4.2
export const FALL_TIME = 5.2

const CUT = 0.15

// The splint: Lucy out of the hatch, across to the wing, the strip worked loose, back around his feet to his right side,
// the strip on the arm, and the sling on.
export const OUT = 1.6
export const AT_WING = 3
export const STRIP = 4.4
export const BESIDE = 7.4
export const SPLINTED = 9
export const SLUNG = 10.4
export const SPLINT_TIME = 12

export const timeOf = (b: Beat): number => (b === 'fall' ? FALL_TIME : SPLINT_TIME)

export const playing = (a: Arm | undefined): a is Arm => a !== undefined && a.t < timeOf(a.beat)

export const armFade = (a: Arm | undefined): number => {
  if (a?.beat !== 'fall' || a.t <= BLACK - CUT) return 0
  if (a.t < BLACK) return (a.t - (BLACK - CUT)) / CUT
  return a.t < LIGHT ? 1 : Math.max(0, (FALL_TIME - a.t) / (FALL_TIME - LIGHT))
}

// The one sound of the fall (soundscape.ts): green wood cracking, once, however long the frames are. A skipped fall
// jumps to its end and still has it.
export const cracked = (from: Arm | undefined, to: Arm | undefined): boolean =>
  to?.beat === 'fall' && to.t >= CRACK && (from?.beat !== 'fall' || from.t < CRACK)

// --- Wade ------------------------------------------------------------------------------------------------------------

// He comes in off the slope to the south, and reaches at the hatch, west of Jake.
export const COME_IN = vec(-1.5, 9)
export const REACH_AT = vec(-0.5, 0.6)
const HATCH = vec(-0.2, -0.6)
export const COME_IN_FACING = angleTo(COME_IN, REACH_AT)
const TO_HATCH = angleTo(REACH_AT, HATCH)

// Where he goes down, and sits after, his back to the fuselage.
export const DOWN_AT = vec(-1.6, 0.45)

export const REACH = 'reach'
export const SKIP = 'skipArm'

export const reachSpot: Interactable = { id: REACH, x: HATCH.x, z: 0.1, r: 1.2, prompt: 'Reach down to Lucy' }

export const armSpot = (s: State, a: Arm | undefined, id: string): boolean => id === REACH && a === undefined && atFall(s) && offer(s, 'reach').kind === 'verb'

// Shown clear of the goal and the place name at the top of the screen, between him and the
// camera.
const SKIP_AT: Readonly<Record<Beat, Vec>> = { fall: vec(-0.5, 2.2), splint: vec(-2.5, 2.9) }

export const skipSpot = (a: Arm): Interactable => ({ id: SKIP, ...SKIP_AT[a.beat], r: 1, prompt: a.beat === 'fall' ? 'Skip the fall' : 'Skip the splint' })

const ramp = (from: number, to: number, t: number): number => Math.min(1, Math.max(0, (t - from) / (to - from)))

const between = (a: Vec, b: Vec, u: number): Vec => add(a, scale(sub(b, a), u))

// Seated in the snow, the sit clip's chair height taken off.
const SEAT_DROP = -0.42

export type Stance = Readonly<{ at: Vec; y: number; facing: number; roll: number; seated: boolean }>

// Where Wade is: at the hatch; going over toward his right side, along the fuselage; then sitting against it. `roll` is
// his lean to the right, in radians.
export const stanceOf = (a: Arm): Stance => {
  if (a.beat === 'splint' || a.t >= BLACK) return { at: DOWN_AT, y: SEAT_DROP, facing: 0, roll: 0, seated: true }
  const u = ramp(SLIP, CRACK, a.t) ** 2
  return { at: between(REACH_AT, DOWN_AT, u * 0.6), y: -0.3 * u, facing: TO_HATCH + (-Math.PI / 2 - TO_HATCH) * u, roll: 1.2 * u, seated: false }
}

// How a bone is turned on top of the clip: the way it points in Wade's own frame (x to his left, y up, z ahead), and how
// far toward that from where the clip has it, 0 to 1.
export type Limb = Readonly<{ bone: string; dir: readonly [number, number, number]; weight: number }>

export type Hurt = Readonly<{ limbs: readonly Limb[]; splint: boolean; sling: boolean }>

// The right arm held against his chest: how he holds it from the fall on, and how the sling does.
const HELD: readonly Limb[] = [
  { bone: 'RightArm', dir: [-0.15, -1, 0.1], weight: 1 },
  { bone: 'RightForeArm', dir: [0.75, 0.15, 0.65], weight: 1 },
]

// Sitting in the snow: his legs out in front of him, his good hand under the bad arm.
const SITTING: readonly Limb[] = [
  { bone: 'LeftLeg', dir: [0.12, -0.12, 1], weight: 1 },
  { bone: 'RightLeg', dir: [-0.12, -0.12, 1], weight: 1 },
  { bone: 'LeftArm', dir: [0.3, -1, 0.25], weight: 1 },
  { bone: 'LeftForeArm', dir: [-0.75, 0.05, 0.7], weight: 1 },
]

const reaching = (weight: number): readonly Limb[] => [
  { bone: 'RightArm', dir: [-0.1, -0.35, 1], weight },
  { bone: 'RightForeArm', dir: [0, -0.5, 1], weight },
]

// What the arm looks like on Wade now, or undefined while it is whole and at his side. From the sling on it is the
// story's oneHanded(state), in any space he is in.
export const hurtOf = (s: State, a: Arm | undefined): Hurt | undefined => {
  if (pov(s) !== 'wade' || !oneHanded(s)) return undefined
  if (a?.beat === 'fall') return a.t < BLACK ? { limbs: reaching(ramp(0, 1, a.t)), splint: false, sling: false } : { limbs: [...HELD, ...SITTING], splint: false, sling: false }
  if (a) return { limbs: [...HELD, ...SITTING], splint: a.t >= SPLINTED, sling: a.t >= SLUNG }
  return atFall(s) ? undefined : { limbs: HELD, splint: true, sling: true }
}

// --- Lucy ------------------------------------------------------------------------------------------------------------

export const LUCY_ID = 'lucy'

// Up through the hatch from the chest, as the menu's Lucy is; out on the ground from the splint on.
export const lucyFigure: Figure = {
  id: LUCY_ID,
  at: HATCH,
  facing: 0,
  coat: '#6a3b33',
  skin: '#a8754f',
  hair: '#16130f',
  height: 1.62,
  when: atWreck,
}

type Mark = Readonly<{ t: number; at: Vec; y: number }>

const IN_HATCH = 0.6
const KNEEL = -0.4
const BY_WADE = vec(-2.25, 0.85)

const LUCY_WAY: readonly Mark[] = [
  { t: 0, at: HATCH, y: IN_HATCH },
  { t: OUT, at: vec(-0.5, 0.85), y: 0 },
  { t: AT_WING, at: vec(1.2, 1.1), y: 0 },
  { t: STRIP, at: vec(1.2, 1.1), y: 0 },
  { t: STRIP + 2, at: vec(-1.6, 1.95), y: 0 },
  { t: BESIDE - 0.3, at: BY_WADE, y: 0 },
  { t: BESIDE, at: BY_WADE, y: KNEEL },
]

export type Lucy = Readonly<{ at: Vec; y: number; facing: number; strip: boolean }>

// Where Lucy is, and whether she has the strip in her hands. At work she faces it: the wing, or Wade's arm.
export const lucyOf = (a: Arm | undefined): Lucy => {
  if (a?.beat !== 'splint') return { at: HATCH, y: IN_HATCH, facing: 0, strip: false }
  const i = LUCY_WAY.findIndex((m) => m.t > a.t)
  const strip = a.t >= STRIP && a.t < SPLINTED
  if (i < 0) return { at: BY_WADE, y: KNEEL, facing: angleTo(BY_WADE, DOWN_AT), strip }
  const [from, to] = [LUCY_WAY[i - 1]!, LUCY_WAY[i]!]
  const u = ramp(from.t, to.t, a.t)
  const still = distance(from.at, to.at) < 0.01
  const facing = !still ? angleTo(from.at, to.at) : a.t < STRIP ? Math.PI / 2 : angleTo(BY_WADE, DOWN_AT)
  return { at: between(from.at, to.at, u), y: from.y + (to.y - from.y) * u, facing, strip }
}

// --- The camera ------------------------------------------------------------------------------------------------------

// Held shots, back from him: from behind his right shoulder for the reach, from down the slope while he sits.
const REACH_SHOT: Shot = { eye: [0.4, 2.2, 3.8], at: [-0.6, 0.9, -0.2] }
const DOWN_SHOT: Shot = { eye: [-3.6, 2.3, 4.0], at: [-1.1, 0.5, 0.4] }

export const armShot = (a: Arm | undefined): Shot | undefined => (a === undefined ? undefined : a.beat === 'fall' && a.t < BLACK ? REACH_SHOT : DOWN_SHOT)
