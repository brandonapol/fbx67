import type { Box, Interactable, Vec } from './world.ts'
import { vec } from './world.ts'
import type { Activity, CastId } from './cast.ts'
import type { Act, Clock, Place, SceneId, State } from '../../text-game/src/types.ts'
import type { Season } from '../../text-game/src/story.ts'
import { season } from '../../text-game/src/story.ts'
import { N } from '../../text-game/src/names.ts'
import { CENTER, SIZE, doorSpots, downtownStreetFurniture, gaps, pieces, spawnAt, yawOf } from './downtown.ts'
import { standing, townLayer } from './freezeup.ts'
import { streetSigns } from './streetSigns.ts'
import { jail } from './jail.ts'
import { helpTent, tentProps } from './hospital.ts'
import { hospital, hospitalLot } from './winterHospital.ts'
import { FLOOD_AT, FLOOD_FACING, highWater, indoors } from './highwater.ts'
import { BOARD_AT, SKIFF } from './skiff.ts'
import { office } from './landoffice.ts'
import { records } from './recordsSearch.ts'
import type { RecordsMark } from './recordsSearch.ts'
import { letGo } from './actTransitions.ts'
import { line } from './searchEli.ts'
import { roomThings } from './room.ts'
import { JUKEBOX_SPOT } from './jukebox.ts'
import { eielson } from './eielson.ts'
import { kitchen } from './kitchen.ts'
import { hotelBar } from './hotelBar.ts'
import { hangar, steak as steakSpace, strip } from './bushStrip.ts'
import { cafe } from './dottiesCafe.ts'
import { highway } from './roadsideStop.ts'
import { street } from './officerStop.ts'
import { hall } from './chiefsMeeting.ts'
import { cabin } from './cabinRide.ts'
import { dockFigures, dockProps, postBoxSpot } from './floatDock.ts'
import { camp } from './camp.ts'
import { interior as silverPanInterior } from './silverPan.ts'
import { FACING_HANK, HANK_SPOT, STAND_UP_SPOT, STAY_SEATED_SPOT, WADE_STOOL, figures as panFigures } from './barfight.ts'
import { searchSpace } from './skiing.ts'
import type { Plume } from './searchSmoke.ts'
import { wreckSpace } from './engineOut.ts'
import { owensCamp as owensCampSpace } from './owensCamp.ts'
import { curlysHangar } from './curlysHangar.ts'
import { iceJam } from './iceJam.ts'
import type { ConfessionSpace } from './confession.ts'
import { confessionSpaces } from './confession.ts'
import { breakupTown, courthouse, hotelLunch } from './act4Town.ts'
import { cushman, igloo, rashBarracks } from './rashNight.ts'
import { huntingCabin as huntingCabinSpace } from './huntingCabin.ts'

export type SpaceId = 'bar' | 'pan' | 'boarding' | 'room' | 'camp' | 'flood' | 'line' | 'downtown' | 'jail' | 'helpTent' | 'office' | 'eielson' | 'cabin' | 'kitchen' | 'hotelBar' | 'strip' | 'steak' | 'hangar' | 'cafe' | 'highway' | 'street' | 'records' | 'search' | 'wreck' | 'owensCamp' | 'curlysHangar' | 'iceJam' | 'hall' | 'letGo' | ConfessionSpace | 'hospital' | 'hospitalLot' | 'breakupTown' | 'hotelLunch' | 'courthouse' | 'igloo' | 'rashBarracks' | 'cushman' | 'huntingCabin' | 'story'

export type PropLight = Readonly<{
  color: string
  intensity: number
  range: number
  offsetY?: number
}>

