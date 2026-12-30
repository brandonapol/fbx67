import type { State } from '../../text-game/src/types.ts'
import { RECORDS_SEARCH, menu, place, send } from '../../text-game/src/story.ts'
import type { Prop, Space } from './levels.ts'
import type { Shot } from './render.ts'
import type { Interactable, Vec } from './world.ts'
import { angleBetween, angleTo, distance, lineOfSight, vec } from './world.ts'
import {
  COUNTER_TOP,
  D,
  DESK_TOP,
  DOOR,
  NORTH,
  RISE,
  SOUTH,
  STAIR_FOOT_Z,
  STAIR_X,
  STEPS,
  TREAD,
  W,
  brass,
  can,
  cardboard,
  chair,
  flat,
  leather,
  oak,
  on,
  paper,
  pieces,
  plaster,
  solid,
  stairs,
  wall,
} from './landoffice.ts'

// Lucy's after-hours search of the land office (docs/acts/act2-missions.md, section 4; #228): the Act 1 interior
// (landoffice.ts) dried out, on a night in November, with the map room behind it. Lucy gets up from her desk in the
// dark, pulls the allotment drawer and finds the folder empty, takes the old sign-out book off the bottom shelf, reads
// the line in it (at the counter by the streetlight, or in the map room by flashlight), puts the book back and locks up.
//
// The story runs these scenes only while she has the job; the engine reads no heat. Busted is the custodian's flashlight
// or the patrol car's spotlight, and it restarts the search. The story's notes, where she read and that she put the book
// back, all go together as she locks up, so a busted run has nothing to take back (Rule 4). What is on the page is the
// story's own text for it, and where she read shades nothing.

// Where she reads, by the story's own note for it.
export type Way = 'streetlight' | 'mapRoom'
const LOCK_NOTE = 'putBack'

// The book on its shelf; in her hands, unread; read, and still off its shelf; and back where it was.
export type Phase = 'files' | 'book' | 'read' | 'back'

// --- The room ---

// The door from the clerks' side into the map room, and the room behind the back wall.
const MAP_DOOR: readonly [number, number] = [1.9, 3.1]
const MAP: readonly [number, number, number, number] = [0.8, 5.2, D / 2, 8.6]
export const inMapRoom = (p: Vec): boolean => p.z > D / 2 + 0.15

export const DESK_AT = vec(-0.2, 3.1)
const DRAWER_AT = vec(-4.05, SOUTH - 0.4)
export const DESK_FACING = angleTo(DESK_AT, DRAWER_AT)
const SHELF_AT = vec(-5.2, 2.7)
const COUNTER_BOOK = vec(0.6, 0.5)
const MAP_BOOK = vec(3.0, 7.4)

export const PULL_SPOT = { id: 'pullDrawer', ...DRAWER_AT, r: 1.2, prompt: 'Pull the allotment drawer', hold: 1.5 } as const satisfies Interactable
export const PUSH_SPOT = { id: 'pushDrawer', ...DRAWER_AT, r: 1.2, prompt: 'Push the drawer back in', hold: 1 } as const satisfies Interactable
export const TAKE_SPOT = { id: 'takeBook', ...SHELF_AT, r: 1.2, prompt: 'Take the old sign-out book off the bottom shelf', hold: 1.2 } as const satisfies Interactable
export const RETURN_SPOT = { id: 'returnBook', ...SHELF_AT, r: 1.2, prompt: 'Put the book back, spine out', hold: 1.5 } as const satisfies Interactable
// On the public side of the counter, in the window's light and in sight of the street. The streetlight reads faster than
// the flashlight does.
export const COUNTER_SPOT = { id: 'readCounter', x: 0.6, z: -0.2, r: 0.8, note: 'streetlight' satisfies Way, hold: 5 } as const satisfies Interactable
export const MAP_SPOT = { id: 'readMapRoom', x: MAP_BOOK.x, z: 6.8, r: 0.9, note: 'mapRoom' satisfies Way, hold: 8 } as const satisfies Interactable
export const LOCK_SPOT = { id: 'lockUp', x: -2.1, z: 4.7, r: 1.0, prompt: 'Lock the back door behind you', hold: 1 } as const satisfies Interactable

const WAY_AT: Readonly<Record<string, Way>> = { [COUNTER_SPOT.id]: COUNTER_SPOT.note, [MAP_SPOT.id]: MAP_SPOT.note }

const green = '#4c5a48'
const steelDark = '#3c4839'
const CABINETS = [-4.8, DRAWER_AT.x, -3.3]

