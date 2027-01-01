import type { Place, SceneId, State } from '../../text-game/src/types.ts'
import { initialState } from '../../text-game/src/state.ts'
import { place } from '../../text-game/src/story.ts'
import { afterConfessionScenes, confessionScenes } from '../../text-game/src/scenes/act3.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { pickup1967, placeVehicle } from './vehicles.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, vec } from './world.ts'
import { eielson, spawnAt } from './eielson.ts'
import { yawOf } from './downtown.ts'
import { SPAWN as KITCHEN_DOOR, SPAWN_FACING as KITCHEN_FACING, TABLE_AT, kitchen } from './kitchen.ts'

// Lucy's confession (design.md, "Lucy's Confession"; #148) and what comes of it. She stops Wade where his rash plan
// left him: on the street short of Tolliver's office, on the cabin road, or outside his house (`tollivers`, three sets
// far apart in one space); or, if he stayed out of it, across her own kitchen table (`winterKitchen`). Walking away
// ends in his room on the base (`barracks`), turning on her at the Troopers' (`post`). Each space plays the scenes it
// names and no other, so the rash plans' own scenes at the same places are left to their lead-ins.
//
// The player walks to one spot, the scene's own text and menu come up there, and the note goes. Which words Lucy says,
// whether she was let go included, is the story's: nothing here reads lucyHeat or decides what a choice does. The
// folder in her hands opens as a close-up (folder.ts). Local x east, z south.

export type ConfessionSpace = 'tollivers' | 'winterKitchen' | 'barracks' | 'post'

const WINTER = 'Act 3: Deep Winter'

const snow = '#dfe4e8'
const berm = '#eef1f3'
const night = '#1f2226'
const spruceGreen = '#22301f'
const buff = '#c9b27a'
const paper = '#efe9da'

type Entry = Readonly<{ at: Vec; facing: number; spot: Interactable }>

// The folder: a buff cover with the pages showing past its edge, its underside at height y.
const folderAt = (p: Vec, y: number): readonly Prop[] => [
  { box: { x: p.x, z: p.z, w: 0.32, d: 0.26 }, h: 0.02, y, color: buff },
  { box: { x: p.x + 0.02, z: p.z + 0.01, w: 0.29, d: 0.23 }, h: 0.012, y: y + 0.02, color: paper },
]

// --- Where the three plans were headed ---

const SET_D = 18
const SET_HALF = 7

const spruce = (x: number, z: number, h = 5): readonly Prop[] => [
  { box: { x, z, w: 0.3, d: 0.3 }, h: 1, color: '#3a2c20', shape: 'cylinder', solid: true },
  { box: { x, z, w: 1.9, d: 1.9 }, h: h - 0.7, y: 0.7, color: spruceGreen, shape: 'cone' },
]

// Snow banked up round a set: as far as Wade can go, so Tolliver's door and walls are never in reach.
const banks = (x: number): readonly Prop[] => [
  { box: { x, z: -SET_D / 2 + 0.5, w: 2 * SET_HALF, d: 1 }, h: 0.8, color: berm, solid: true },
  { box: { x, z: 4.5, w: 2 * SET_HALF, d: 0.8 }, h: 0.6, color: berm, solid: true },
  { box: { x: x - SET_HALF, z: 0, w: 0.8, d: SET_D }, h: 0.8, color: berm, solid: true },
  { box: { x: x + SET_HALF, z: 0, w: 0.8, d: SET_D }, h: 0.8, color: berm, solid: true },
]

const streetlight = (x: number, z: number): readonly Prop[] => [
  { box: { x, z, w: 0.14, d: 0.14 }, h: LAMP_HEAD, color: '#3a3c3e', shape: 'cylinder', solid: true },
  { box: { x, z, w: 0.4, d: 0.3 }, h: 0.18, y: LAMP_HEAD, color: '#ffd9a0', glow: true },
]

const OFFICE_X = -40
const HOUSE_X = 0
const CABIN_X = 40

// The streetlight Wade has yet to walk under, up by the office; lighting.ts lights it.
export const LAMP_AT = vec(OFFICE_X - 0.4, 3.2)
export const LAMP_HEAD = 4.4