export type Prop = Readonly<{
  box: Box
  h: number
  y?: number
  color: string
  solid?: boolean
  occludes?: boolean
  glow?: boolean
  flat?: boolean
  // Its material's roughness, for a surface that is wet or polished; the dry default (0.85) when unset.
  rough?: number
  shape?: 'box' | 'cylinder' | 'cone'
  // Optional glTF prop id under game/public/props/<id>.glb (rendered in place of the flat placeholder primitive).
  mesh?: Readonly<{
    id: string
    yawDeg?: number
    scale?: readonly [number, number, number]
    offset?: readonly [number, number, number]
  }>
  // Optional diffuse texture path relative to game/public/ (e.g. 'textures/silver-pan-dredge.webp'), with optional UV tiling/offset.
  texture?: string
  tile?: readonly [number, number]
  uvOffset?: readonly [number, number]
  // PBR surface parameters (docs/art/README.md#materials): roughness >= 0.35 floor for matte/satin surfaces;
  // metalness > 0 only on bare metal.
  roughness?: number
  metalness?: number
  // Optional local Euler rotation in degrees [rx, ry, rz] for non-solid visual silhouette parts.
  rot?: readonly [number, number, number]
  // Translucent/additive volume (e.g. low-opacity dust/cigarette smoke shafts descending from pendant lamps).
  opacity?: number
  additive?: boolean
  // Practical point light attached to a fixture (e.g. warm 2700 K pendant lamp, desk lamp, kerosene lantern, or jukebox glow).
  light?: PropLight
  // Drawn only while the letter is in the typewriter, or only once it is folded and left by the door; or only once
  // Lucy has dropped Wade's cigarette in the water; or only while Owen holds the letter in the post box's slot; or
  // only while the plane at the camp is parked, not landing (flight.ts); or only once Wade is pulling everything out of
  // the photo lab's drawers (photoLab.ts); or, at the wreck, only once the plane is down, while the night's fire burns,
  // or once Lucy has stamped the X (engineOut.ts); or as her search of the land office has it (recordsSearch.ts); or only
  // while Wade builds the charge on his bunk (rashNight.ts); on the search, the smoke off the wreck's fire once Wade can
  // smell it, and the black column off Lucy's rags (searchSmoke.ts).
  while?: Mark
  // A floor the player stands on, at its top, while over it (the flood's porch and walkway).
  deck?: true
  // Radians it climbs toward +z, about its middle: a stair's rail. The box is its plan, so the prop is as long as its run
  // and rise make it.
  pitch?: number
  // Stops the player or blocks sight, but the space's own view draws it (the survey camp, campView.ts).
  unseen?: true
}>

export type Letter = 'unfolded' | 'folded'

export type Mark = Letter | 'doused' | 'posting' | 'parked' | 'mess' | 'pried' | 'roll' | 'wrecked' | 'burning' | 'stamped' | 'fuseLit' | 'racked' | RecordsMark | 'charge' | 'shroud' | Plume['mark']

// A figure either wears a cast model (cast.ts), which it names even when its id is one, or is a gray box in a look.
type Wears = Readonly<{ cast: CastId; coat?: never; skin?: never; hair?: never; hood?: never }>
type GrayBox = Readonly<{ cast?: never; coat: string; skin: string; hair: string; hood?: boolean }>

export type Figure = (Wears | GrayBox) & Readonly<{
  id: string
  at: Vec
  facing: number
  height: number
  activity?: Activity
  // The story place while which this figure stands in for its townsperson, so the town does not place them again;
  // the space's own place when it has one.
  during?: Place
  // Whether the figure is in the space at this state of the story, reached by these choices; always, when unset.
  when?: (s: State, path?: readonly number[]) => boolean
}>

export type Space = Readonly<{
  id: SpaceId
  act?: Act
  place?: Place
  // The story places a space spans that route to it besides its own (the base's buildings), as router.ts reads.
  places?: readonly Place[]
  // The only scenes that route to this space, whatever their act, as router.ts reads; when set, its place alone routes
  // nothing (the café plays the gossip visits, not every scene placed at the café).
  scenes?: readonly SceneId[]
  // Scenes of another act that play here too, besides the ones its places route (Wade's room on the base in Act 3).
  also?: readonly SceneId[]
  name: string
  back?: string
  size: Readonly<{ w: number; d: number }>
  center?: Vec
  interior: boolean
  ground: string
  spawn: Vec
  // Which way the player faces, and the camera with them, on arriving at the spawn: into the room or down the way on.
  // North when unset. An arrival somewhere else (a door between spaces, a seat) brings its own.
  spawnFacing?: number
  props: readonly Prop[]
  figures: readonly Figure[]
  spots: readonly Interactable[]
}>