// An old sign-out book lying open, read from the north: ruled rows of ink, and a line in them where the last column is
// blank. No lettering (docs/art/README.md): the words are the story's, in the panel.
const openBook = (at: Vec, y: number, mark: 'bookCounter' | 'bookMap'): readonly Prop[] => {
  const ROWS = 11
  const LINE = 6
  // The columns, from the reader's left (east) to right: serial, received, out to, address, returned.
  const columns = [0.27, 0.17, 0.05, -0.1, -0.24]
  const parts: readonly Prop[] = [
    on(at.x, at.z, 0.72, 0.48, y, 0.03, leather[0]!),
    on(at.x, at.z, 0.68, 0.44, y + 0.03, 0.02, paper),
    ...[0.22, 0.11, -0.03, -0.18].map((dx) => on(at.x + dx, at.z, 0.004, 0.42, y + 0.032, 0.021, '#9a5a4a')),
    ...Array.from({ length: ROWS }, (_, row) =>
      columns.flatMap((dx, c) =>
        row === LINE && c === columns.length - 1 ? [] : [on(at.x + dx + ((row * 7 + c * 3) % 5) * 0.004, at.z + 0.18 - row * 0.036, 0.05 + ((row + c) % 3) * 0.012, 0.008, y + 0.032, 0.021, '#2a2a3c')],
      ),
    ).flat(),
    // The office stamp beside the line.
    on(at.x + 0.17, at.z + 0.18 - LINE * 0.036, 0.075, 0.024, y + 0.032, 0.022, '#7a3a5a'),
  ]
  return parts.map((p) => ({ ...p, while: mark }))
}

const mapRoom: readonly Prop[] = [
  wall(MAP[0], (MAP[2] + MAP[3]) / 2, 0.2, MAP[3] - MAP[2], plaster),
  wall(MAP[1], (MAP[2] + MAP[3]) / 2, 0.2, MAP[3] - MAP[2], plaster),
  wall((MAP[0] + MAP[1]) / 2, MAP[3], MAP[1] - MAP[0] + 0.2, 0.2, plaster),
  // Its door, pulled to while she is in there, and the wall over it.
  on((MAP_DOOR[0] + MAP_DOOR[1]) / 2, D / 2, MAP_DOOR[1] - MAP_DOOR[0], 0.3, 2.2, 1.0, plaster),
  { ...on((MAP_DOOR[0] + MAP_DOOR[1]) / 2, D / 2, MAP_DOOR[1] - MAP_DOOR[0], 0.08, 0, 2.2, oak), while: 'mapShut' },
  { ...on(MAP_DOOR[1], D / 2 + 0.7, 0.08, MAP_DOOR[1] - MAP_DOOR[0], 0, 2.2, oak), while: 'mapOpen' },
  // The plat table, the plat cases down both sides, rolled plats in a can.
  solid(on(MAP_BOOK.x, 7.65, 1.8, 0.9, 0, 0.95, '#6b5a42')),
  on(2.4, 7.75, 0.5, 0.5, 0.95, 0.01, '#cfc4a2'),
  solid(on(1.25, 7.6, 0.6, 1.4, 0, 1.0, green)),
  ...[0.2, 0.45, 0.7].map((y) => on(1.56, 7.6, 0.03, 1.3, y, 0.18, steelDark)),
  solid(on(4.8, 7.6, 0.5, 1.4, 0, 1.6, green)),
  can(4.7, 6.3, 0.3, 0.35, cardboard),
  ...[-0.06, 0.06].map((dx) => can(4.7 + dx, 6.3 + dx, 0.07, 0.95, paper)),
  // Her flashlight on the table, on only while she reads by it.
  { ...can(3.5, 7.45, 0.07, 0.16, '#6e706a', 0.95), while: 'bookMap' },
  { ...can(3.5, 7.45, 0.08, 0.03, '#fff0c0', 1.11), glow: true, while: 'bookMap' },
]

const cabinets: readonly Prop[] = [
  ...CABINETS.map((x) => solid(on(x, SOUTH - 0.33, 0.7, 0.65, 0, 1.32, green))),
  ...CABINETS.flatMap((x) => [0.1, 0.5, 0.9].map((y) => on(x, SOUTH - 0.67, 0.62, 0.03, y, 0.34, steelDark))),
  // The allotment drawer, out: its box over the floor and the tabs in it, one folder flat with nothing in it.
  ...[on(DRAWER_AT.x, SOUTH - 0.88, 0.6, 0.45, 0.9, 0.3, steelDark), ...[-0.12, 0, 0.12].map((dz) => on(DRAWER_AT.x, SOUTH - 0.88 + dz, 0.5, 0.02, 1.2, 0.05, cardboard))].map((p): Prop => ({ ...p, while: 'drawerOut' })),
]