// Cushman Street, short of the office: storefronts down the east walk with a doorway in them, the office's front dark
// past the bank at the end.
const officeSet: readonly Prop[] = [
  ...banks(OFFICE_X),
  { box: { x: OFFICE_X - 3, z: 0, w: 5, d: SET_D }, h: 0.02, color: '#8b9096', flat: true },
  { box: { x: OFFICE_X + 5, z: -4.6, w: 4, d: 8.2 }, h: 5, color: '#5c5047', solid: true, occludes: true },
  { box: { x: OFFICE_X + 5, z: 3, w: 4, d: 4 }, h: 5, color: '#4d5257', solid: true, occludes: true },
  { box: { x: OFFICE_X + 5.6, z: 0.25, w: 2.8, d: 1.5 }, h: 5, color: night, solid: true, occludes: true },
  { box: { x: OFFICE_X + 1.5, z: 7.4, w: 7, d: 3 }, h: 3.6, color: '#6a5a4c', solid: true, occludes: true },
  { box: { x: OFFICE_X + 0.4, z: 5.86, w: 1.6, d: 0.1 }, h: 1.2, y: 1, color: night },
  { box: { x: OFFICE_X + 2.4, z: 5.86, w: 0.9, d: 0.1 }, h: 2.1, color: '#2c2622' },
  ...streetlight(LAMP_AT.x, LAMP_AT.z),
]

// Tolliver's house: Wade behind the spruce at the edge of the lot, the house dark across it, the streetlight up the road.
const houseSet: readonly Prop[] = [
  ...banks(HOUSE_X),
  ...spruce(HOUSE_X + 0.3, 1.3, 5.5),
  ...spruce(HOUSE_X - 4.6, 2.4),
  { box: { x: HOUSE_X, z: 7.2, w: 9, d: 3.2 }, h: 3.2, color: '#77716a', solid: true, occludes: true },
  { box: { x: HOUSE_X, z: 7.2, w: 9.6, d: 3.8 }, h: 0.35, y: 3.2, color: berm },
  { box: { x: HOUSE_X + 1, z: 5.55, w: 0.95, d: 0.1 }, h: 2.1, color: '#2c2622' },
  ...[-2.4, 3.2].map((dx): Prop => ({ box: { x: HOUSE_X + dx, z: 5.55, w: 1.4, d: 0.1 }, h: 1, y: 1.1, color: night })),
  ...streetlight(HOUSE_X + 5.6, -5.5),
]

const can = (x: number, z: number): Prop => ({ box: { x, z, w: 0.24, d: 0.24 }, h: 0.36, color: '#8a2e22', solid: true })

// The cabin road: the borrowed truck stalled in the ruts with the second can by it, the first can set down where Wade
// is, the cabin dark at the end between the spruce.
const cabinSet: readonly Prop[] = [
  ...banks(CABIN_X),
  ...[-0.8, 0.8].map((dx): Prop => ({ box: { x: CABIN_X + dx, z: 0, w: 0.35, d: SET_D - 2 }, h: 0.02, color: '#aeb6bc', flat: true })),
  ...placeVehicle(
    pickup1967({ paint: '#46584f', length: 4.4, width: 1.9, solid: true, snowCap: true, load: 'tarp' }),
    vec(CABIN_X, -5.6),
    'south',
  ),
  can(CABIN_X + 1.4, -4.4),
  can(CABIN_X - 0.6, -1.8),
  ...[[-3.4, -3], [-4.2, 0.6], [-3, 3], [3.6, -2.2], [4.4, 1.4], [3, 3.2]].flatMap(([dx, z]) => spruce(CABIN_X + dx!, z!)),
  { box: { x: CABIN_X, z: 7, w: 5, d: 3 }, h: 2.4, color: '#4a3826', solid: true, occludes: true },
  { box: { x: CABIN_X, z: 7, w: 5.6, d: 3.6 }, h: 0.4, y: 2.4, color: berm },
]

// Between the sets, dark timber: no set is seen from another.
const between: readonly Prop[] = [-20, 20].map((x) => ({ box: { x, z: 0, w: 18, d: SET_D + 6 }, h: 9, color: spruceGreen, solid: true, occludes: true }))