const wall = (x: number, z: number, w: number, d: number, color: string, h = 3): Prop => ({
  box: { x, z, w, d },
  h,
  color,
  solid: true,
  occludes: true,
})

const walls = (w: number, d: number, color: string): readonly Prop[] => [
  wall(0, -d / 2, w, 0.3, color),
  wall(0, d / 2, w, 0.3, color),
  wall(-w / 2, 0, 0.3, d, color),
  wall(w / 2, 0, 0.3, d, color),
]

const edges = (w: number, d: number): readonly Prop[] => [
  { box: { x: 0, z: -d / 2 - 0.5, w: w + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: 0, z: d / 2 + 0.5, w: w + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: -w / 2 - 0.5, z: 0, w: 1, d: d + 2 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: w / 2 + 0.5, z: 0, w: 1, d: d + 2 }, h: 0.01, color: '#000000', solid: true },
]

export const ROUND_TIME = 1.2

const owen = { skin: '#d9a982', hair: '#6b4a2e' }

const barSharedProps: readonly Prop[] = [
  ...walls(12, 10, '#7a5a3f'),
  ...silverPanInterior,
  { box: { x: 2.8, z: 1.2, w: 1.6, d: 1.6 }, h: 0.8, color: '#6e4a30', solid: true, shape: 'cylinder' },
  { box: { x: 3.6, z: 2.3, w: 1.0, d: 0.35 }, h: 0.3, color: '#2b1d14' },
  { box: { x: 4.05, z: 0.85, w: 0.42, d: 0.42 }, h: 0.46, color: '#4a3020' },
  { box: { x: 2.55, z: 2.45, w: 0.42, d: 0.42 }, h: 0.46, color: '#4a3020' },
  { box: { x: 0, z: 4.45, w: 1.4, d: 0.7 }, h: 0.03, color: '#a8794a' },
]

export const bar: Space = {
  id: 'bar',
  act: 'Prologue',
  place: 'silverPan',
  name: 'The Silver Pan',
  interior: true,
  size: { w: 12, d: 10 },
  ground: '#5a3d2b',
  spawn: vec(0, 3.0),
  props: [
    ...barSharedProps,
    // Wade's olive Eielson munitions field manual on the table: the diegetic target for asking about munitions.
    { box: { x: 2.35, z: 1.05, w: 0.24, d: 0.18 }, h: 0.04, y: 0.8, color: '#4f5d42' },
  ],
  figures: [
    { id: 'hank', cast: 'hank', at: vec(-1.5, -4.0), facing: 0, height: 1.8, activity: 'stand' },
    { id: 'curly', cast: 'curly', at: vec(3.9, 0.9), facing: -1.9, height: 1.75, activity: 'sitDrink' },
    { id: 'wade', cast: 'wade', at: vec(2.6, 2.3), facing: 2.9, height: 1.82, activity: 'sit' },
  ],
  spots: [
    { id: 'wade', x: 2.6, z: 2.3, r: 1.9, note: 'texas' },
    { id: 'munitions', x: 2.35, z: 1.05, r: 1.5, note: 'munitions' },
    { id: 'hank', x: -1.5, z: -2.6, r: 1.5, note: 'round', hold: ROUND_TIME },
    { id: 'door', x: 0, z: 4.4, r: 1.0, note: 'goodnight' },
    JUKEBOX_SPOT,
  ],
}

// The Silver Pan in Act 1, the Saturday after the water went down (barfight.ts, #176): the prologue's bar in its
// dressing (silverPan.ts), with the people who are in it for the fight. Wade comes in on his stool; turning to Hank opens
// his speech, and the fight is the space's play.
export const pan: Space = {
  ...bar,
  id: 'pan',
  act: 'Act 1: Flood',
  back: undefined,
  ground: '#4a3a28',
  spawn: WADE_STOOL,
  spawnFacing: FACING_HANK,
  props: barSharedProps,
  figures: panFigures,
  spots: [HANK_SPOT, STAND_UP_SPOT, STAY_SEATED_SPOT],
}