const winter: readonly Prop[] = [
  // Second Avenue through the window: the streetlight, and the patrol car's spotlight while it is on the glass.
  { box: { x: 3.4, z: -D / 2 + 0.2, w: 1.6, d: 0.08 }, h: 1.2, y: 0.9, color: '#8a5a2c', glow: true },
  { box: { x: 3.4, z: -D / 2 + 0.26, w: 1.6, d: 0.08 }, h: 1.2, y: 0.9, color: '#fff6e0', glow: true, while: 'spotlight' },
  // The front door, shut and locked.
  on(0, -D / 2, DOOR, 0.1, 0, 2.2, '#3a2a1e'),
  on(0, -D / 2, DOOR, 0.3, 2.2, 1.0, plaster),
  // The back door, east of the drawers.
  on(LOCK_SPOT.x, SOUTH - 0.02, 0.95, 0.08, 0, 2.1, '#3a2a1e'),
  can(LOCK_SPOT.x + 0.36, SOUTH - 0.08, 0.07, 0.07, brass, 1.0),
  // The public counter, the shelves and the clerk's desk, where they stood in August.
  { box: { x: -2.1, z: 0.6, w: 7.2, d: 0.7 }, h: COUNTER_TOP, color: oak, solid: true, occludes: true },
  { box: { x: -5.6, z: 1.5, w: 0.5, d: 5.4 }, h: 2.4, color: '#4e3f2c', solid: true, occludes: true },
  { box: { x: -2.5, z: 2.8, w: 1.6, d: 0.8 }, h: DESK_TOP, color: '#4e3826', solid: true },
  // The counter's trays and its bell.
  on(-1.9, 0.55, 0.36, 0.28, COUNTER_TOP, 0.1, '#6e706a'),
  on(-1.3, 0.55, 0.36, 0.28, COUNTER_TOP, 0.12, '#6e706a'),
  can(-0.4, 0.5, 0.1, 0.06, brass, COUNTER_TOP),
  // The old books on the bottom shelf, swollen from August, and the one she takes down.
  ...[0.4, 1.0, 1.6, 2.2, 3.2, 3.7].map((z, i) => on(-5.25, z, 0.22, 0.4, 0.12, 0.34 + (i % 2) * 0.03, leather[i % leather.length]!)),
  { ...on(-5.25, SHELF_AT.z, 0.22, 0.3, 0.12, 0.36, leather[4]!), while: 'bookHome' },
  // Her typewriter and the abstract in it.
  on(-0.2, 1.9, 0.45, 0.35, DESK_TOP, 0.18, '#3a3c38'),
  on(-0.2, 1.85, 0.24, 0.02, DESK_TOP + 0.18, 0.16, paper),
  solid(on(-0.2, 2.0, 1.5, 0.75, 0, DESK_TOP, '#4e3826')),
  ...chair(-0.2, 2.75, 1),
  flat(-3.4, -3.4, 2.4, 1.4, '#5a3a30'),
]

// What the August room keeps in November (landoffice.ts): everything the water neither floated nor soaked.
const KEPT = ['bench', 'ashStand', 'coatTree', 'mapCase', 'radiator', 'bulletin', 'clock', 'plats', 'cooler', 'flags', 'extinguisher', 'waterline', 'shelfLedgers', 'silt', 'safe', 'lights', 'fan'] as const

// The custodian, and how far his light reaches in the dark. He is on the floor above between rounds, and comes down the
// stair on the east wall.
const UP = vec(STAIR_X, STAIR_FOOT_Z + TREAD * STEPS)
const FOOT = vec(STAIR_X, STAIR_FOOT_Z - 0.3)

