import type { SceneId, State } from '../../text-game/src/types.ts'
import { curlyTalks } from '../../text-game/src/logic.ts'
import { ACT4_TOWN_STAGE_SCENES, act4TownStage } from '../../text-game/src/queries.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { JAKE_HEIGHT, jakeLook } from './bushStrip.ts'
import type { Interactable } from './world.ts'
import { angleTo, vec } from './world.ts'

// Act 4 breakup town, Ashby's hotel lunches, and the courthouse steps (Part of #5):
// - `breakupTown` (exterior, spring thaw): Prudhoe Bay on the radio (news), visiting hours (curly), and Jake on
//   crutches (jake).
// - `hotelLunch` (interior, hotel dining room): Ashby's offer (offer) and the wired second lunch (wire).
// - `courthouse` (exterior, Fairbanks courthouse steps): Barnette on the record (testify).
//
// Each space routes only its listed scenes (`router.ts` reads `scenes`). The engine never copies scene text or
// re-implements story gates: interacting with a spot opens the story's own `menu(state)` and sends its note.
// Local x east, z south, as every space.

export type Act4TownSpace = 'breakupTown' | 'hotelLunch' | 'courthouse'

export const BREAKUP_TOWN_SCENES: readonly SceneId[] = [
  ACT4_TOWN_STAGE_SCENES.news,
  ACT4_TOWN_STAGE_SCENES.curly,
  ACT4_TOWN_STAGE_SCENES.jake,
]
export const HOTEL_LUNCH_SCENES: readonly SceneId[] = [
  ACT4_TOWN_STAGE_SCENES.offer,
  ACT4_TOWN_STAGE_SCENES.wire,
]
export const COURTHOUSE_SCENES: readonly SceneId[] = [ACT4_TOWN_STAGE_SCENES.testify]

export const ACT4_TOWN_SCENES: readonly SceneId[] = [
  ...BREAKUP_TOWN_SCENES,
  ...HOTEL_LUNCH_SCENES,
  ...COURTHOUSE_SCENES,
]

const wall = (x: number, z: number, w: number, d: number, color: string, h = 3.2): Prop => ({
  box: { x, z, w, d },
  h,
  color,
  solid: true,
  occludes: true,
})

const on = (x: number, z: number, w: number, d: number, y: number, h: number, color: string, shape?: 'cylinder'): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  ...(shape ? { shape } : {}),
})

// --- Spring breakup town (news, visiting hours, Jake on crutches) ---

const TOWN_W = 22
const TOWN_D = 18

export const TOWN_SPAWN = vec(0, 6.5)
export const TOWN_SPAWN_FACING = Math.PI
export const TOWN_LAMP = vec(-8.2, 4.5)
export const TOWN_LAMP_HEAD = 4.6

const NEWS_TABLE_AT = vec(-5.5, -3.6)
const VISITING_COUNTER_AT = vec(5.5, -3.6)
const JAKE_AT = vec(0.4, -3.4)

export const NEWS_SPOT: Interactable = { id: 'radio', x: NEWS_TABLE_AT.x, z: -2.4, r: 2.2, prompt: 'Listen to the radio' }
export const CURLY_VISIT_SPOT: Interactable = { id: 'visiting', x: VISITING_COUNTER_AT.x, z: -2.4, r: 2.2, prompt: 'Step up to the visiting window' }
export const JAKE_VISIT_SPOT: Interactable = { id: 'jake', x: JAKE_AT.x, z: -2.3, r: 2.2, prompt: 'Talk to Jake' }

const slush = '#9c968c'
const mud = '#5c5246'
const timber = '#6d553e'
const brick = '#7a5242'
const siding = '#8a8272'

