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

const wall = (x: number, z: number, w: number, d: number, color: string): Prop => ({ box: { x, z, w, d }, h: 3, color, solid: true, occludes: true })

const plaster = '#b5a98f'
const pine = '#7a5c3c'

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
  props: [
    // The north wall either side of the door, at DOOR_X.
    wall((-W / 2 + DOOR_X - DOOR / 2) / 2, -D / 2, DOOR_X - DOOR / 2 + W / 2, 0.2, plaster),
    wall((W / 2 + DOOR_X + DOOR / 2) / 2, -D / 2, W / 2 - DOOR_X - DOOR / 2, 0.2, plaster),
    wall(0, D / 2, W, 0.2, plaster),
    wall(-W / 2, 0, 0.2, D, plaster),
    wall(W / 2, 0, 0.2, D, plaster),
    // The table and its two chairs, the photos and Owen's survey grid on it; the stove in the corner, the counter and
    // the window over it on the east wall.
    { box: { x: TABLE_AT.x, z: TABLE_AT.z, w: 1.4, d: 0.9 }, h: 0.75, color: pine, solid: true },
    { box: { x: TABLE_AT.x - 0.2, z: TABLE_AT.z, w: 0.9, d: 0.6 }, h: 0.01, y: 0.75, color: '#d8d2c0' },
    { box: { x: LUCY_AT.x, z: LUCY_AT.z + 0.2, w: 0.45, d: 0.45 }, h: 0.46, color: '#5a4026', solid: true },
    { box: { x: TABLE_AT.x - 0.2, z: TABLE_AT.z - 0.8, w: 0.45, d: 0.45 }, h: 0.46, color: '#5a4026', solid: true },
    { box: { x: -W / 2 + 0.5, z: D / 2 - 0.5, w: 0.8, d: 0.7 }, h: 0.9, color: '#2b2b2a', solid: true, occludes: true },
    { box: { x: W / 2 - 0.4, z: 0, w: 0.6, d: 2.4 }, h: 0.9, color: '#8a7454', solid: true },
    { box: { x: W / 2 - 0.12, z: 0, w: 0.06, d: 1.2 }, h: 0.9, y: 1.1, color: '#c9d2da', glow: true },
  ],
  figures,
  spots: [TABLE_SPOT, TAKE_GRID_SPOT, REFUSE_PHOTOS_SPOT, GUITAR_SPOT, SKIP_HOTEL_SPOT, SEARCH_CABINET_SPOT, REFUSE_CABINET_SPOT, GOSSIP_CAFE_SPOT],
}