// A wall along x at z, from x0 to x1, with the door gaps cut out (thickness 0.2).
const wallX = (z: number, x0: number, x1: number, color: string, doors: readonly (readonly [number, number])[] = []): readonly Prop[] =>
  gaps(x0, x1, doors).map(([a, b]) => wall((a + b) / 2, z, b - a, 0.2, color))

// A wall along z at x, from z0 to z1, with the door gaps cut out.
const wallZ = (x: number, z0: number, z1: number, color: string, doors: readonly (readonly [number, number])[] = []): readonly Prop[] =>
  gaps(z0, z1, doors).map(([a, b]) => wall(x, (a + b) / 2, 0.2, b - a, color))

// A closed door: a dark slab on a wall, at x or z.
const shutX = (x: number, z: number, color = '#3a2a1e'): Prop => ({ box: { x, z, w: 0.9, d: 0.24 }, h: 2.1, color })
const shutZ = (x: number, z: number, color = '#3a2a1e'): Prop => ({ box: { x, z, w: 0.24, d: 0.9 }, h: 2.1, color })

// In August the house is under the flood: the landlady and the boarder are upstairs out of the water, and Owen comes
// down from his room and out the front door (highwater.ts).
export const flooded = (s: State): boolean => season(s) === 'flood'
const dry = (s: State): boolean => !flooded(s)

// Where Owen comes off the stair in the hall, facing the front door.
export const STAIR_FOOT = vec(0.4, -0.6)

const plaster = '#9a8a70'
const papered = '#8f7b66'

// The stair rises south from its foot at the back of the hall (local z -1) to the landing over the front door.
const STEPS = 8
const stair: readonly Prop[] = Array.from({ length: STEPS }, (_, i): Prop => {
  const d = 7 / STEPS
  return { box: { x: 2.2, z: -0.5 + d * (i + 0.5), w: 1.8, d }, h: 0.35 * (i + 1), color: '#5e4430', solid: true, occludes: i > 3 }
})

