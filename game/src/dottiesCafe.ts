import type { SceneId, State } from '../../text-game/src/types.ts'
import { GOSSIP_VISITS } from '../../text-game/src/scenes/gossip.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Interactable } from './world.ts'
import { angleTo, vec } from './world.ts'

// The Northern Lights Café on Second Avenue (place `nlCafe`; docs/town-map.md), Dottie Vinson's counter: the optional
// stop at the story's three gossip points (#207). The story says when Wade is here: the café visit is a scene of its
// own at each point (`a2_co_gossip`, `a2_heat_gossip`, `a3_rash_gossip`, GOSSIP_VISITS in the story's gossip.ts), and
// this space routes only those scenes (router.ts reads `scenes`), so no other scene placed at the café walks in here.
// Wade comes in at the door off Second and walks to the counter, where Dottie has his cup poured before he sits; the
// scene's own text is what she says, its tiers the story's, and its menu is what he does next. Nothing here decides
// what she says or what a choice does.
//
// Gray-box primitives only (docs/art/assets.md); nothing carries lettering. Local x east, z south; the door is in
// the north wall, on Second Avenue, as the café's lot on the town map has it.

const W = 10
const D = 7
const DOOR = 1.2

// The scenes the café plays: the story's gossip visits, at whichever act they fall in.
export const CAFE_SCENES: readonly SceneId[] = GOSSIP_VISITS

export const visiting = (s: State): boolean => CAFE_SCENES.includes(s.scene)

export const DOOR_AT = vec(-2.5, -D / 2)
// Far enough in from the door that the camera's arm stands in the room.
export const SPAWN = vec(DOOR_AT.x, -1.6)

// The counter runs along the south wall; Wade's stool is the free one in the middle, his cup already on the counter in
// front of it, and Dottie stands behind it with the pot.
export const COUNTER_Z = 2.3
export const STOOL_XS: readonly number[] = [-3.2, -2.2, -1.2, -0.2, 0.8, 1.8]
export const STOOL_Z = 1.55
export const WADE_STOOL = vec(-0.2, STOOL_Z)
export const DOTTIE_AT = vec(0.1, 2.95)
export const SPAWN_FACING = angleTo(SPAWN, DOTTIE_AT)

export const COUNTER_SPOT: Interactable = { id: 'counter', x: WADE_STOOL.x, z: WADE_STOOL.z, r: 1.6, prompt: 'Sit at the counter' }
export const CAFE_SEARCH_SPOT: Interactable = { id: 'cafeSearch', x: -0.2, z: 1.55, r: 1.6, note: 'search' }
export const CAFE_REFUSE_SPOT: Interactable = { id: 'cafeRefuse', x: -2.2, z: -0.6, r: 1.6, note: 'refuse' }
export const CAFE_LIE_LOW_SPOT: Interactable = { id: 'cafeLieLow', x: -0.2, z: 1.55, r: 1.6, note: 'lieLow' }
export const CAFE_DIG_SPOT: Interactable = { id: 'cafeKeepDigging', x: -2.2, z: -0.6, r: 1.6, note: 'keepDigging' }
export const CAFE_SAFE_SPOT: Interactable = { id: 'cafeSafe', x: -0.2, z: 1.55, r: 1.6, note: 'safe' }
export const CAFE_BURN_SPOT: Interactable = { id: 'cafeBurn', x: 1.4, z: 1.55, r: 1.6, note: 'burn' }
export const CAFE_GUNPOINT_SPOT: Interactable = { id: 'cafeGunpoint', x: -1.8, z: 1.55, r: 1.6, note: 'gunpoint' }
export const CAFE_NONE_SPOT: Interactable = { id: 'cafeNone', x: -2.2, z: -0.6, r: 1.6, note: 'none' }