const townProps: readonly Prop[] = [
  // Storefronts along the north edge of the boardwalk: the café/porch west, porch center, jail annex east.
  wall(-7.2, -6.2, 7.6, 3.0, siding, 4.8),
  wall(0.2, -6.2, 7.2, 3.0, timber, 4.5),
  wall(7.4, -6.2, 7.2, 3.0, brick, 5.0),
  // Wooden boardwalk along the frontage (deck, not solid).
  { box: { x: 0, z: -3.4, w: 20, d: 2.4 }, h: 0.14, color: '#7a6349', deck: true },
  // Meltwater puddles in the street and slush banks piled along the south curb.
  { box: { x: -3.5, z: 2.2, w: 4.2, d: 1.6 }, h: 0.02, color: '#58646e', flat: true },
  { box: { x: 4.2, z: 3.1, w: 3.6, d: 1.4 }, h: 0.02, color: '#58646e', flat: true },
  { box: { x: 0, z: 8.2, w: TOWN_W, d: 1.2 }, h: 0.5, color: slush, solid: true },
  // Radio and reel-to-reel table on the west boardwalk (news beat).
  { box: { x: NEWS_TABLE_AT.x, z: NEWS_TABLE_AT.z, w: 1.2, d: 0.7 }, h: 0.78, color: '#5a3f2a', solid: true },
  on(NEWS_TABLE_AT.x - 0.28, NEWS_TABLE_AT.z, 0.36, 0.22, 0.78, 0.24, '#4a3524'),
  { ...on(NEWS_TABLE_AT.x - 0.28, NEWS_TABLE_AT.z + 0.12, 0.18, 0.03, 0.86, 0.07, '#ffc27a'), glow: true },
  on(NEWS_TABLE_AT.x + 0.26, NEWS_TABLE_AT.z, 0.44, 0.32, 0.78, 0.14, '#3a3a38'),
  on(NEWS_TABLE_AT.x + 0.16, NEWS_TABLE_AT.z, 0.16, 0.16, 0.92, 0.03, '#8a8a86', 'cylinder'),
  on(NEWS_TABLE_AT.x + 0.36, NEWS_TABLE_AT.z, 0.16, 0.16, 0.92, 0.03, '#8a8a86', 'cylinder'),
  // Visiting counter and barred window on the east boardwalk (visiting hours beat).
  { box: { x: VISITING_COUNTER_AT.x, z: VISITING_COUNTER_AT.z, w: 1.8, d: 0.6 }, h: 0.85, color: '#4d4640', solid: true },
  ...[-0.6, -0.2, 0.2, 0.6].map((dx): Prop => on(VISITING_COUNTER_AT.x + dx, VISITING_COUNTER_AT.z - 0.22, 0.05, 0.05, 0.85, 1.35, '#2c2c2c', 'cylinder')),
  // Jake's crutches leaning beside the center porch rail (family beat).
  on(JAKE_AT.x + 0.65, JAKE_AT.z, 0.06, 0.06, 0.14, 1.35, '#8c6e4a'),
  on(JAKE_AT.x + 0.8, JAKE_AT.z, 0.06, 0.06, 0.14, 1.35, '#8c6e4a'),
  // Streetlamp on the west side of the street.
  { box: { x: TOWN_LAMP.x, z: TOWN_LAMP.z, w: 0.18, d: 0.18 }, h: TOWN_LAMP_HEAD, color: '#3b3d3e', solid: true, shape: 'cylinder' },
  { ...on(TOWN_LAMP.x + 0.3, TOWN_LAMP.z, 0.38, 0.38, TOWN_LAMP_HEAD - 0.1, 0.18, '#ffd9a0', 'cylinder'), glow: true },
]