// The ground floor of Owen's boarding house on Third (x 126..142, z 82..96 on the town map), as a gray box: the front
// door on Third, the hall with the pay phone, the landlady's parlor with the radio on, the shared bathroom at the
// back, and the stair up to Owen's room. Local x east, z south; the front door is at local (0, 7).
export const boarding: Space = {
  id: 'boarding',
  act: 'Prologue',
  name: 'The boarding house',
  interior: true,
  size: { w: 16, d: 14 },
  ground: '#6b5641',
  spawn: vec(0, 5),
  props: [
    ...wallX(-7, -8, 8, plaster),
    ...wallX(7, -8, 8, plaster),
    ...wallZ(-8, -7, 7, plaster),
    ...wallZ(8, -7, 7, plaster),
    { box: { x: 0, z: 6.85, w: 1.0, d: 0.12 }, h: 2.1, color: '#2c2622' },
    // The parlor, west of the hall, open to it between z 2.5 and 4.5.
    ...wallZ(-1.2, -1, 7, papered, [[2.5, 4.5]]),
    ...wallX(-1, -8, -1.2, papered),
    // The kitchen behind it, shut.
    shutX(-4.6, -0.86),
    // The stair's east wall and the brakeman's room beyond it, shut.
    ...wallZ(3.2, -2, 7, papered),
    shutZ(3.34, 2.4),
    // The shared bathroom at the back, east of the hall, its door off the hall at z -4.5.
    ...wallX(-2, 1.2, 8, plaster),
    ...wallZ(1.2, -7, -2, plaster, [[-5, -4]]),
    { box: { x: 6.6, z: -5.9, w: 1.7, d: 0.8 }, h: 0.55, color: '#d8d4c8', solid: true },
    { box: { x: 4.0, z: -6.65, w: 0.55, d: 0.45 }, h: 0.85, color: '#d8d4c8', solid: true },
    { box: { x: 4.0, z: -6.9, w: 0.5, d: 0.04 }, h: 0.6, y: 1.2, color: '#b9c4c8' },
    { box: { x: 7.5, z: -3.0, w: 0.5, d: 0.65 }, h: 0.45, color: '#d8d4c8', solid: true },
    { box: { x: 5.2, z: -4.5, w: 0.15, d: 0.15 }, h: 0.1, y: 2.5, color: '#ffb877', glow: true },
    ...stair,
    // The hall: a runner, the mail table by the door, coat hooks, the pay phone on the parlor wall, the bulb.
    { box: { x: 0, z: 2.5, w: 1.0, d: 8.5 }, h: 0.01, color: '#6e2f2a', flat: true },
    { box: { x: -0.85, z: 5.4, w: 0.5, d: 0.9 }, h: 0.8, color: '#4a3020', solid: true },
    { box: { x: 0.95, z: 6.5, w: 0.2, d: 0.6 }, h: 0.8, y: 1.0, color: '#3e3226' },
    { box: { x: -1.04, z: 6.1, w: 0.12, d: 0.24 }, h: 0.42, y: 1.25, color: '#1e1e1e' },
    { box: { x: -1.0, z: 6.1, w: 0.16, d: 0.34 }, h: 0.04, y: 1.05, color: '#3e3226' },
    { box: { x: 0, z: 1.5, w: 0.15, d: 0.15 }, h: 0.1, y: 2.6, color: '#ffb877', glow: true },
    // The parlor: the radio on its table with the dial lit, her armchair, the sofa, a lamp, a rug.
    { box: { x: -7.4, z: 3.4, w: 0.7, d: 0.5 }, h: 0.7, color: '#4a3020', solid: true },
    { box: { x: -7.4, z: 3.4, w: 0.55, d: 0.32 }, h: 0.32, y: 0.7, color: '#7a4e2c' },
    { box: { x: -7.12, z: 3.4, w: 0.04, d: 0.2 }, h: 0.08, y: 0.85, color: '#ffc27a', glow: true },
    { box: { x: -5.2, z: 3.4, w: 0.8, d: 0.8 }, h: 0.9, color: '#6a4a5a', solid: true },
    { box: { x: -4.6, z: 6.4, w: 2.4, d: 0.8 }, h: 0.8, color: '#5a5048', solid: true },
    { box: { x: -7.4, z: 6.4, w: 0.4, d: 0.4 }, h: 1.4, color: '#3e3226' },
    { box: { x: -7.4, z: 6.4, w: 0.5, d: 0.5 }, h: 0.35, y: 1.4, color: '#ffc27a', glow: true },
    { box: { x: -4.4, z: 3.6, w: 3.2, d: 2.4 }, h: 0.01, color: '#7a5a3a', flat: true },
    { box: { x: -7.9, z: 1.6, w: 0.08, d: 1.2 }, h: 1.0, y: 1.0, color: '#ffd9a0', glow: true },
  ],
  figures: [
    { id: 'landlady', at: vec(-4.5, 3.4), facing: Math.PI / 2, coat: '#7b5e78', skin: '#e2b994', hair: '#b8b2a8', height: 1.6, during: 'owensRoom', when: dry },
    { id: 'boarder', at: vec(-3.0, 1.1), facing: -Math.PI / 2, coat: '#3e4a5a', skin: '#d8a880', hair: '#3a2c20', height: 1.78, during: 'owensRoom', when: dry },
  ],
  spots: [
    { id: 'landlady', x: -4.5, z: 3.4, r: 2.4, prompt: 'Say good evening' },
    { id: 'stair', x: 0.4, z: -0.6, r: 1.1, prompt: 'Go up to your room' },
    { id: 'front', x: 0, z: 6.3, r: 1.0, prompt: 'Wade out the front door' },
  ],
}

// Owen's room, upstairs at the back of the house (x 131..137, z 82..88): the bed, the desk under the north window
// with the survey maps pinned either side of it, the typewriter, the reel-to-reel on the trunk, the theodolite case
// and the sample bags. The midnight sun comes through a thin curtain. The stair comes up at the door, local (0, 3).
export const DESK_AT = vec(0.6, -1.4)
export const BED_AT = vec(-1.1, 0.4)
export const TYPEWRITER_AT = vec(0.4, -2.45)
export const REEL_AT = vec(2.3, -2.3)