// The counter is there to use only on a gossip visit: after Dottie's cutscene, the diegetic choice spots appear.
export const counterSpot = (s: State, id: string, staged?: string): boolean => {
  if (!visiting(s)) return false
  if (staged === 'a2_cafe_co') return id === CAFE_SEARCH_SPOT.id || id === CAFE_REFUSE_SPOT.id
  if (staged === 'a2_cafe_heat') return id === CAFE_LIE_LOW_SPOT.id || id === CAFE_DIG_SPOT.id
  if (staged === 'a3_cafe_rash') {
    return id === CAFE_SAFE_SPOT.id || id === CAFE_BURN_SPOT.id || id === CAFE_GUNPOINT_SPOT.id || id === CAFE_NONE_SPOT.id
  }
  return id === COUNTER_SPOT.id
}

const wall = (x: number, z: number, w: number, d: number, color: string): Prop => ({
  box: { x, z, w, d },
  h: 3,
  color,
  roughness: 0.88,
  solid: true,
  occludes: true,
})

const on = (
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  color: string,
  shape?: 'box' | 'cylinder' | 'cone',
  opts?: Partial<Pick<Prop, 'roughness' | 'metalness' | 'glow' | 'opacity' | 'light' | 'texture' | 'tile' | 'solid' | 'flat'>>,
): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  ...(shape ? { shape } : {}),
  ...opts,
})

const LINOLEUM_TEX = 'textures/flooded-linoleum-albedo.webp'
const PLANK_TEX = 'textures/plank-siding-albedo.webp'

const plaster = '#cbb996'
const wainscotWood = '#8c694a'
const oakTrim = '#68472c'
const formica = '#c2cbb9'
const chrome = '#cdd2ce'
const vinyl = '#8f302b'
const vinylDark = '#642420'
const frosted = '#dfe7eb'
const warmTungsten = '#ffcb85'
const bulbGlow = '#ffe3a8'

const wainscot = (x: number, z: number, w: number, d: number): readonly Prop[] => {
  const span = Math.max(w, d)
  return [
    on(x, z, w, d, 0, 1.15, wainscotWood, undefined, {
      texture: PLANK_TEX,
      tile: [Math.max(1, span / 2.2), 1],
      roughness: 0.84,
    }),
    on(x, z, w + (w < d ? 0.02 : 0), d + (d < w ? 0.02 : 0), 1.15, 0.06, oakTrim, undefined, { roughness: 0.72 }),
    on(x, z, w + (w < d ? 0.03 : 0), d + (d < w ? 0.03 : 0), 1.21, 0.025, chrome, undefined, {
      metalness: 0.5,
      roughness: 0.36,
    }),
  ]
}

const pendantLamp = (x: number, z: number, intensity: number, range: number): readonly Prop[] => [
  on(x, z, 0.025, 0.025, 2.47, 0.53, '#332f2b', 'cylinder', { roughness: 0.7 }),
  on(x, z, 0.38, 0.38, 2.25, 0.22, '#d8d0be', 'cone', { roughness: 0.44 }),
  on(x, z, 0.4, 0.4, 2.24, 0.025, chrome, 'cylinder', { metalness: 0.5, roughness: 0.36 }),
  on(x, z, 0.14, 0.14, 2.2, 0.08, bulbGlow, 'cylinder', {
    glow: true,
    roughness: 0.4,
    light: { color: warmTungsten, intensity, range, offsetY: -0.1 },
  }),
]

