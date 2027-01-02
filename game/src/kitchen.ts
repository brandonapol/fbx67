import type { State } from '../../text-game/src/types.ts'
import { menu, mission, offers, place } from '../../text-game/src/story.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Button } from './prologue.ts'
import type { Interactable } from './world.ts'
import { angleTo, vec } from './world.ts'
import { WAY_NOTE } from './photoLab.ts'

// Lucy's kitchen (place `lucysKitchen`; docs/town-map.md: off the map, no scene walks there), as its first pass plays
// it: one gray-box room, Wade in at the door, Lucy at her table. At every Act 2 scene set here (the hotel bar and the
// Major's cabinet, which start here, Eli back from Minto, and the flight's date) Wade walks to the table and the
// scene's own menu comes up. The photo lab (a2_photos) is asked here too, before the
// base: refusing is a conversation with Lucy at her table, and going takes Wade to the lab (photoLab.ts), where the
// counter asks when he goes in. Nothing here decides what a choice does. Local x east, z south; the door is in the
// north wall.

const W = 6
const D = 5
const DOOR = 1.0

// The door's middle along the north wall. Wade is a step and a half in from it, so the camera's arm stands in the room.
const DOOR_X = -1.6
export const SPAWN = vec(-1.2, -1)

export const TABLE_AT = vec(0.6, 0.6)
const LUCY_AT = vec(TABLE_AT.x + 0.2, TABLE_AT.z + 0.75)
export const SPAWN_FACING = angleTo(SPAWN, LUCY_AT)
const ELI_AT = vec(TABLE_AT.x + 1.0, TABLE_AT.z)

// Lucy's table, where she reads what Wade brings her: her menu comes up here.
export const TABLE_SPOT: Interactable = { id: 'table', x: TABLE_AT.x, z: TABLE_AT.z, r: 1.6, prompt: 'Sit down with Lucy' }

// Telling Lucy he will get them sends nothing: it takes Wade to the base, where the counter asks when he goes in. Its
// id is `continue`, the game's button for moving on to where the story is.
export const GO: Button = { id: 'continue', label: 'Tell her you\'ll get them.' }

// Diegetic world choice spots unlocked after each kitchen setup cutscene.
export const TAKE_GRID_SPOT: Interactable = { id: 'takeGrid', x: 0.4, z: 0.4, r: 1.6, prompt: GO.label }
export const REFUSE_PHOTOS_SPOT: Interactable = { id: 'refusePhotos', x: -1.2, z: -0.9, r: 1.6, note: 'refuse' }
export const GUITAR_SPOT: Interactable = { id: 'bringGuitar', x: 0.4, z: 0.4, r: 1.6, note: 'guitar' }
export const SKIP_HOTEL_SPOT: Interactable = { id: 'skipHotel', x: -1.2, z: -0.9, r: 1.6, note: 'skip' }
export const SEARCH_CABINET_SPOT: Interactable = { id: 'searchCabinet', x: 0.4, z: 0.4, r: 1.6, note: 'search' }
export const REFUSE_CABINET_SPOT: Interactable = { id: 'refuseCabinet', x: -1.3, z: 0.9, r: 1.6, note: 'refuse' }
export const GOSSIP_CAFE_SPOT: Interactable = { id: 'gossipCafe', x: -1.2, z: -0.9, r: 1.6, note: 'gossip' }

// Lucy asks for the aerial photographs before Wade goes to the base: the photo lab mission's start, at the lab.
export const asks = (s: State): boolean => mission(s)?.id === 'thePhotoLab' && place(s) === 'photoLab'

// The table is there to use while the story is in her kitchen, or where Lucy asks for the photo lab.
export const tableSpot = (s: State, id: string, staged?: string): boolean => {
  if (staged === 'a2_photos_ask' && asks(s)) return id === TAKE_GRID_SPOT.id || id === REFUSE_PHOTOS_SPOT.id
  if (staged === 'a2_hotel_ask') return id === GUITAR_SPOT.id || id === SKIP_HOTEL_SPOT.id
  if (staged === 'a2_co_ask_table') {
    return id === SEARCH_CABINET_SPOT.id || id === REFUSE_CABINET_SPOT.id || id === GOSSIP_CAFE_SPOT.id
  }
  return id === TABLE_SPOT.id && (place(s) === 'lucysKitchen' || asks(s))
}