export const records: Space = {
  id: 'records',
  act: 'Act 2: Freeze-up',
  place: 'landOffice',
  // Lucy's search only: the day she is let go is at the same place and has no night (router.ts).
  scenes: RECORDS_SEARCH,
  name: 'The land office, after hours',
  interior: true,
  size: { w: W, d: D + 4 },
  center: vec(0, 2),
  ground: '#3f3a30',
  spawn: DESK_AT,
  spawnFacing: DESK_FACING,
  props: [
    wall(-(W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, 0.3, plaster),
    wall((W / 2 + DOOR / 2) / 2, -D / 2, W / 2 - DOOR / 2, 0.3, plaster),
    wall(-W / 2, 0, 0.3, D, plaster),
    wall(W / 2, 0, 0.3, D, plaster),
    wall((-W / 2 + MAP_DOOR[0]) / 2, D / 2, MAP_DOOR[0] + W / 2, 0.3, plaster),
    wall((MAP_DOOR[1] + W / 2) / 2, D / 2, W / 2 - MAP_DOOR[1], 0.3, plaster),
    ...stairs,
    ...winter,
    ...cabinets,
    ...mapRoom,
    ...KEPT.flatMap((k) => pieces[k]!),
    ...openBook(COUNTER_BOOK, COUNTER_TOP, 'bookCounter'),
    ...openBook(MAP_BOOK, 0.95, 'bookMap'),
  ],
  figures: [],
  spots: [PULL_SPOT, PUSH_SPOT, TAKE_SPOT, RETURN_SPOT, COUNTER_SPOT, MAP_SPOT, LOCK_SPOT],
}

const occluders = records.props.filter((p) => p.occludes).map((p) => p.box)

// --- The custodian's round and the patrol car, as data ---

type Beat = Readonly<{ to: Vec }> | Readonly<{ wait: number; face: number }>

const SOUTHWARD = 0
const WEST = -Math.PI / 2
const NORTHWEST = (-3 * Math.PI) / 4

export const UPSTAIRS_TIME = 28

// Down the stair, across the public side, in behind the counter as far as the drawers, a look toward the map room, and
// back up. Walks at SPEED between the points.
export const CUSTODIAN = { who: 'The custodian', line: "Who's down there? Building's closed.", speed: 1.1, range: 9, halfAngle: 0.6, lightUnderDoor: 5 } as const

const walk = (...ps: readonly (readonly [number, number])[]): readonly Beat[] => ps.map(([x, z]) => ({ to: vec(x, z) }))

const ROUND: readonly Beat[] = [
  { wait: UPSTAIRS_TIME, face: Math.PI },
  { to: FOOT },
  ...walk([2.6, -1.9], [-1.8, -1.9]),
  { wait: 3, face: NORTHWEST },
  ...walk([2.4, -1.2], [2.4, 1.35], [-3.9, 1.35], [-3.9, 3.0]),
  { wait: 3, face: SOUTHWARD },
  ...walk([-3.9, 1.35], [2.4, 1.35], [2.4, 3.2]),
  { wait: 2, face: SOUTHWARD },
  ...walk([2.4, -1.9], [FOOT.x, FOOT.z], [UP.x, UP.z]),
]

type Leg = Readonly<{ from: Vec; to: Vec; facing: number; start: number; time: number }>

const LEGS: readonly Leg[] = ROUND.reduce<readonly Leg[]>((acc, b) => {
  const last = acc.at(-1)
  const from = last?.to ?? UP
  const start = last ? last.start + last.time : 0
  return [...acc, 'to' in b ? { from, to: b.to, facing: angleTo(from, b.to), start, time: distance(from, b.to) / CUSTODIAN.speed } : { from, to: from, facing: b.face, start, time: b.wait }]
}, [])

export const ROUND_TIME = LEGS.at(-1)!.start + LEGS.at(-1)!.time

const onStair = (p: Vec): number => Math.max(0, Math.min(STEPS, (p.z - STAIR_FOOT_Z) / TREAD)) * RISE

export type Pose = Readonly<{ at: Vec; facing: number; y: number }>

// Where the custodian is `clock` seconds into the search, and how high up the stair; nowhere to be seen while he is on
// the floor above.
export const custodianAt = (clock: number): Pose | undefined => {
  const c = ((clock % ROUND_TIME) + ROUND_TIME) % ROUND_TIME
  if (c < UPSTAIRS_TIME) return undefined
  const l = LEGS.find((x) => c < x.start + x.time) ?? LEGS.at(-1)!
  const k = l.time > 0 ? (c - l.start) / l.time : 1
  const at = vec(l.from.x + (l.to.x - l.from.x) * k, l.from.z + (l.to.z - l.from.z) * k)
  return { at, facing: l.facing, y: at.x === STAIR_X ? onStair(at) : 0 }
}

// The patrol car on Second: once every PASS_EVERY seconds its spotlight goes across the front window, west to east over
// the room.
export const PATROL = { who: 'The patrol car', line: 'You, in there. Come to the door.', every: 40, first: 22, time: 4, range: 9, halfAngle: 0.35 } as const
const WINDOW_AT = vec(3.4, NORTH + 0.1)
const SWEEP: readonly [number, number] = [-1.3, 0.4]

// Which way the spotlight points into the room, while it is on the window.
export const spotlightAt = (clock: number): number | undefined => {
  const t = (((clock - PATROL.first) % PATROL.every) + PATROL.every) % PATROL.every
  return clock < PATROL.first || t >= PATROL.time ? undefined : SWEEP[0] + ((SWEEP[1] - SWEEP[0]) * t) / PATROL.time
}

const lit = (from: Vec, facing: number, to: Vec, w: Readonly<{ range: number; halfAngle: number }>): boolean =>
  distance(from, to) <= w.range && angleBetween(facing, angleTo(from, to)) <= w.halfAngle && lineOfSight(from, to, occluders)

export type Watcher = 'custodian' | 'patrol'
export const WATCHERS: Readonly<Record<Watcher, Readonly<{ who: string; line: string }>>> = { custodian: CUSTODIAN, patrol: PATROL }

// What there is to notice: where Lucy is, whether her flashlight is on in the map room, and whether the drawer is out.
export type Signs = Readonly<{ at: Vec; flashlight: boolean; drawerOut: boolean }>

// Who would catch her at this moment. With the map room's door pulled to nobody sees her in there, but her flashlight
// shows under it to the custodian close by; and he knows a drawer left out when his light is on it.
export const spotter = (clock: number, s: Signs): Watcher | undefined => {
  const him = custodianAt(clock)
  if (him && him.y === 0) {
    const sees = (p: Vec): boolean => lit(him.at, him.facing, p, CUSTODIAN)
    const underDoor = s.flashlight && distance(him.at, vec((MAP_DOOR[0] + MAP_DOOR[1]) / 2, D / 2)) <= CUSTODIAN.lightUnderDoor
    if (underDoor || (s.drawerOut && sees(vec(DRAWER_AT.x, SOUTH - 0.9))) || (!inMapRoom(s.at) && sees(s.at))) return 'custodian'
  }
  const beam = spotlightAt(clock)
  return beam !== undefined && !inMapRoom(s.at) && lit(WINDOW_AT, beam, s.at, PATROL) ? 'patrol' : undefined
}

// --- The search ---

export type Search = Readonly<{
  phase: Phase
  // Seconds into the search: the custodian and the patrol car go by it. It stops while a panel is open.
  clock: number
  aware: number
  caught?: Readonly<{ by: Watcher; t: number }>
  drawerOut: boolean
  // She has seen the folder: the book is what is left to look in.
  looked: boolean
  // Where she read, once she has. A link straight to the page has none: the story already knows.
  way?: Way
  // How far along the line she has read, while the page is open.
  page?: number
  // What a retry starts from: her desk, or a link's page already read.
  from: Phase
}>

const fresh = (from: Phase): Search => ({ phase: from, clock: 0, aware: 0, drawerOut: false, looked: from !== 'files', from })

export const restart = (s: Search): Search => fresh(s.from)

// The search, where the story is at it, read off its place and menu and never a scene id: at her desk where the menu
// asks where she reads, and over the page at the counter where it is only to be put back.
export const arrival = (s: State): Readonly<{ at: Vec; facing: number; search: Search }> | undefined => {
  if (place(s) !== 'landOffice') return undefined
  const notes = menu(s).options.map((o) => o.note)
  if (notes.includes(COUNTER_SPOT.note)) return { at: DESK_AT, facing: DESK_FACING, search: fresh('files') }
  if (notes.includes(LOCK_NOTE)) return { ...startOf('read'), search: { ...fresh('read'), page: 0 } }
  return undefined
}

export const startOf = (from: Phase): Readonly<{ at: Vec; facing: number }> =>
  from === 'files' ? { at: DESK_AT, facing: DESK_FACING } : { at: vec(COUNTER_SPOT.x, -0.15), facing: SOUTHWARD }

export const FILL = 0.5
export const DRAIN = 1.2
export const CAUGHT_TIME = 1.8

export const signsOf = (s: Search, at: Vec, holding: string | undefined): Signs => ({ at, flashlight: holding === MAP_SPOT.id, drawerOut: s.drawerOut })

// One frame after Lucy's step.
export const step = (s: Search, at: Vec, holding: string | undefined, dt: number): Search => {
  const clock = s.clock + dt
  const by = spotter(clock, signsOf(s, at, holding))
  const aware = Math.max(0, Math.min(1, s.aware + (by ? dt / FILL : -dt / DRAIN)))
  return { ...s, clock, aware, ...(by && aware >= 1 ? { caught: { by, t: 0 } } : {}) }
}

export const scold = (s: Search, by: Watcher, t: number, dt: number): Search | 'busted' => (t + dt >= CAUGHT_TIME ? 'busted' : { ...s, caught: { by, t: t + dt } })

// Which of the office's spots is there to use.
export const searchSpot = (s: Search | undefined, id: string): boolean => {
  if (!s) return false
  if (id === PUSH_SPOT.id) return s.drawerOut
  if (id === PULL_SPOT.id) return s.phase === 'files' && !s.looked
  if (id === TAKE_SPOT.id) return s.phase === 'files' && s.looked && !s.drawerOut
  if (id === COUNTER_SPOT.id || id === MAP_SPOT.id) return s.phase === 'book'
  if (id === RETURN_SPOT.id) return s.phase === 'read'
  return id === LOCK_SPOT.id && s.phase === 'back'
}

// A held spot's end. Locking up is the only one that sends anything: all of the search's notes, in the story's order.
export const held = (s: Search, id: string): Readonly<{ search: Search; send?: readonly string[] }> => {
  const way = WAY_AT[id]
  if (way) return { search: { ...s, phase: 'read', way, page: 0 } }
  if (id === PULL_SPOT.id) return { search: { ...s, drawerOut: true, looked: true } }
  if (id === PUSH_SPOT.id) return { search: { ...s, drawerOut: false } }
  if (id === TAKE_SPOT.id) return { search: { ...s, phase: 'book' } }
  if (id === RETURN_SPOT.id) return { search: { ...s, phase: 'back' } }
  if (id === LOCK_SPOT.id) return { search: s, send: s.way ? [s.way, LOCK_NOTE] : [LOCK_NOTE] }
  return { search: s }
}

export const DRAWER_LOOK = { title: 'The allotment drawer', text: "Your grandfather's number is on the tab. You open the folder flat under your hand. Nothing in it." } as const

// The page as she reads along it: the story's own text for the sign-out column, a paragraph at a time. The story is only
// asked what the page says; it moves on when she locks up.
export type Page = Readonly<{ title: string; text: string; last: boolean }>

export const pageOf = (story: State, s: Search): Page | undefined => {
  if (s.page === undefined) return undefined
  const m = menu(s.way ? send(story, s.way) : story)
  const lines = m.text.trim().split(/\n\s*\n/)
  return { title: m.title, text: lines.slice(0, s.page + 1).join('\n\n'), last: s.page >= lines.length - 1 }
}

// --- What the view shows ---

export type RecordsMark = 'drawerOut' | 'bookHome' | 'bookCounter' | 'bookMap' | 'mapShut' | 'mapOpen' | 'spotlight'

const MARKS: Readonly<Record<RecordsMark, (s: Search | undefined, at: Vec, holding?: string) => boolean>> = {
  drawerOut: (s) => s?.drawerOut === true,
  bookHome: (s) => s === undefined || s.phase === 'files' || s.phase === 'back',
  bookCounter: (s, at, holding) => (s?.page !== undefined && !inMapRoom(at)) || holding === COUNTER_SPOT.id,
  bookMap: (s, at, holding) => (s?.page !== undefined && inMapRoom(at)) || holding === MAP_SPOT.id,
  mapShut: (_, at) => inMapRoom(at),
  mapOpen: (_, at) => !inMapRoom(at),
  spotlight: (s) => s !== undefined && spotlightAt(s.clock) !== undefined,
}

export const isRecordsMark = (m: string): m is RecordsMark => m in MARKS
export const recordsShows = (m: RecordsMark, s: Search | undefined, at: Vec, holding?: string): boolean => MARKS[m](s, at, holding)

// The close-up while the page is open: over her shoulder, down on the book.
const over = (book: Vec, y: number): Shot => ({ eye: [book.x, y + 0.62, book.z - 0.3], at: [book.x, y, book.z + 0.01] })
export const COUNTER_SHOT = over(COUNTER_BOOK, COUNTER_TOP)
export const MAP_SHOT = over(MAP_BOOK, 0.95)

export const pageShot = (s: Search | undefined, at: Vec): Shot | undefined => (s?.page === undefined ? undefined : inMapRoom(at) ? MAP_SHOT : COUNTER_SHOT)