const townFigures: readonly Figure[] = [
  { id: 'lucy', at: vec(-4.1, -3.6), facing: 0, coat: '#54665c', skin: '#d8a684', hair: '#231e1b', height: 1.68, activity: 'stand', when: (s) => act4TownStage(s) === 'news' && s.afterConfession === 'stay' },
  { id: 'dottie', at: vec(-4.1, -3.6), facing: 0, coat: '#7a8fa0', skin: '#e3bfa0', hair: '#a8a29a', height: 1.6, activity: 'stand', when: (s) => act4TownStage(s) === 'news' && s.afterConfession === 'turn' },
  { id: 'eli', at: vec(-4.1, -3.6), facing: 0, coat: '#4c5244', skin: '#c89572', hair: '#1e1a18', height: 1.78, activity: 'stand', when: (s) => act4TownStage(s) === 'news' && s.afterConfession !== 'stay' && s.afterConfession !== 'turn' },
  { id: 'curly', cast: 'curly', at: vec(VISITING_COUNTER_AT.x, VISITING_COUNTER_AT.z - 0.55), facing: 0, height: 1.75, activity: 'sit', when: (s) => act4TownStage(s) === 'curly' && curlyTalks(s) },
  { ...jakeLook, id: 'jake', at: JAKE_AT, facing: 0, height: JAKE_HEIGHT, activity: 'stand', when: (s) => act4TownStage(s) === 'jake' },
]

export const breakupTown: Space = {
  id: 'breakupTown',
  act: 'Act 4: Breakup',
  scenes: BREAKUP_TOWN_SCENES,
  name: 'Fairbanks — Breakup',
  interior: false,
  size: { w: TOWN_W, d: TOWN_D },
  ground: mud,
  spawn: TOWN_SPAWN,
  spawnFacing: TOWN_SPAWN_FACING,
  props: townProps,
  figures: townFigures,
  spots: [NEWS_SPOT, CURLY_VISIT_SPOT, JAKE_VISIT_SPOT],
}

// --- Hotel dining room (offer and wired second lunch) ---

const HOTEL_W = 12
const HOTEL_D = 10

// Far enough in from the south door that the camera's arm stands in the room.
export const HOTEL_SPAWN = vec(0, 2.6)
export const ASHBY_BOOTH_AT = vec(3.2, -1.6)
export const ASHBY_BOOTH_SPOT: Interactable = { id: 'ashbyBooth', x: 3.2, z: -0.2, r: 2.0, prompt: 'Sit down with Ashby' }
export const HOTEL_SPAWN_FACING = angleTo(HOTEL_SPAWN, ASHBY_BOOTH_SPOT)

const hotelWall = '#78634e'
const linen = '#e5dfd1'
const boothLeather = '#5c2c28'