export const room: Space = {
  id: 'room',
  act: 'Prologue',
  place: 'owensRoom',
  name: "Owen's room",
  interior: true,
  size: { w: 6, d: 6 },
  ground: '#6b5641',
  spawn: vec(0, 1),
  props: [
    ...walls(6, 6, '#8c7a62'),
    { box: { x: 0, z: 2.9, w: 0.9, d: 0.12 }, h: 2.1, color: '#3a2a1e' },
    // The bed and its pillow.
    { box: { x: -2.1, z: 0.4, w: 1.0, d: 2.0 }, h: 0.55, color: '#5d6f7f', solid: true },
    { box: { x: -2.1, z: -0.4, w: 0.7, d: 0.35 }, h: 0.12, y: 0.55, color: '#e6e0d0' },
    // The desk under the window, the chair, the typewriter and the sheet in it.
    { box: { x: 0.6, z: -2.45, w: 1.4, d: 0.7 }, h: 0.76, color: '#5b3e28', solid: true },
    { box: { x: 0.6, z: -1.75, w: 0.45, d: 0.45 }, h: 0.46, color: '#4a3020' },
    { box: { x: TYPEWRITER_AT.x, z: TYPEWRITER_AT.z, w: 0.45, d: 0.35 }, h: 0.16, y: 0.76, color: '#30302e' },
    { box: { x: TYPEWRITER_AT.x, z: TYPEWRITER_AT.z - 0.12, w: 0.3, d: 0.02 }, h: 0.22, y: 0.9, color: '#efe6cf', while: 'unfolded' },
    { box: { x: 1.0, z: -2.4, w: 0.3, d: 0.4 }, h: 0.06, y: 0.76, color: '#d9cfa8' },
    // The window behind a thin curtain, and the survey maps pinned either side: the route north, the Chatanika parcel.
    { box: { x: 0.6, z: -2.85, w: 1.0, d: 0.1 }, h: 1.1, y: 1.0, color: '#ffd9a0', glow: true },
    { box: { x: 0.0, z: -2.8, w: 0.15, d: 0.06 }, h: 1.3, y: 0.9, color: '#d8cdb0' },
    { box: { x: 1.2, z: -2.8, w: 0.15, d: 0.06 }, h: 1.3, y: 0.9, color: '#d8cdb0' },
    { box: { x: -0.65, z: -2.83, w: 0.8, d: 0.03 }, h: 0.6, y: 1.25, color: '#d9cfa8' },
    { box: { x: -0.65, z: -2.81, w: 0.04, d: 0.02 }, h: 0.5, y: 1.3, color: '#9a3b2b' },
    { box: { x: 1.85, z: -2.83, w: 0.7, d: 0.03 }, h: 0.55, y: 1.3, color: '#d9cfa8' },
    { box: { x: 1.95, z: -2.81, w: 0.12, d: 0.02 }, h: 0.1, y: 1.5, color: '#9a3b2b' },
    // The reel-to-reel on the trunk.
    { box: { x: REEL_AT.x, z: REEL_AT.z, w: 0.9, d: 0.6 }, h: 0.45, color: '#4a3b2a', solid: true },
    { box: { x: REEL_AT.x, z: REEL_AT.z, w: 0.5, d: 0.38 }, h: 0.14, y: 0.45, color: '#3a3a38' },
    { box: { x: REEL_AT.x - 0.12, z: REEL_AT.z, w: 0.2, d: 0.2 }, h: 0.03, y: 0.59, color: '#8a8a86', shape: 'cylinder' },
    { box: { x: REEL_AT.x + 0.12, z: REEL_AT.z, w: 0.2, d: 0.2 }, h: 0.03, y: 0.59, color: '#8a8a86', shape: 'cylinder' },
    // The theodolite case and the sample bags of gravel.
    { box: { x: 2.6, z: 0.3, w: 0.35, d: 0.3 }, h: 0.65, color: '#6b5a3a', solid: true },
    ...[
      [2.45, 1.45],
      [2.7, 1.85],
      [2.2, 1.95],
    ].map(([x, z]): Prop => ({ box: { x, z, w: 0.25, d: 0.2 }, h: 0.28, color: '#b9a77f' })),
    // The chair by the door, and the letter on it once it is folded.
    { box: { x: -1.2, z: 2.5, w: 0.45, d: 0.45 }, h: 0.46, color: '#5a3f2a', solid: true },
    { box: { x: -1.2, z: 2.5, w: 0.24, d: 0.11 }, h: 0.03, y: 0.46, color: '#efe6cf', while: 'folded' },
    { box: { x: 0, z: 0, w: 0.15, d: 0.15 }, h: 0.1, y: 2.6, color: '#ffb877', glow: true },
  ],
  figures: [],
  spots: [
    { id: 'desk', x: DESK_AT.x, z: DESK_AT.z, r: 1.2, prompt: `Write to ${N.lucy}` },
    { id: 'bed', x: BED_AT.x, z: BED_AT.z, r: 1.3, note: 'sleep' },
    { id: 'downstairs', x: 0, z: 2.4, r: 1.0, prompt: 'Go downstairs' },
    ...roomThings,
  ],
}