type Interception = 'tolliversOffice' | 'tolliversCabin' | 'tolliversHouse'

// Where Wade is when she stops him, and where she steps out of the dark, by the story's place.
const stops: Readonly<Record<Interception, Readonly<{ wade: Vec; lucy: Vec }>>> = {
  tolliversOffice: { wade: vec(OFFICE_X + 1.2, -3.2), lucy: vec(OFFICE_X + 2.2, 0.3) },
  tolliversCabin: { wade: vec(CABIN_X, -2.2), lucy: vec(CABIN_X + 0.8, 1.2) },
  tolliversHouse: { wade: vec(HOUSE_X, -0.8), lucy: vec(HOUSE_X - 2.4, -1.6) },
}

const HEAR_HER = 'Hear Lucy out'

const intercepted = Object.entries(stops) as readonly (readonly [Interception, (typeof stops)[Interception]])[]

const interceptions = Object.fromEntries(
  intercepted.map(([where, { wade, lucy }]): [Interception, Entry] => [
    where,
    { at: wade, facing: angleTo(wade, lucy), spot: { id: `lucy:${where}`, x: lucy.x, z: lucy.z, r: 1.8, prompt: HEAR_HER } },
  ]),
) as Readonly<Record<Interception, Entry>>

const lucys: readonly Figure[] = intercepted.map(([where, { wade, lucy }]) => ({
  id: `lucy:${where}`,
  cast: 'lucy',
  at: lucy,
  facing: angleTo(lucy, wade),
  height: 1.66,
  activity: 'stand',
}))

// Grounded wooden crate beside Lucy in each outdoor interception set, with the folder resting flush on top.
const CRATE_H = 0.62
const folderStands: Readonly<Record<Interception, Vec>> = {
  tolliversOffice: vec(OFFICE_X + 2.65, 0.05),
  tolliversCabin: vec(CABIN_X + 1.35, 1.05),
  tolliversHouse: vec(HOUSE_X - 2.4, -2.15),
}

const groundedFolders: readonly Prop[] = intercepted.flatMap(([where]) => {
  const at = folderStands[where]
  return [
    { box: { x: at.x, z: at.z, w: 0.54, d: 0.44 }, h: CRATE_H, color: '#5a432d', solid: true },
    ...folderAt(at, CRATE_H),
  ]
})

// The confession's scenes the story sets at these places.
const confessionsAt = (here: (p: Place) => boolean): readonly SceneId[] =>
  confessionScenes.filter((scene) => {
    const p = place({ ...initialState, scene })
    return p !== undefined && here(p)
  })

const TOLLIVERS_CHOICES: Readonly<Record<Interception, readonly Interactable[]>> = {
  tolliversOffice: [
    { id: 'folder:tolliversOffice', x: OFFICE_X + 2.2, z: 0.3, r: 1.8, prompt: 'Look through the folder' },
    { id: 'stay:tolliversOffice', x: OFFICE_X + 3.8, z: -0.8, r: 1.8, note: 'stay' },
    { id: 'walk:tolliversOffice', x: OFFICE_X - 0.8, z: -4.4, r: 1.8, note: 'walk' },
    { id: 'turn:tolliversOffice', x: OFFICE_X + 2.6, z: -4.4, r: 1.8, note: 'turn' },
  ],
  tolliversCabin: [
    { id: 'folder:tolliversCabin', x: CABIN_X + 0.8, z: 1.2, r: 1.8, prompt: 'Look through the folder' },
    { id: 'stay:tolliversCabin', x: CABIN_X + 2.4, z: 0.0, r: 1.8, note: 'stay' },
    { id: 'walk:tolliversCabin', x: CABIN_X - 1.8, z: -3.6, r: 1.8, note: 'walk' },
    { id: 'turn:tolliversCabin', x: CABIN_X + 1.8, z: -3.6, r: 1.8, note: 'turn' },
  ],
  tolliversHouse: [
    { id: 'folder:tolliversHouse', x: HOUSE_X - 2.4, z: -1.6, r: 1.8, prompt: 'Look through the folder' },
    { id: 'stay:tolliversHouse', x: HOUSE_X - 1.6, z: 0.4, r: 1.8, note: 'stay' },
    { id: 'walk:tolliversHouse', x: HOUSE_X + 1.4, z: -3.0, r: 1.8, note: 'walk' },
    { id: 'turn:tolliversHouse', x: HOUSE_X - 1.8, z: -3.8, r: 1.8, note: 'turn' },
  ],
}