const hotelProps: readonly Prop[] = [
  // Perimeter walls with door gap on the south wall.
  wall(0, -HOTEL_D / 2, HOTEL_W, 0.25, hotelWall),
  wall(-3.35, HOTEL_D / 2, 5.3, 0.25, hotelWall),
  wall(3.35, HOTEL_D / 2, 5.3, 0.25, hotelWall),
  wall(-HOTEL_W / 2, 0, 0.25, HOTEL_D, hotelWall),
  wall(HOTEL_W / 2, 0, 0.25, HOTEL_D, hotelWall),
  // Tall dining-room windows along the north wall overlooking spring breakup light on Second.
  { ...on(-2.5, -HOTEL_D / 2 + 0.14, 2.4, 0.06, 0.95, 1.8, '#dce4ec'), glow: true },
  { ...on(2.5, -HOTEL_D / 2 + 0.14, 2.4, 0.06, 0.95, 1.8, '#dce4ec'), glow: true },
  // Ashby's corner booth: white-clothed table, cushioned benches, plates, glasses, and a shaded brass lamp.
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z, w: 1.4, d: 0.9 }, h: 0.76, color: linen, solid: true },
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z - 0.95, w: 1.6, d: 0.5 }, h: 0.48, color: boothLeather, solid: true },
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z - 1.2, w: 1.6, d: 0.12 }, h: 1.1, color: '#3e231c', solid: true },
  { box: { x: ASHBY_BOOTH_AT.x, z: ASHBY_BOOTH_AT.z + 0.95, w: 1.6, d: 0.5 }, h: 0.48, color: boothLeather, solid: true },
  on(ASHBY_BOOTH_AT.x - 0.25, ASHBY_BOOTH_AT.z - 0.2, 0.28, 0.28, 0.76, 0.02, '#f0ece2', 'cylinder'),
  on(ASHBY_BOOTH_AT.x - 0.25, ASHBY_BOOTH_AT.z + 0.2, 0.28, 0.28, 0.76, 0.02, '#f0ece2', 'cylinder'),
  on(ASHBY_BOOTH_AT.x + 0.22, ASHBY_BOOTH_AT.z - 0.18, 0.08, 0.08, 0.76, 0.13, '#c8d6dc', 'cylinder'),
  on(ASHBY_BOOTH_AT.x + 0.22, ASHBY_BOOTH_AT.z + 0.18, 0.08, 0.08, 0.76, 0.13, '#c8d6dc', 'cylinder'),
  { ...on(ASHBY_BOOTH_AT.x + 0.52, ASHBY_BOOTH_AT.z, 0.18, 0.18, 0.76, 0.32, '#ffd28e', 'cylinder'), glow: true },
  // Two other dining tables on the west side, clear of the center aisle.
  ...[-1.8, 1.4].flatMap((z): readonly Prop[] => [
    { box: { x: -3.4, z, w: 1.2, d: 1.0 }, h: 0.76, color: linen, solid: true },
    on(-3.4, z - 0.75, 0.42, 0.42, 0, 0.46, '#4a3222'),
    on(-3.4, z + 0.75, 0.42, 0.42, 0, 0.46, '#4a3222'),
  ]),
  // Sideboard along the west wall and ceiling fixtures.
  { box: { x: -5.45, z: -0.2, w: 0.65, d: 2.2 }, h: 0.9, color: '#4a3222', solid: true },
  { ...on(0, -1.2, 0.35, 0.35, 2.7, 0.18, '#ffd29a', 'cylinder'), glow: true },
  { ...on(0, 1.6, 0.35, 0.35, 2.7, 0.18, '#ffd29a', 'cylinder'), glow: true },
]

const hotelFigures: readonly Figure[] = [
  { id: 'ashby', at: vec(ASHBY_BOOTH_AT.x, ASHBY_BOOTH_AT.z - 0.85), facing: 0, coat: '#2f343a', skin: '#dfb896', hair: '#8c857c', height: 1.8, activity: 'sit' },
  { id: 'waiter', at: vec(-4.75, -0.2), facing: Math.PI / 2, coat: '#d8d4c8', skin: '#d4a882', hair: '#3a2c22', height: 1.76, activity: 'stand' },
]

export const hotelLunch: Space = {
  id: 'hotelLunch',
  act: 'Act 4: Breakup',
  scenes: HOTEL_LUNCH_SCENES,
  name: 'The Hotel Dining Room',
  interior: true,
  size: { w: HOTEL_W, d: HOTEL_D },
  ground: '#5e4532',
  spawn: HOTEL_SPAWN,
  spawnFacing: HOTEL_SPAWN_FACING,
  props: hotelProps,
  figures: hotelFigures,
  spots: [ASHBY_BOOTH_SPOT],
}

// --- Fairbanks courthouse steps (testimony) ---

const COURT_W = 22
const COURT_D = 18

export const COURTHOUSE_SPAWN = vec(0, 6.2)
export const COURTHOUSE_SPAWN_FACING = Math.PI
export const COURTHOUSE_LAMP = vec(-7.2, 4.8)
export const COURTHOUSE_LAMP_HEAD = 4.6
export const BARNETTE_AT = vec(0.4, -2.5)
export const COURTHOUSE_STEPS_SPOT: Interactable = { id: 'courthouseSteps', x: BARNETTE_AT.x, z: -1.6, r: 2.3, prompt: 'Meet Barnette on the steps' }

const stone = '#9c968b'
const stepStone = '#aba59a'
const facadeStone = '#8a8478'

const STEPS = 5
const courthouseSteps: readonly Prop[] = Array.from({ length: STEPS }, (_, i): Prop => ({
  box: { x: 0, z: 1.5 - i * 0.9, w: 7.2, d: 0.9 },
  h: 0.18 * (i + 1),
  color: stepStone,
  deck: true,
}))