// The August flood on the same streets as July: downtown's own data with the high water laid over it (highwater.ts),
// in world coordinates. Owen comes out on his porch on Third; the skiff waits at the steps (skiff.ts).
export const flood: Space = {
  id: 'flood',
  act: 'Prologue',
  place: 'boardingHouse',
  name: 'High water',
  interior: false,
  size: SIZE,
  center: CENTER,
  ground: '#4a4234',
  spawn: FLOOD_AT,
  spawnFacing: FLOOD_FACING,
  props: [...pieces, ...downtownStreetFurniture, ...standing, ...streetSigns, ...highWater],
  figures: [{ id: 'hooded', at: SKIFF.bow, facing: SKIFF.heading, coat: '#c9a73a', skin: '#c9a73a', hair: '#c9a73a', height: 1.8, hood: true }],
  spots: [{ id: 'skiff', x: BOARD_AT.x, z: BOARD_AT.z, r: 1.4, prompt: 'Get in the skiff' }],
}

// Downtown in world coordinates off docs/town-map.md (see downtown.ts). No story place routes here: the prologue's
// walks start here when the story moves to a place downtown reaches on foot, and end at its door. On the morning walk
// the post box takes the letter, and Curly is out on the float by his plane (floatDock.ts).
const secondAve = spawnAt('secondAve')

export const downtown: Space = {
  id: 'downtown',
  act: 'Prologue',
  name: 'Downtown Fairbanks',
  interior: false,
  size: SIZE,
  center: CENTER,
  ground: '#6c665a',
  spawn: vec(secondAve.x, secondAve.z),
  spawnFacing: yawOf(secondAve.facing),
  props: [...pieces, ...downtownStreetFurniture, ...standing, ...streetSigns, ...dockProps],
  figures: dockFigures,
  spots: [...doorSpots, postBoxSpot],
}

// The Silver Pan in Act 2 (bushStrip.ts): Curly's booth and roll on top of the shared Silver Pan interior.
export const steak: Space = { ...steakSpace, props: [...steakSpace.props, ...silverPanInterior] }

// The backdrop for a scene that has no space yet, outside any act: its menu plays as a panel here, with no player in
// the world, until a scene's place has a space.
export const story: Space = {
  id: 'story',
  name: 'Second Rush',
  interior: true,
  size: { w: 8, d: 8 },
  ground: '#16181d',
  spawn: vec(0, 0),
  props: edges(8, 8),
  figures: [],
  spots: [],
}

// Wade's ski search above the wreck (skiing.ts, docs/acts/act3-missions.md section 3): the slope's ground is skiing.ts's
// heightAt, drawn by skiView.ts.
const search: Space = { id: 'search', ...searchSpace }

// Owen's survey camp in winter, where Lucy digs for his notes (owensCamp.ts, docs/acts/act3-missions.md section 1).
const owensCamp: Space = { id: 'owensCamp', ...owensCampSpace }

// The hillside where Jake put the plane into the spruce (engineOut.ts, docs/acts/act3-missions.md section 2): the crash
// comes down onto it, and the long night plays over it.
const wreck: Space = { id: 'wreck', ...wreckSpace }

// The hunting cabin up the Chena Hot Springs road in deep winter (huntingCabin.ts, #224): Curly's end in three
// variants from Decision 3.
const huntingCabin: Space = { id: 'huntingCabin', ...huntingCabinSpace }