const shakersAndNapkins = (x: number, z: number, y: number): readonly Prop[] => [
  // Chrome tabletop napkin dispenser with paper napkins peeking out.
  on(x, z, 0.11, 0.15, y, 0.14, chrome, undefined, { metalness: 0.55, roughness: 0.36 }),
  on(x, z, 0.09, 0.11, y + 0.02, 0.13, '#efeae0', undefined, { roughness: 0.88 }),
  // Salt and pepper shakers with chrome caps.
  on(x + 0.12, z - 0.03, 0.045, 0.045, y, 0.08, '#e6e3da', 'cylinder', { roughness: 0.4 }),
  on(x + 0.12, z - 0.03, 0.048, 0.048, y + 0.08, 0.02, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
  on(x + 0.12, z + 0.05, 0.045, 0.045, y, 0.08, '#4a3d34', 'cylinder', { roughness: 0.42 }),
  on(x + 0.12, z + 0.05, 0.048, 0.048, y + 0.08, 0.02, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
]

// The dressing, piece by piece: the warm room out of the cold, burnt coffee on the burner, the windows fogged white.
export const pieces: Readonly<Record<string, readonly Prop[]>> = {
  // The north wall either side of the door, the other three whole.
  walls: [
    wall((-W / 2 + DOOR_AT.x - DOOR / 2) / 2, -D / 2, DOOR_AT.x - DOOR / 2 + W / 2, 0.2, plaster),
    wall((W / 2 + DOOR_AT.x + DOOR / 2) / 2, -D / 2, W / 2 - DOOR_AT.x - DOOR / 2, 0.2, plaster),
    wall(0, D / 2, W, 0.2, plaster),
    wall(-W / 2, 0, 0.2, D, plaster),
    wall(W / 2, 0, 0.2, D, plaster),
  ],
  // Warm timber wainscot wall paneling with oak chair rail and chrome trim strip.
  wainscoting: [
    ...wainscot(-4.05, -D / 2 + 0.12, 1.8, 0.04),
    ...wainscot(1.55, -D / 2 + 0.12, 6.8, 0.04),
    ...wainscot(0, D / 2 - 0.12, W - 0.24, 0.04),
    ...wainscot(-W / 2 + 0.12, 0, 0.04, D - 0.24),
    ...wainscot(W / 2 - 0.12, 0, 0.04, D - 0.24),
  ],
  // The Formica lunch counter with plank-wood base, chrome footrail, and metallic chrome edge banding.
  counter: [
    {
      box: { x: -0.7, z: COUNTER_Z, w: 6.4, d: 0.7 },
      h: 1.0,
      color: '#735138',
      texture: PLANK_TEX,
      tile: [3, 1],
      roughness: 0.84,
      solid: true,
    },
    on(-0.7, COUNTER_Z, 6.6, 0.8, 1.0, 0.05, formica, undefined, { roughness: 0.46 }),
    // Chrome edge trim along the front, west, and east lips of the Formica top.
    on(-0.7, COUNTER_Z - 0.405, 6.62, 0.025, 0.995, 0.055, chrome, undefined, { metalness: 0.5, roughness: 0.36 }),
    on(-4.005, COUNTER_Z, 0.025, 0.82, 0.995, 0.055, chrome, undefined, { metalness: 0.5, roughness: 0.36 }),
    on(2.605, COUNTER_Z, 0.025, 0.82, 0.995, 0.055, chrome, undefined, { metalness: 0.5, roughness: 0.36 }),
    // Chrome footrest bar along the lower counter apron.
    on(-0.7, COUNTER_Z - 0.42, 6.2, 0.04, 0.18, 0.04, chrome, undefined, { metalness: 0.5, roughness: 0.36 }),
  ],
  // Red-vinyl cushioned swivel stools with chrome bases, pedestals, footrings, and seat bezels.
  stools: STOOL_XS.flatMap((x) => [
    on(x, STOOL_Z, 0.34, 0.34, 0, 0.03, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
    on(x, STOOL_Z, 0.07, 0.07, 0.03, 0.59, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
    on(x, STOOL_Z, 0.32, 0.32, 0.22, 0.03, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
    on(x, STOOL_Z, 0.42, 0.42, 0.62, 0.03, chrome, 'cylinder', { metalness: 0.5, roughness: 0.36 }),
    on(x, STOOL_Z, 0.4, 0.4, 0.65, 0.09, vinyl, 'cylinder', { roughness: 0.52 }),
  ]),
  // Wade's cup poured before he asks, stacked stoneware mugs, and counter condiment sets (clear of camera sightlines).
  cup: [
    on(WADE_STOOL.x, COUNTER_Z - 0.2, 0.14, 0.14, 1.05, 0.015, '#e8e2d4', 'cylinder', { roughness: 0.44 }),
    on(WADE_STOOL.x, COUNTER_Z - 0.2, 0.09, 0.09, 1.065, 0.09, '#efe9dc', 'cylinder', { roughness: 0.44 }),
    on(WADE_STOOL.x, COUNTER_Z - 0.2, 0.07, 0.07, 1.145, 0.012, '#3a2719', 'cylinder', { roughness: 0.42 }),
    // Stacked stoneware diner mugs west of Wade's seat.
    on(-2.15, COUNTER_Z + 0.12, 0.09, 0.09, 1.05, 0.09, '#ece6d8', 'cylinder', { roughness: 0.46 }),
    on(-2.15, COUNTER_Z + 0.12, 0.09, 0.09, 1.14, 0.09, '#e5dfd0', 'cylinder', { roughness: 0.46 }),
    on(-2.03, COUNTER_Z + 0.12, 0.09, 0.09, 1.05, 0.09, '#ece6d8', 'cylinder', { roughness: 0.46 }),
    on(-2.03, COUNTER_Z + 0.12, 0.09, 0.09, 1.14, 0.09, '#e5dfd0', 'cylinder', { roughness: 0.46 }),
    on(-2.09, COUNTER_Z + 0.12, 0.09, 0.09, 1.23, 0.09, '#efe9dc', 'cylinder', { roughness: 0.46 }),
    ...shakersAndNapkins(-1.45, COUNTER_Z - 0.18, 1.05),
    ...shakersAndNapkins(0.95, COUNTER_Z - 0.18, 1.05),
  ],
  // Stainless steel coffee pots on the dual warmer behind the counter, plus the large chrome coffee urn.
  burner: [
    on(1.7, 3.15, 0.92, 0.4, 0.95, 0.11, '#343230', undefined, { metalness: 0.45, roughness: 0.44 }),
    // Left stainless coffee pot.
    on(1.52, 3.15, 0.18, 0.18, 1.06, 0.22, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
    on(1.52, 3.15, 0.16, 0.16, 1.28, 0.03, '#332f2c', 'cylinder', { roughness: 0.58 }),
    // Right stainless coffee pot.
    on(1.88, 3.15, 0.18, 0.18, 1.06, 0.22, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
    on(1.88, 3.15, 0.16, 0.16, 1.28, 0.03, '#332f2c', 'cylinder', { roughness: 0.58 }),
    // Tall chrome coffee urn at the west end of the back counter.
    on(-2.6, 3.15, 0.44, 0.44, 0.95, 0.62, chrome, 'cylinder', { metalness: 0.55, roughness: 0.36 }),
    on(-2.6, 3.15, 0.36, 0.36, 1.57, 0.08, chrome, 'cone', { metalness: 0.55, roughness: 0.36 }),
    on(-2.6, 2.91, 0.05, 0.08, 1.15, 0.06, '#332f2c', undefined, { roughness: 0.5 }),
  ],
  // The back counter along the south wall with wood paneling and Formica worktop.
  backCounter: [
    on(-0.7, 3.2, 6.4, 0.42, 0, 0.95, '#664830', undefined, {
      texture: PLANK_TEX,
      tile: [3, 1],
      roughness: 0.84,
    }),
    on(-0.7, 3.2, 6.46, 0.46, 0.95, 0.04, formica, undefined, { roughness: 0.48 }),
  ],
  // Glass pie dome on a pedestal cake stand at the west end of the counter.
  pieCase: [
    on(-3.4, COUNTER_Z, 0.16, 0.16, 1.05, 0.09, chrome, 'cylinder', { metalness: 0.5, roughness: 0.36 }),
    on(-3.4, COUNTER_Z, 0.42, 0.42, 1.14, 0.03, '#ece6d8', 'cylinder', { roughness: 0.42 }),
    on(-3.4, COUNTER_Z, 0.3, 0.3, 1.17, 0.07, '#a06438', 'cylinder', { roughness: 0.78 }),
    on(-3.4, COUNTER_Z, 0.38, 0.38, 1.17, 0.24, '#dce8ec', 'cylinder', { opacity: 0.34, roughness: 0.35 }),
    on(-3.4, COUNTER_Z, 0.06, 0.06, 1.41, 0.04, '#e6eff2', 'cylinder', { roughness: 0.35 }),
  ],
  // Period mechanical cash register at the east end of the counter.
  register: [
    on(2.1, COUNTER_Z, 0.45, 0.4, 1.05, 0.28, '#5e5a52', undefined, { metalness: 0.45, roughness: 0.4 }),
    on(2.1, COUNTER_Z - 0.16, 0.36, 0.1, 1.1, 0.12, '#c8b482', undefined, { metalness: 0.4, roughness: 0.42 }),
    on(2.1, COUNTER_Z + 0.08, 0.34, 0.12, 1.33, 0.1, chrome, undefined, { metalness: 0.5, roughness: 0.36 }),
  ],
  // Chalkboard wall menu behind the counter: dark slate, oak frame, abstract chalk lines (no brands or lettering).
  menuBoard: [
    on(-1.25, D / 2 - 0.13, 1.56, 0.04, 1.62, 0.86, oakTrim, undefined, { roughness: 0.74 }),
    on(-1.25, D / 2 - 0.15, 1.44, 0.025, 1.68, 0.74, '#2d3430', undefined, { roughness: 0.9 }),
    on(-1.25, D / 2 - 0.17, 1.48, 0.05, 1.62, 0.03, oakTrim, undefined, { roughness: 0.74 }),
    // Abstract chalk horizontal lines for daily specials and prices.
    on(-1.45, D / 2 - 0.165, 0.62, 0.01, 2.28, 0.022, '#e2dfd5', undefined, { roughness: 0.92 }),
    on(-1.5, D / 2 - 0.165, 0.52, 0.01, 2.12, 0.018, '#d4d1c6', undefined, { roughness: 0.92 }),
    on(-0.82, D / 2 - 0.165, 0.22, 0.01, 2.12, 0.018, '#d4d1c6', undefined, { roughness: 0.92 }),
    on(-1.46, D / 2 - 0.165, 0.58, 0.01, 1.98, 0.018, '#d4d1c6', undefined, { roughness: 0.92 }),
    on(-0.82, D / 2 - 0.165, 0.22, 0.01, 1.98, 0.018, '#d4d1c6', undefined, { roughness: 0.92 }),
    on(-1.52, D / 2 - 0.165, 0.48, 0.01, 1.84, 0.018, '#d4d1c6', undefined, { roughness: 0.92 }),
    on(-0.82, D / 2 - 0.165, 0.22, 0.01, 1.84, 0.018, '#d4d1c6', undefined, { roughness: 0.92 }),
  ],
  // Two booths down the east wall: Formica tables with chrome trim, red-vinyl benches, shakers, and napkin dispensers.
  booths: [-1.6, 1.1].flatMap((z) => [
    { box: { x: 4.25, z, w: 0.9, d: 0.7 }, h: 0.75, color: formica, roughness: 0.46, solid: true },
    on(4.25, z, 0.94, 0.74, 0.71, 0.045, chrome, undefined, { metalness: 0.5, roughness: 0.36 }),
    on(4.25, z - 0.75, 1.2, 0.45, 0, 0.45, vinyl, undefined, { roughness: 0.54 }),
    on(4.25, z + 0.75, 1.2, 0.45, 0, 0.45, vinyl, undefined, { roughness: 0.54 }),
    on(4.25, z - 1.0, 1.2, 0.1, 0, 1.1, vinylDark, undefined, { roughness: 0.62 }),
    { box: { x: 4.25, z: z + 1.0, w: 1.2, d: 0.1 }, h: 1.1, color: vinylDark, roughness: 0.62, solid: true },
    on(4.25, z + 1.0, 1.22, 0.12, 1.1, 0.04, oakTrim, undefined, { roughness: 0.72 }),
    ...shakersAndNapkins(4.42, z, 0.755),
  ]),
  // The windows on Second, frosted white with the warm air against thirty below, in painted wood frames.
  windows: [-4.0, 0.5, 3.5].flatMap((x, i) => {
    const w = i === 1 ? 2.2 : 1.6
    return [
      on(x, -D / 2 + 0.12, w + 0.14, 0.06, 0.94, 1.32, oakTrim, undefined, { roughness: 0.78 }),
      on(x, -D / 2 + 0.14, w, 0.04, 1.0, 1.2, frosted, undefined, { roughness: 0.52, glow: true }),
      on(x, -D / 2 + 0.16, w, 0.02, 1.0, 0.35, '#edf3f6', undefined, { roughness: 0.62, opacity: 0.75 }),
      on(x, -D / 2 + 0.165, 0.05, 0.03, 1.0, 1.2, oakTrim, undefined, { roughness: 0.78 }),
    ]
  }),
  coatTree: [
    on(-4.3, -2.6, 0.38, 0.38, 0, 0.06, '#463220', 'cylinder', { roughness: 0.76 }),
    on(-4.3, -2.6, 0.08, 0.08, 0, 1.8, '#463220', 'cylinder', { roughness: 0.74 }),
    on(-4.3, -2.6, 0.5, 0.35, 1.2, 0.6, '#4a4f3a', undefined, { roughness: 0.88 }),
  ],
  // The oil heater in the west corner, and the warm hanging pendant lamps over the counter and booths.
  heater: [
    { box: { x: -4.4, z: 1.6, w: 0.6, d: 0.6 }, h: 1.0, color: '#3a3532', metalness: 0.4, roughness: 0.56, solid: true },
    on(-4.4, 1.6, 0.14, 0.14, 1.0, 1.9, '#322e2b', 'cylinder', { metalness: 0.4, roughness: 0.58 }),
  ],
  lamps: [
    ...pendantLamp(-3.0, COUNTER_Z - 0.25, 0.95, 4.8),
    ...pendantLamp(-0.7, COUNTER_Z - 0.25, 0.95, 4.8),
    ...pendantLamp(1.6, COUNTER_Z - 0.25, 0.95, 4.8),
    ...pendantLamp(4.25, -1.6, 0.7, 3.8),
    ...pendantLamp(4.25, 1.1, 0.7, 3.8),
  ],
  // Worn diner linoleum floor tiled across the room.
  floor: [
    {
      box: { x: 0, z: 0, w: W - 0.2, d: D - 0.2 },
      h: 0.01,
      color: '#d4cbb8',
      texture: LINOLEUM_TEX,
      tile: [5, 4],
      roughness: 0.72,
      flat: true,
    },
  ],
}

export const props: readonly Prop[] = Object.values(pieces).flat()

// Dottie behind the counter with the pot; a trucker at the end stool and two in a booth, the town over coffee. The
// regulars are gray boxes in a look, as the town's other people are.
export const figures: readonly Figure[] = [
  { id: 'dottie', at: DOTTIE_AT, facing: Math.PI, coat: '#7a8fa0', skin: '#e3bfa0', hair: '#a8a29a', height: 1.6 },
  { id: 'trucker', at: vec(1.8, STOOL_Z), facing: Math.PI, coat: '#5a3a2a', skin: '#d9a982', hair: '#4a3a2a', height: 1.8, activity: 'sitDrink' },
  { id: 'regular1', at: vec(4.25, -2.35), facing: 0, coat: '#3e4a5a', skin: '#caa07a', hair: '#2a2420', height: 1.75, activity: 'sit' },
  { id: 'regular2', at: vec(4.25, -0.98), facing: Math.PI, coat: '#6b5a3a', skin: '#e0b896', hair: '#8a6a4a', height: 1.7, activity: 'sit' },
]

export const cafe: Space = {
  id: 'cafe',
  act: 'Act 2: Freeze-up',
  place: 'nlCafe',
  scenes: CAFE_SCENES,
  name: 'The Northern Lights Café',
  interior: true,
  size: { w: W, d: D },
  ground: '#6a5a44',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props,
  figures,
  spots: [COUNTER_SPOT, CAFE_SEARCH_SPOT, CAFE_REFUSE_SPOT, CAFE_LIE_LOW_SPOT, CAFE_DIG_SPOT, CAFE_SAFE_SPOT, CAFE_BURN_SPOT, CAFE_GUNPOINT_SPOT, CAFE_NONE_SPOT],
}