// The notes the table offers: where Lucy asks for the photo lab, only what is not a way in (refusing); the ways in
// are the lab counter's. Anywhere else the scene's whole menu.
export const tableNotes = (s: State): readonly string[] => {
  const ways: readonly string[] = Object.values(WAY_NOTE)
  return menu(s).options.map((o) => o.note).filter((n) => !asks(s) || !ways.includes(n))
}

const FLOOR_Y = 0.02
const NORTH = -D / 2 + 0.1
const SOUTH = D / 2 - 0.1
const WEST = -W / 2 + 0.1
const EAST = W / 2 - 0.1

const plaster = '#b5a98f'
const timber = '#7c5e3e'
const trim = '#5c432a'
const pine = '#8f6c47'
const pineDark = '#6e5032'
const castIron = '#2f302e'
const enamelBlue = '#354e63'
const brass = '#b59244'

const wall = (x: number, z: number, w: number, d: number, color = plaster): Prop => ({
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
  roughness = 0.76,
  metalness?: number,
): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  roughness,
  ...(metalness !== undefined ? { metalness } : {}),
})

const wainscot = (x: number, z: number, w: number, d: number, h = 1.05): readonly Prop[] => [
  {
    box: { x, z, w, d },
    h,
    y: FLOOR_Y,
    color: timber,
    texture: 'textures/plank-siding-albedo.webp',
    tile: [Math.max(1, Math.round(Math.max(w, d) / 1.5)), 1],
    roughness: 0.86,
  },
  on(x, z, w, d, FLOOR_Y + h, 0.045, trim, 0.74),
]

// Wooden kitchen chair (seat top = 0.46, solid seat preserves original collision footprint).
const kitchenChair = (x: number, z: number, backDz: 1 | -1): readonly Prop[] => [
  { ...on(x, z, 0.45, 0.45, 0.41, 0.05, '#664a2e', 0.68), solid: true },
  ...[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([dx, dz]) =>
    on(x + dx!, z + dz!, 0.04, 0.04, FLOOR_Y, 0.39, pineDark, 0.74),
  ),
  on(x, z + backDz * 0.2, 0.45, 0.045, 0.46, 0.44, '#664a2e', 0.7),
]

// Enamel coffee mug resting on the pine table (y = 0.75).
const enamelMug = (x: number, z: number, color: string): readonly Prop[] => [
  { ...on(x, z, 0.08, 0.08, 0.75, 0.09, color, 0.4), shape: 'cylinder' },
  { ...on(x, z, 0.068, 0.068, 0.835, 0.008, '#3a2a1e', 0.45), shape: 'cylinder' },
]

// East window: autumn daylight in Act 2, frosted winter panes with drawn woven curtains in Act 3.
const windowProps = (winter: boolean): readonly Prop[] => {
  const frame: readonly Prop[] = [
    on(EAST - 0.03, 0, 0.08, 1.32, 1.06, 0.045, trim, 0.72),
    on(EAST - 0.03, 0, 0.08, 1.32, 2.0, 0.05, trim, 0.72),
    on(EAST - 0.03, -0.63, 0.08, 0.06, 1.1, 0.9, trim, 0.72),
    on(EAST - 0.03, 0.63, 0.08, 0.06, 1.1, 0.9, trim, 0.72),
    on(EAST - 0.04, 0, 0.04, 0.04, 1.1, 0.9, trim, 0.72),
    on(EAST - 0.04, 0, 0.04, 1.2, 1.55, 0.04, trim, 0.72),
  ]
  if (!winter) {
    return [
      ...frame,
      {
        box: { x: W / 2 - 0.12, z: 0, w: 0.06, d: 1.2 },
        h: 0.9,
        y: 1.1,
        color: '#c9d2da',
        roughness: 0.42,
        glow: true,
        light: { color: '#cfe0ee', intensity: 0.42, range: 3.6 },
      },
    ]
  }
  return [
    ...frame,
    // Frosted winter windowpanes with icy rime edges and warm woven curtains on a wooden rod.
    {
      box: { x: W / 2 - 0.12, z: 0, w: 0.06, d: 1.2 },
      h: 0.9,
      y: 1.1,
      color: '#8ca2b8',
      roughness: 0.48,
      light: { color: '#9ab6d4', intensity: 0.25, range: 3.2 },
    },
    // Frost rime buildup along the lower sill and corners of the four panes.
    on(W / 2 - 0.15, 0, 0.015, 1.16, 1.11, 0.14, '#c6d6e4', 0.62),
    on(W / 2 - 0.15, -0.45, 0.015, 0.24, 1.25, 0.2, '#b9cce0', 0.62),
    on(W / 2 - 0.15, 0.45, 0.015, 0.24, 1.25, 0.2, '#b9cce0', 0.62),
    // Curtain rod and parted rust-woven winter curtains flanking the frosted glass.
    { ...on(EAST - 0.07, 0, 0.03, 1.48, 2.08, 0.03, trim, 0.7), shape: 'box' },
    on(EAST - 0.07, -0.52, 0.05, 0.3, 1.04, 1.04, '#7a4638', 0.92),
    on(EAST - 0.07, 0.52, 0.05, 0.3, 1.04, 1.04, '#7a4638', 0.92),
  ]
}