export const tollivers: Space = {
  id: 'tollivers',
  act: WINTER,
  scenes: confessionsAt((p) => p in stops),
  name: "Outside Tolliver's",
  interior: false,
  size: { w: 100, d: SET_D + 6 },
  ground: snow,
  spawn: stops.tolliversOffice.wade,
  props: [...officeSet, ...houseSet, ...cabinSet, ...between, ...groundedFolders],
  figures: lucys,
  spots: [...Object.values(interceptions).map((e) => e.spot), ...Object.values(TOLLIVERS_CHOICES).flat()],
}

// --- Her kitchen, one in the morning ---

const KITCHEN_SPOT: Interactable = { id: 'lucy', x: TABLE_AT.x, z: TABLE_AT.z, r: 1.6, prompt: HEAR_HER }
const KITCHEN_CHOICES: readonly Interactable[] = [
  { id: 'folder:lucysKitchen', x: TABLE_AT.x, z: TABLE_AT.z, r: 1.6, prompt: 'Look through the folder' },
  { id: 'stay:lucysKitchen', x: 0.6, z: -0.8, r: 1.6, note: 'stay' },
  { id: 'walk:lucysKitchen', x: -1.2, z: -1.0, r: 1.6, note: 'walk' },
  { id: 'turn:lucysKitchen', x: -1.4, z: 0.8, r: 1.6, note: 'turn' },
]

// The room from the fall (kitchen.ts) with the curtains shut over its window, and the folder on the table.
export const winterKitchen: Space = {
  ...kitchen,
  id: 'winterKitchen',
  act: WINTER,
  scenes: confessionsAt((p) => p === 'lucysKitchen'),
  props: [...kitchen.props.map((p): Prop => (p.glow ? { ...p, color: '#7d4a3a', glow: false } : p)), ...folderAt(vec(TABLE_AT.x + 0.42, TABLE_AT.z + 0.1), 0.75)],
  spots: [KITCHEN_SPOT, ...KITCHEN_CHOICES],
}

// --- Walked away: his room on the base, four in the morning ---

const room = spawnAt('eielsonBarracks')

// His bunk, the one with the footlocker at its foot (eielson.ts).
const BUNK_SPOT: Interactable = { id: 'bunk', x: 83.2, z: -49, r: 1.5, prompt: 'Lie down' }

export const barracks: Space = {
  ...eielson,
  id: 'barracks',
  act: WINTER,
  place: 'eielsonBarracks',
  places: undefined,
  scenes: [afterConfessionScenes.walk],
  ground: snow,
  figures: [],
  spots: [BUNK_SPOT],
}

// --- Turned on her: the Troopers' office, the next morning ---

const POST_W = 7
const POST_D = 6
const DESK = vec(0, -0.8)

const POST_SPOT: Interactable = { id: 'barnette', x: DESK.x, z: DESK.z + 0.2, r: 1.7, prompt: 'Talk to Barnette' }

const postWall = (x: number, z: number, w: number, d: number): Prop => ({ box: { x, z, w, d }, h: 2.8, color: '#9a9a8c', solid: true, occludes: true })

