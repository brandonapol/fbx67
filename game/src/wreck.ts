import type { State } from '../../text-game/src/types.ts'
import { mission, place, pov } from '../../text-game/src/story.ts'
import type { Figure, Prop } from './levels.ts'
import { offer } from './oneHand.ts'
import type { Shot } from './render.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, vec } from './world.ts'

// Wade's morning at the wreck (a3_arm and a3_wreck; docs/acts/act3-missions.md section 4, issue #144): after the fall
// breaks his right arm, Lucy splints it and takes charge while Jake drifts by the fire. Wade wanders over to the engine
// and examines it one-handed: the cut gasket on the fuel cap, the ice-packed sump bowl, and the wired wood sliver
// jamming the sump drain. None of the close-ups names the conclusion; only once all three have been examined can Wade
// wake Jake to open a3_wreck's own menu (show him or keep it).

export const WRECK_MISSION = 'theWreck'
export const YELL_NOTE = 'yell'
export const CHOICE_NOTES = ['wakeJake', 'keepIt'] as const
export type ChoiceNote = (typeof CHOICE_NOTES)[number]

export const CLUES = ['fuelCap', 'sumpBowl', 'sumpDrain'] as const
export type ClueId = (typeof CLUES)[number]
export type WreckLook = ClueId

export type Wreck = Readonly<{ examined: readonly ClueId[] }>

export const freshWreck = (): Wreck => ({ examined: [] })

export const isClue = (id: string): id is ClueId => (CLUES as readonly string[]).includes(id)

export const examine = (w: Wreck, clue: ClueId): Wreck => (w.examined.includes(clue) ? w : { examined: [...w.examined, clue] })

export const allExamined = (w: Wreck | undefined): boolean => w !== undefined && CLUES.every((c) => w.examined.includes(c))

export const remaining = (w: Wreck | undefined): readonly ClueId[] => CLUES.filter((c) => !w?.examined.includes(c))

// Read off the story's queries: Wade at the crash site, before and after the fall's yell.
export const atFall = (s: State): boolean => place(s) === 'crashSite' && pov(s) === 'wade' && mission(s)?.id === WRECK_MISSION

export const examining = (s: State): boolean => place(s) === 'crashSite' && pov(s) === 'wade' && !atFall(s)

// Where Wade stands after Lucy splints his arm by the fire, facing the engine, and where Lucy stands while Wade is POV.
export const WADE_SPAWN = vec(0.0, 2.2)
export const WADE_FACING = angleTo(WADE_SPAWN, vec(-2.9, -0.6))

export const LUCY_AT = vec(1.0, 1.4)

export const lucyFigure: Figure = {
  id: 'lucy',
  cast: 'lucy',
  at: LUCY_AT,
  facing: angleTo(LUCY_AT, WADE_SPAWN),
  height: 1.62,
  activity: 'stand',
  when: (s) => pov(s) === 'wade',
}

// The three engine clues and Jake by the fire.
export const FUEL_CAP_SPOT: Interactable = { id: 'fuelCap', x: -1.8, z: 0.55, r: 1.5, prompt: 'Look at the fuel cap' }
export const SUMP_BOWL_SPOT: Interactable = { id: 'sumpBowl', x: -3.0, z: 0.45, r: 1.5, prompt: 'Look at the sump bowl' }
export const SUMP_DRAIN_SPOT: Interactable = { id: 'sumpDrain', x: -3.85, z: -0.6, r: 1.5, prompt: 'Look at the sump drain' }
export const JAKE_SPOT: Interactable = { id: 'jake', x: 0.6, z: 0.2, r: 2.0, prompt: 'Wake Jake' }
export const WAKE_JAKE_SPOT: Interactable = { id: 'wakeJake', x: 0.6, z: 0.2, r: 2.0, note: 'wakeJake' }
export const KEEP_IT_SPOT: Interactable = { id: 'keepIt', x: -1.4, z: 1.4, r: 2.0, note: 'keepIt' }

export const WRECK_SPOTS: readonly Interactable[] = [FUEL_CAP_SPOT, SUMP_BOWL_SPOT, SUMP_DRAIN_SPOT, JAKE_SPOT, WAKE_JAKE_SPOT, KEEP_IT_SPOT]

// Where to stand clear of the fuselage, engine and figures to look at each spot.
export const STAND_AT: Readonly<Record<ClueId | 'jake', Vec>> = {
  fuelCap: vec(-1.8, 1.0),
  sumpBowl: vec(-3.0, 0.95),
  sumpDrain: vec(-4.2, -0.6),
  jake: vec(0.15, 1.1),
}

// Looking works one-handed (oneHand.ts); Jake's choice opens only once all three clues have been examined.
export const wreckSpot = (s: State, w: Wreck | undefined, id: string, staged?: string): boolean => {
  if (!examining(s)) return false
  if (staged === 'a3_wreck_jake' && allExamined(w)) return id === WAKE_JAKE_SPOT.id || id === KEEP_IT_SPOT.id
  if (isClue(id)) return offer(s, 'look').kind === 'verb'
  return id === JAKE_SPOT.id && allExamined(w)
}

// What Wade sees in each close-up: plain hardware detail, never naming the conclusion (the story's a3_wreck does).
export const CLUE_DETAIL: Readonly<Record<ClueId, Readonly<{ title: string; text: string }>>> = {
  fuelCap: {
    title: 'Fuel cap',
    text: 'The rubber gasket is parted clean through, a fresh cut edge across the lip.',
  },
  sumpBowl: {
    title: 'Sump bowl',
    text: 'The glass bowl is packed solid with clear ice.',
  },
  sumpDrain: {
    title: 'Sump drain',
    text: 'A sliver of spruce is wedged into the drain port, a turn of thin wire holding it flush.',
  },
}

// Small hardware props on the engine cowling, drawn once the plane is down.
export const clueProps: readonly Prop[] = [
  { box: { x: -1.9, z: -0.05, w: 0.14, d: 0.14 }, h: 0.06, y: 0.95, color: '#8a2b20', shape: 'cylinder', while: 'wrecked' },
  { box: { x: -2.95, z: -0.08, w: 0.12, d: 0.12 }, h: 0.16, y: 0.35, color: '#c8dce6', shape: 'cylinder', while: 'wrecked' },
  { box: { x: -3.38, z: -0.6, w: 0.1, d: 0.08 }, h: 0.08, y: 0.28, color: '#a88456', while: 'wrecked' },
]

// Close-up camera shots for each clue on the engine.
export const CLUE_SHOTS: Readonly<Record<ClueId, Shot>> = {
  fuelCap: { eye: [-1.85, 1.35, 0.7], at: [-1.9, 0.95, -0.05] },
  sumpBowl: { eye: [-2.95, 0.75, 0.65], at: [-2.95, 0.4, -0.08] },
  sumpDrain: { eye: [-4.15, 0.65, -0.55], at: [-3.38, 0.3, -0.6] },
}

export const wreckShot = (look: string | undefined, space: string): Shot | undefined =>
  space === 'wreck' && look && isClue(look) ? CLUE_SHOTS[look] : undefined