const courthouseProps: readonly Prop[] = [
  // Courthouse facade and heavy oak double doors behind the portico.
  wall(0, -6.2, 18, 2.4, facadeStone, 7.5),
  on(0, -4.95, 2.2, 0.14, 0.9, 2.8, '#3b2a1e'),
  // Top landing deck and wide granite steps climbing north.
  { box: { x: 0, z: -3.7, w: 11.6, d: 2.6 }, h: 0.9, color: stone, deck: true },
  ...courthouseSteps,
  // Classical columns along the portico.
  ...[-4.5, -1.8, 1.8, 4.5].map((x): Prop => ({
    box: { x, z: -3.6, w: 0.55, d: 0.55 },
    h: 6.2,
    y: 0.9,
    color: stone,
    solid: true,
    occludes: true,
    shape: 'cylinder',
  })),
  // Iron handrails flanking the steps.
  { box: { x: -3.7, z: -0.3, w: 0.14, d: 4.2 }, h: 1.3, color: '#2b2d2e', solid: true },
  { box: { x: 3.7, z: -0.3, w: 0.14, d: 4.2 }, h: 1.3, color: '#2b2d2e', solid: true },
  // Slush banks along the south curb and a streetlamp on the walk.
  { box: { x: 0, z: 8.2, w: COURT_W, d: 1.2 }, h: 0.5, color: slush, solid: true },
  { box: { x: COURTHOUSE_LAMP.x, z: COURTHOUSE_LAMP.z, w: 0.18, d: 0.18 }, h: COURTHOUSE_LAMP_HEAD, color: '#3b3d3e', solid: true, shape: 'cylinder' },
  { ...on(COURTHOUSE_LAMP.x + 0.3, COURTHOUSE_LAMP.z, 0.38, 0.38, COURTHOUSE_LAMP_HEAD - 0.1, 0.18, '#ffd9a0', 'cylinder'), glow: true },
]

const courthouseFigures: readonly Figure[] = [
  { id: 'barnette', at: BARNETTE_AT, facing: 0, coat: '#3b4652', skin: '#d6a882', hair: '#5a4a3a', height: 1.82, activity: 'stand' },
]

export const courthouse: Space = {
  id: 'courthouse',
  act: 'Act 4: Breakup',
  scenes: COURTHOUSE_SCENES,
  name: 'Fairbanks Courthouse',
  interior: false,
  size: { w: COURT_W, d: COURT_D },
  ground: '#6a6258',
  spawn: COURTHOUSE_SPAWN,
  spawnFacing: COURTHOUSE_SPAWN_FACING,
  props: courthouseProps,
  figures: courthouseFigures,
  spots: [COURTHOUSE_STEPS_SPOT],
}

export const act4TownSpaces: Readonly<Record<Act4TownSpace, Space>> = { breakupTown, hotelLunch, courthouse }

export const isAct4TownSpace = (id: string): id is Act4TownSpace => id in act4TownSpaces

// Only the active scene's spot is available in each Act 4 town space.
export const act4TownSpot = (s: State, space: Act4TownSpace, id: string): boolean => {
  const stage = act4TownStage(s)
  if (space === 'breakupTown') {
    return (
      (stage === 'news' && id === NEWS_SPOT.id) ||
      (stage === 'curly' && id === CURLY_VISIT_SPOT.id) ||
      (stage === 'jake' && id === JAKE_VISIT_SPOT.id)
    )
  }
  if (space === 'hotelLunch') return (stage === 'offer' || stage === 'wire') && id === ASHBY_BOOTH_SPOT.id
  return stage === 'testify' && id === COURTHOUSE_STEPS_SPOT.id
}

// Stepping back is offered on town/lunch beats, never on the final courthouse testimony decision.
export const act4TownBack = (s: State): string | undefined => (act4TownStage(s) === 'testify' ? undefined : 'Step back.')