export const post: Space = {
  id: 'post',
  act: WINTER,
  place: 'troopersPost',
  scenes: [afterConfessionScenes.turn],
  name: "The Troopers' office",
  interior: true,
  size: { w: POST_W, d: POST_D },
  ground: '#6b6455',
  // Far enough in from the south door that the arrival camera's arm stands in the office.
  spawn: vec(0.9, POST_D / 2 - 2.0),
  props: [
    postWall(0, -POST_D / 2, POST_W, 0.2),
    postWall(0, POST_D / 2, POST_W, 0.2),
    postWall(-POST_W / 2, 0, 0.2, POST_D),
    postWall(POST_W / 2, 0, 0.2, POST_D),
    { box: { x: 0.9, z: POST_D / 2 - 0.14, w: 0.95, d: 0.1 }, h: 2.1, color: '#2c2622' },
    // His desk, the pad he writes on, her folder, the telephone; the chair across from him.
    { box: { x: DESK.x, z: DESK.z, w: 1.7, d: 0.8 }, h: 0.76, color: '#5b3e28', solid: true },
    { box: { x: DESK.x - 0.15, z: DESK.z - 0.15, w: 0.2, d: 0.28 }, h: 0.015, y: 0.76, color: '#e6dc9a' },
    ...folderAt(vec(DESK.x + 0.3, DESK.z + 0.05), 0.76),
    { box: { x: DESK.x - 0.65, z: DESK.z - 0.1, w: 0.22, d: 0.2 }, h: 0.14, y: 0.76, color: '#1e1e1e' },
    { box: { x: DESK.x - 0.7, z: DESK.z + 1, w: 0.45, d: 0.45 }, h: 0.46, color: '#4a3020', solid: true },
    // The evidence locker, the filing cabinets, the window with the late sun not up yet.
    { box: { x: POST_W / 2 - 0.45, z: -1.9, w: 0.7, d: 1.4 }, h: 2, color: '#4f5a4a', solid: true, occludes: true },
    { box: { x: -POST_W / 2 + 0.4, z: -1.6, w: 0.6, d: 1.5 }, h: 1.35, color: '#5e6264', solid: true },
    { box: { x: -1.4, z: -POST_D / 2 + 0.13, w: 1.3, d: 0.06 }, h: 1, y: 1.1, color: '#8fa0bd', glow: true },
  ],
  figures: [{ id: 'barnette', cast: 'barnette', at: vec(DESK.x, DESK.z - 0.9), facing: 0, height: 1.82, activity: 'stand' }],
  spots: [POST_SPOT],
}

// --- What the spots do ---

export const confessionSpaces: Readonly<Record<ConfessionSpace, Space>> = { tollivers, winterKitchen, barracks, post }

export const isConfessionSpace = (id: string): id is ConfessionSpace => id in confessionSpaces

type Staged = Interception | 'lucysKitchen' | 'eielsonBarracks' | 'troopersPost'

// Each place's way in: where Wade stands, which way he faces, and the one spot that opens the scene's menu.
const entries: Readonly<Record<Staged, Entry>> = {
  ...interceptions,
  lucysKitchen: { at: KITCHEN_DOOR, facing: KITCHEN_FACING, spot: KITCHEN_SPOT },
  eielsonBarracks: { at: vec(room.x, room.z), facing: yawOf(vec(-1, 0)), spot: BUNK_SPOT },
  troopersPost: { at: post.spawn, facing: Math.PI, spot: POST_SPOT },
}

const staged: readonly SceneId[] = Object.values(confessionSpaces).flatMap((s) => s.scenes ?? [])

export const confessionEntry = (s: State): Entry | undefined => {
  const p = place(s)
  return p && staged.includes(s.scene) ? (entries as Partial<Record<Place, Entry>>)[p] : undefined
}

export const isFolderSpot = (id: string): boolean => id.startsWith('folder:')

export const confessionSpot = (s: State, id: string, staged?: string): boolean => {
  const p = place(s)
  if (staged === 'a3_confession_office' && p === 'tolliversOffice') return TOLLIVERS_CHOICES.tolliversOffice.some((c) => c.id === id)
  if (staged === 'a3_confession_cabin' && p === 'tolliversCabin') return TOLLIVERS_CHOICES.tolliversCabin.some((c) => c.id === id)
  if (staged === 'a3_confession_house' && p === 'tolliversHouse') return TOLLIVERS_CHOICES.tolliversHouse.some((c) => c.id === id)
  if (staged === 'a3_confession_kitchen' && p === 'lucysKitchen') return KITCHEN_CHOICES.some((c) => c.id === id)
  return confessionEntry(s)?.spot.id === id
}

// Decision 5 is being asked: Lucy has the folder out, and there is no stepping back from it.
export const confessing = (s: State): boolean => (confessionScenes as readonly SceneId[]).includes(s.scene)