// Shared room geometry and 1967 Interior Alaska domestic dressing for both Act 2 (autumn) and Act 3 (winter).
export const kitchenProps = (winter = false): readonly Prop[] => [
  // Worn wood plank floor.
  {
    box: { x: 0, z: 0, w: W - 0.2, d: D - 0.2 },
    h: FLOOR_Y,
    color: '#7d6346',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [3, 2.5],
    roughness: 0.8,
    flat: true,
  },
  // The north wall either side of the door, at DOOR_X, plus south, west, and east walls.
  wall((-W / 2 + DOOR_X - DOOR / 2) / 2, -D / 2, DOOR_X - DOOR / 2 + W / 2, 0.2),
  wall((W / 2 + DOOR_X + DOOR / 2) / 2, -D / 2, W / 2 - DOOR_X - DOOR / 2, 0.2),
  wall(0, D / 2, W, 0.2),
  wall(-W / 2, 0, 0.2, D),
  wall(W / 2, 0, 0.2, D),
  // Warm timber wainscot wall paneling with chair rail, breaking cleanly at the north door.
  ...wainscot(-2.5, NORTH + 0.02, 0.8, 0.04),
  ...wainscot(0.9, NORTH + 0.02, 4.0, 0.04),
  ...wainscot(0, SOUTH - 0.02, W - 0.24, 0.04),
  ...wainscot(WEST + 0.02, 0, 0.04, D - 0.24),
  ...wainscot(EAST - 0.02, 0, 0.04, D - 0.24),
  // Wooden door frame around the north entry.
  on(DOOR_X - DOOR / 2 - 0.03, NORTH + 0.02, 0.06, 0.07, FLOOR_Y, 2.15, trim, 0.74),
  on(DOOR_X + DOOR / 2 + 0.03, NORTH + 0.02, 0.06, 0.07, FLOOR_Y, 2.15, trim, 0.74),
  on(DOOR_X, NORTH + 0.02, DOOR + 0.12, 0.07, 2.15, 0.08, trim, 0.74),
  // Wooden coat hooks and a hanging parka on the north wall beside the door.
  on(-0.55, NORTH + 0.03, 0.85, 0.035, 1.52, 0.13, pineDark, 0.74),
  ...[-0.86, -0.66, -0.46, -0.26].map((x) => ({ ...on(x, NORTH + 0.065, 0.03, 0.05, 1.57, 0.03, trim, 0.72), shape: 'cylinder' as const })),
  on(-0.36, NORTH + 0.08, 0.34, 0.1, 0.94, 0.62, '#48544a', 0.9),
  // Braided kitchen rug on the plank floor (flat, non-solid).
  { box: { x: -0.75, z: 0.45, w: 1.56, d: 1.12 }, h: 0.01, y: FLOOR_Y + 0.002, color: '#7c4636', roughness: 0.94, flat: true },
  { box: { x: -0.75, z: 0.45, w: 1.24, d: 0.84 }, h: 0.01, y: FLOOR_Y + 0.005, color: '#55634d', roughness: 0.94, flat: true },
  { box: { x: -0.75, z: 0.45, w: 0.9, d: 0.56 }, h: 0.01, y: FLOOR_Y + 0.008, color: '#9c7e4c', roughness: 0.94, flat: true },
  { box: { x: -0.75, z: 0.45, w: 0.52, d: 0.28 }, h: 0.01, y: FLOOR_Y + 0.011, color: '#c4b89e', roughness: 0.94, flat: true },
  // Pine kitchen table (top flush at y = 0.75 for winterKitchen confession folder), woven runner, survey papers, and mugs.
  {
    box: { x: TABLE_AT.x, z: TABLE_AT.z, w: 1.4, d: 0.9 },
    h: 0.06,
    y: 0.69,
    color: pine,
    texture: 'textures/wood-floor-albedo.webp',
    tile: [1.5, 1],
    roughness: 0.68,
    solid: true,
  },
  ...[[-0.6, -0.36], [0.6, -0.36], [-0.6, 0.36], [0.6, 0.36]].map(([dx, dz]) =>
    on(TABLE_AT.x + dx!, TABLE_AT.z + dz!, 0.06, 0.06, FLOOR_Y, 0.67, pineDark, 0.74),
  ),
  // Woven table runner across the center of the pine table (clear of winterKitchen's folder at x = TABLE_AT.x + 0.42).
  { box: { x: TABLE_AT.x - 0.05, z: TABLE_AT.z, w: 0.34, d: 0.86 }, h: 0.008, y: 0.75, color: '#8c4c38', roughness: 0.92, flat: true },
  { box: { x: TABLE_AT.x - 0.05, z: TABLE_AT.z, w: 0.24, d: 0.86 }, h: 0.009, y: 0.751, color: '#cfc4aa', roughness: 0.92, flat: true },
  // Aerial photos and Owen's survey grid on the west side of the table.
  { box: { x: TABLE_AT.x - 0.42, z: TABLE_AT.z + 0.02, w: 0.44, d: 0.52 }, h: 0.01, y: 0.75, color: '#d8d2c0', roughness: 0.84 },
  ...enamelMug(TABLE_AT.x + 0.16, TABLE_AT.z + 0.28, enamelBlue),
  ...enamelMug(TABLE_AT.x - 0.28, TABLE_AT.z - 0.28, '#d4ccb8'),
  // Kitchen chairs.
  ...kitchenChair(LUCY_AT.x, LUCY_AT.z + 0.2, 1),
  ...kitchenChair(TABLE_AT.x - 0.2, TABLE_AT.z - 0.8, -1),
  // Cast-iron cookstove in the southwest corner, vertical stovepipe to ceiling, enamel kettle, and firewood box.
  { box: { x: -W / 2 + 0.5, z: D / 2 - 0.5, w: 0.8, d: 0.7 }, h: 0.9, color: castIron, metalness: 0.45, roughness: 0.52, solid: true, occludes: true },
  on(-W / 2 + 0.5, D / 2 - 0.86, 0.56, 0.03, 0.26, 0.36, '#3d3f3c', 0.5, 0.45),
  on(-W / 2 + 0.5, D / 2 - 0.88, 0.22, 0.025, 0.56, 0.025, brass, 0.4, 0.55),
  ...[-0.18, 0.18].map((dx) => ({ ...on(-W / 2 + 0.5 + dx, D / 2 - 0.5, 0.22, 0.22, 0.9, 0.014, '#242524', 0.55, 0.45), shape: 'cylinder' as const })),
  // Vertical cast-iron stovepipe rising from stove rear to the 3.0 m ceiling with flue collar.
  { ...on(-W / 2 + 0.36, D / 2 - 0.3, 0.15, 0.15, 0.9, 2.1, '#303130', 0.55, 0.45), shape: 'cylinder' },
  { ...on(-W / 2 + 0.36, D / 2 - 0.3, 0.26, 0.26, 2.94, 0.06, '#3b3d3b', 0.52, 0.45), shape: 'cylinder' },
  // Speckled dark-blue enamel kettle on the stove.
  { ...on(-W / 2 + 0.68, D / 2 - 0.6, 0.2, 0.2, 0.914, 0.15, enamelBlue, 0.38), shape: 'cylinder' },
  { ...on(-W / 2 + 0.68, D / 2 - 0.6, 0.06, 0.06, 1.064, 0.03, castIron, 0.5, 0.4), shape: 'cylinder' },
  // Birch firewood box tucked against the south wall beside the stove.
  on(-1.74, SOUTH - 0.22, 0.48, 0.32, FLOOR_Y, 0.26, pineDark, 0.82),
  ...[-1.84, -1.72, -1.6].map((x) => ({ ...on(x, SOUTH - 0.22, 0.09, 0.26, 0.28, 0.09, '#cbbca2', 0.86), shape: 'cylinder' as const })),
  // East wall wooden counter, tin canisters, and dry-goods wall shelves.
  {
    box: { x: W / 2 - 0.4, z: 0, w: 0.6, d: 2.4 },
    h: 0.85,
    color: '#7b6244',
    texture: 'textures/plank-siding-albedo.webp',
    tile: [1, 2],
    roughness: 0.78,
    solid: true,
  },
  on(W / 2 - 0.41, 0, 0.64, 2.44, 0.85, 0.05, '#9a7c58', 0.64),
  // Graduated tin canisters (flour, sugar, tea — unbranded 1967 domestic enamelware).
  { ...on(W / 2 - 0.38, 0.76, 0.16, 0.16, 0.9, 0.2, '#d4ccb8', 0.42, 0.25), shape: 'cylinder' },
  { ...on(W / 2 - 0.38, 0.96, 0.14, 0.14, 0.9, 0.17, '#687864', 0.42, 0.25), shape: 'cylinder' },
  { ...on(W / 2 - 0.38, 1.13, 0.12, 0.12, 0.9, 0.14, '#8f523e', 0.42, 0.25), shape: 'cylinder' },
  // Wall shelves north of the east window and on the south wall with dry-goods jars.
  on(EAST - 0.14, -1.55, 0.24, 0.85, 1.44, 0.04, pineDark, 0.72),
  on(EAST - 0.14, -1.55, 0.24, 0.85, 1.84, 0.04, pineDark, 0.72),
  ...[
    [-1.82, 1.48, 0.16, '#b8a87e'],
    [-1.62, 1.48, 0.18, '#8a6840'],
    [-1.4, 1.48, 0.15, '#c6bfa6'],
    [-1.24, 1.48, 0.17, '#6b7a5e'],
    [-1.78, 1.88, 0.15, '#c4b898'],
    [-1.54, 1.88, 0.17, '#7c503a'],
    [-1.32, 1.88, 0.14, '#a89c7e'],
  ].map(([z, y, h, color]) => ({ ...on(EAST - 0.14, z as number, 0.11, 0.11, y as number, h as number, color as string, 0.4), shape: 'cylinder' as const })),
  on(0.45, SOUTH - 0.14, 1.15, 0.22, 1.56, 0.04, pineDark, 0.72),
  ...[
    [0.05, 0.16, '#c2b99e'],
    [0.24, 0.18, '#7c5a3c'],
    [0.45, 0.15, '#5a6e58'],
    [0.65, 0.17, '#a88c5c'],
    [0.85, 0.15, '#8c4c38'],
  ].map(([x, h, color]) => ({ ...on(x as number, SOUTH - 0.14, 0.11, 0.11, 1.6, h as number, color as string, 0.4), shape: 'cylinder' as const })),
  // Warm hanging kitchen pendant lamp centered over the pine table (y >= 2.13, clear of cutscene sightlines).
  { ...on(TABLE_AT.x, TABLE_AT.z, 0.12, 0.12, 2.94, 0.06, '#38322c', 0.6, 0.4), shape: 'cylinder' },
  { ...on(TABLE_AT.x, TABLE_AT.z, 0.025, 0.025, 2.34, 0.6, '#2e2924', 0.72), shape: 'cylinder' },
  { ...on(TABLE_AT.x, TABLE_AT.z, 0.42, 0.42, 2.2, 0.16, '#4a5a4e', 0.46), shape: 'cone' },
  {
    ...on(TABLE_AT.x, TABLE_AT.z, 0.14, 0.14, 2.13, 0.08, '#ffe2a6', 0.5),
    shape: 'cylinder',
    glow: true,
    light: { color: '#ffb872', intensity: 1.35, range: 6.5, offsetY: -0.12 },
  },
  // East window (autumn daylight vs. frosted winter panes).
  ...windowProps(winter),
]

const figures: readonly Figure[] = [
  { id: 'lucy', cast: 'lucy', at: LUCY_AT, facing: Math.PI, height: 1.66, activity: 'sit' },
  // Back from Minto, Eli is at the table over his notebook, whoever tells it.
  { id: 'eli', cast: 'eli', at: ELI_AT, facing: -Math.PI / 2, height: 1.76, activity: 'sit', when: (s) => offers(s, 'leave') },
]

export const kitchen: Space = {
  id: 'kitchen',
  act: 'Act 2: Freeze-up',
  place: 'lucysKitchen',
  name: "Lucy's kitchen",
  interior: true,
  size: { w: W, d: D },
  ground: '#5b4a36',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props: kitchenProps(false),
  figures,
  spots: [TABLE_SPOT, TAKE_GRID_SPOT, REFUSE_PHOTOS_SPOT, GUITAR_SPOT, SKIP_HOTEL_SPOT, SEARCH_CABINET_SPOT, REFUSE_CABINET_SPOT, GOSSIP_CAFE_SPOT],
}