export const spaces: Readonly<Record<SpaceId, Space>> = { bar, pan, boarding, room, camp, flood, line, downtown, jail, helpTent, office, eielson, cabin, kitchen, hotelBar, strip, steak, hangar, cafe, highway, street, records, search, wreck, owensCamp, curlysHangar, iceJam, hall, letGo, ...confessionSpaces, hospital, hospitalLot, breakupTown, hotelLunch, courthouse, igloo, rashBarracks, cushman, huntingCabin, story }

// What a space shows in a season: its own props, the town's seasonal layer (freezeup.ts) on downtown and on the
// flooded streets and the officer's stop on Second (officerStop.ts) that are built from it, the help tent's dressing
// (hospital.ts), Cushman in December (rashNight.ts), and in the flood the water inside the boarding house (highwater.ts). The season is the story's, never the space's (timeOf in lighting.ts). Season layers
// add nothing solid, so collision reads s.props.
export const propsIn = (s: Space, season: Season, clock?: Clock): readonly Prop[] => {
  if (s.id === 'helpTent') return tentProps(s.props, season, clock)
  if (s.id === 'downtown' || s.id === 'flood' || s.id === 'line' || s.id === 'street' || s.id === 'cushman') return [...s.props, ...townLayer(season, clock)]
  if (season === 'flood' && (s.id === 'room' || s.id === 'boarding')) return [...s.props, ...(indoors[s.id] ?? [])]
  return s.props
}

const TABLE_TOP = 0.75

// The height the player stands at: the top of the highest deck under them, or the ground.
export const standAt = (s: Space, p: Vec): number =>
  Math.max(
    0,
    ...s.props
      .filter((d) => d.deck && Math.abs(p.x - d.box.x) <= d.box.w / 2 && Math.abs(p.z - d.box.z) <= d.box.d / 2)
      .map((d) => (d.y ?? 0) + d.h),
  )

// How high over the floor at this point there is something to sit on, a chair, a stool, a cot or a step, if there is.
export const seatAt = (s: Space, p: Vec): number | undefined => {
  const floor = standAt(s, p)
  const tops = s.props
    .filter((d) => !d.flat && !d.deck && Math.abs(p.x - d.box.x) <= d.box.w / 2 && Math.abs(p.z - d.box.z) <= d.box.d / 2)
    .map((d) => (d.y ?? 0) + d.h - floor)
    .filter((top) => top > 0.3 && top < TABLE_TOP)
  return tops.length ? Math.max(...tops) : undefined
}

export const centerOf = (s: Space): Vec => s.center ?? vec(0, 0)

export const owenLook = owen

export const FIGURE_WIDTH = 0.5

export const figureBox = (f: Figure): Box => ({ x: f.at.x, z: f.at.z, w: FIGURE_WIDTH, d: FIGURE_WIDTH })

export const present = (f: Figure, story?: State, path?: readonly number[]): boolean => story === undefined || (f.when?.(story, path) ?? true)

// Invisible boundary boxes along an interior room's perimeter so open doorways never let the player walk into the void.
const perimeter = (s: Space): readonly Box[] => {
  if (!s.interior) return []
  const c = centerOf(s)
  const hw = s.size.w / 2
  const hd = s.size.d / 2
  return [
    { x: c.x, z: c.z - hd - 0.5, w: s.size.w + 2, d: 1 },
    { x: c.x, z: c.z + hd + 0.5, w: s.size.w + 2, d: 1 },
    { x: c.x - hw - 0.5, z: c.z, w: 1, d: s.size.d + 2 },
    { x: c.x + hw + 0.5, z: c.z, w: 1, d: s.size.d + 2 },
  ]
}

// What stops the player: solid props, interior room perimeter bounds, and the figures in the space at the story's state
// (every figure without one).
export const solids = (s: Space, story?: State, path?: readonly number[]): readonly Box[] => [
  ...s.props.filter((p) => p.solid).map((p) => p.box),
  ...perimeter(s),
  ...s.figures.filter((f) => present(f, story, path)).map(figureBox),
]

export const occluders = (s: Space): readonly Box[] => s.props.filter((p) => p.occludes).map((p) => p.box)
