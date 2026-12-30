import type { Pov, Season } from '../../text-game/src/story.ts'
import { lucy } from './lucy.ts'

export const coreCastIds = ['owen', 'curly', 'wade', 'hank'] as const

export const castIds = [...coreCastIds, 'eli', 'joan', 'lucy', 'barnette', 'ashby', 'jake', 'officer', 'dekker'] as const

export type CastId = (typeof castIds)[number]

// Who has a second rig for the cold: the same person, skeleton and clips, dressed for it. Anyone not here wears the one
// rig they have all year. A new winter rig in game/assets/characters.json is one entry here.
export const winterRigs = {
  wade: 'wadeWinter',
  curly: 'curlyWinter',
  lucy: 'lucyWinter',
  eli: 'eliWinter',
} as const satisfies Partial<Record<CastId, string>>

// A model and clip set on disk: a cast member, or one of them in winter clothes.
export type RigId = CastId | (typeof winterRigs)[keyof typeof winterRigs]

export const rigIds: readonly RigId[] = [...castIds, ...Object.values(winterRigs)]

// Freeze-up and deep winter, Acts 2 and 3. The layers come off again at breakup.
const COLD: readonly Season[] = ['freezeup', 'winter']

const inWinter: Partial<Record<CastId, RigId>> = winterRigs

// The rig a cast member wears in the story's season (season(state), through timeOf in lighting.ts).
export const rigFor = (who: CastId, season: Season): RigId => (COLD.includes(season) ? inWinter[who] : undefined) ?? who

// What a season's clothes add to the cast every game loads: nothing until the cold, so the summer acts never pay for it.
export const extraRigs = (season: Season): readonly RigId[] =>
  COLD.includes(season) ? Object.values(winterRigs) : []

export const clipIds = ['idle', 'walk', 'jog', 'run', 'sneak', 'sit', 'sitDrink', 'drink', 'talk', 'wave'] as const

export type ClipId = (typeof clipIds)[number]

export type Activity = 'stand' | 'sit' | 'sitDrink' | 'drink'

export type Motion = Readonly<{ speed: number; sneaking: boolean; activity: Activity; talking: boolean }>

// Paces, in m/s. Jog is the town pace (run held outdoors); run is the sprint clip's own speed, for chases.
export const WALK_SPEED = 1.4
export const JOG_SPEED = 3.5
export const RUN_SPEED = 5.3
// Indoors nobody runs: run held is a brisk walk, kept under JOGGING so the walk clip plays at a rate that matches it.
export const INDOOR_PACE = 1.8
const MOVING = 0.15
const JOGGING = (WALK_SPEED + JOG_SPEED) / 2
const RUNNING = (JOG_SPEED + RUN_SPEED) / 2

// The ground speed each moving clip was authored at, measured from its feet in stance (docs/art/pipeline.md).
const clipSpeed: Partial<Record<ClipId, number>> = { walk: WALK_SPEED, sneak: WALK_SPEED, jog: 4.0, run: RUN_SPEED }

export const castFor = (figureId: string): CastId | undefined =>
  (castIds as readonly string[]).includes(figureId) ? (figureId as CastId) : undefined

export const clipFor = (m: Motion): ClipId => {
  if (m.speed > RUNNING) return 'run'
  if (m.speed > JOGGING) return 'jog'
  if (m.speed > MOVING) return m.sneaking ? 'sneak' : 'walk'
  if (m.activity === 'sit' || m.activity === 'sitDrink') return m.activity
  if (m.talking) return 'talk'
  return m.activity === 'drink' ? 'drink' : 'idle'
}

const clamp = (lo: number, hi: number, x: number): number => Math.min(hi, Math.max(lo, x))

export const playbackRate = (clip: ClipId, speed: number): number => {
  const authored = clipSpeed[clip]
  if (authored === undefined) return 1
  return clip === 'walk' || clip === 'sneak' ? clamp(0.5, 1.6, speed / authored) : clamp(0.7, 1.4, speed / authored)
}

export const clipUrl = (base: string, rig: RigId, clip: ClipId): string => `${base}characters/anims/${rig}/${clip}.glb`

export const modelUrl = (base: string, rig: RigId): string => `${base}characters/${rig}.glb`

// Who the player is, by the story's pov(state): the model and clip set, the camera's eye height (the pivot the arm
// hangs from) and the footstep voice (tread: a pitch and a weight). Wade is nineteen, taller and lighter than Owen: a higher eye, a lighter, quicker
// step. Lucy's body is hers, in lucy.ts.
export type Tread = Readonly<{ pitch: number; weight: number }>

export type Body = Readonly<{ cast?: CastId; eye: number; tread: Tread }>

export const bodies: Readonly<Record<Pov, Body>> = {
  owen: { cast: 'owen', eye: 1.7, tread: { pitch: 1, weight: 1 } },
  wade: { cast: 'wade', eye: 1.8, tread: { pitch: 1.15, weight: 0.85 } },
  lucy,
}
