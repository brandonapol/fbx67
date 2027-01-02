import type { State } from '../../text-game/src/types.ts'
import { menu, offers, place, send } from '../../text-game/src/story.ts'
import { missions } from '../../text-game/src/missions.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Interactable, Vec } from './world.ts'
import { distance, vec } from './world.ts'

// The hotel bar downtown in October (docs/acts/act2-missions.md, section 2; place `hotelBar`). Lucy asks at her table
// (kitchen.ts), where skipping it is a choice before Wade goes in. Bringing the guitar brings him here, to the corner he sets up in:
// he takes a stool, and each song is a short rhythm game. Playing is cover: while he keeps time nobody looks at him,
// and the closer he sits and the cleaner he plays, the more of Tolliver's back booth gets through, as fragments that
// fill in. A clam or a dead stop makes the booth go quiet a while; stopping dead next to it gets him stared at, and
// busted retries from the start of that song, which the story never hears of (Rule 4).
//
// Every word overheard is the story's: the quoted lines of the scene hearing most of it lands on,
// asked of the story without keeping the state. When the set is done the run sends the corner's note its hearing
// earned, read off the mission's endings: the sitClose of hearing most, or the sitFar of hearing pieces.
//
// Local x east, z south. The door is in the north wall; the bar runs down the west wall; Tolliver's back booth is an
// alcove in the southeast corner.

const W = 14
const D = 10
const DOOR = 1.2
const DOOR_X = -4

// Far enough in from the door that the camera's arm stands in the room, turned a little off the bar to the stools and
// the back of the room.
export const SPAWN = vec(DOOR_X, -3)
export const SPAWN_FACING = 0.4

// --- The booth, and the staging rule for the quiet man ---

// The alcove: its north partition runs from ALCOVE_X to the east wall, floor to ceiling, and the booth fills it from
// the quiet man's knees to the east wall. Tolliver sits against the east wall facing the room; the quiet man sits across
// from him, his back to the room, facing east into the alcove.
export const ALCOVE_X = 4.3
export const ALCOVE_Z = 2.8
export const TOLLIVER_AT = vec(6.4, 3.9)
export const QUIET_AT = vec(4.6, 3.9)
// East: he faces Tolliver and the alcove's back wall.
export const QUIET_FACING = Math.PI / 2

// Where his face could be seen from: in front of the plane through his head, the way he faces. That half of the room is
// the booth itself, solid from his knees to the wall (BOOTH), behind the partition (PARTITION) that reaches the
// ceiling. hotelBar.test.ts samples every point of the room and holds it to that.
export const BOOTH = { x: (QUIET_AT.x + W / 2) / 2, z: (ALCOVE_Z + D / 2) / 2, w: W / 2 - QUIET_AT.x, d: D / 2 - ALCOVE_Z }
export const PARTITION = { x: (ALCOVE_X + W / 2) / 2, z: ALCOVE_Z, w: W / 2 - ALCOVE_X, d: 0.16 }
export const CEILING = 3.0

// --- The stools, as data ---

export type SeatId = 'boothStool' | 'barStool' | 'doorStool'

export type Seat = Readonly<{ id: SeatId; at: Vec; facing: number }>

export const seats: readonly Seat[] = [
  // The stool by their booth, the quiet ones within arm's reach of the quiet man's back.
  { id: 'boothStool', at: vec(3.3, 4.1), facing: Math.PI },
  // A stool at the end of the bar, halfway down the room.
  { id: 'barStool', at: vec(-1.0, 1.6), facing: Math.PI / 2 },
  // By the door, playing what the room wants.
  { id: 'doorStool', at: vec(-2.4, -2.6), facing: Math.PI / 2 },
]

export const seatOf = (id: SeatId): Seat => seats.find((s) => s.id === id)!

export const SEAT_REACH = 1.2

export const stoolSpots: readonly Interactable[] = seats.map((s) => ({ id: s.id, x: s.at.x, z: s.at.z, r: SEAT_REACH, prompt: 'Sit and play' }))

export const isSeat = (id: string): id is SeatId => seats.some((s) => s.id === id)

// --- How far each voice carries ---

export type Who = 'tolliver' | 'quiet'

// Tolliver is loud and angry and carries across the room; the quiet man never raises his voice: only the stool by the
// booth hears him. Full within `full` metres of the speaker, nothing past `none`.
export const VOICES: Readonly<Record<Who, Readonly<{ at: Vec; full: number; none: number }>>> = {
  tolliver: { at: TOLLIVER_AT, full: 2, none: 14 },
  quiet: { at: QUIET_AT, full: 1.8, none: 2.6 },
}

export const carries = (who: Who, from: Vec): number => {
  const v = VOICES[who]
  return Math.max(0, Math.min(1, (v.none - distance(from, v.at)) / (v.none - v.full)))
}

// --- The rhythm ---

// A song: a bar's lead-in, then BEATS chords on the beat. A strum within WINDOW of a beat is clean; a beat let go by,
// or a strum off it, is a clam. Each song is a checkpoint; SONGS make the set.
export const BEAT = 0.8
export const LEAD = 1.6
export const BEATS = 16
export const WINDOW = 0.18
export const SONGS = 3
export const SONG_TIME = LEAD + BEATS * BEAT

// How the playing sounds, 0 to 1: it starts each song at START, rises on each clean chord and drops on a clam.
export const START = 0.6
export const CLEAN = 0.1
export const CLAM = 0.25
// Below COVER the room hears a man fumbling, not music, and the booth hears nothing worth hiding.
export const COVER = 0.5
// After a clam the booth goes quiet this long.
export const HUSH = 3
// How fast the booth's talk comes through at full cover and full carry: a whole set at the booth stool, played clean,
// fills both lines with some to spare.
export const LISTEN = 1.25 / (SONGS * BEATS * BEAT)
// Stopping dead by the booth: after STOP without a strum the stare builds, and fills in STARE.
export const STOP = 2 * BEAT
export const STARE = 1.5
// The stare's beat: Tolliver's look holds this long before the retry comes up.
export const CAUGHT_TIME = 1.8

export type Heard = Readonly<Record<Who, number>>

export type Song = Readonly<{ t: number; judged: number; groove: number; last: number; hush: number; stare: number }>

export type Checkpoint = Readonly<{ songs: number; heard: Heard; seat?: SeatId }>

export type Bar = Readonly<{
  seat?: SeatId
  // Songs played to the end.
  songs: number
  song?: Song
  heard: Heard
  // Seconds into the stare, once someone at the booth has turned.
  caught?: number
  checkpoint: Checkpoint
}>

const none: Heard = { tolliver: 0, quiet: 0 }

export const begin = (): Bar => ({ songs: 0, heard: none, checkpoint: { songs: 0, heard: none } })

// Retry from the last song's start: what was heard by then, on the stool he played it on.
export const restart = (bar: Bar): Bar => ({ seat: bar.checkpoint.seat, songs: bar.checkpoint.songs, heard: bar.checkpoint.heard, checkpoint: bar.checkpoint })

export const finished = (bar: Bar): boolean => bar.songs >= SONGS && !bar.song

// A stool is there to take between songs, before the set is done.
export const canSit = (bar: Bar | undefined): boolean => bar !== undefined && !bar.song && bar.caught === undefined && !finished(bar)

// Sitting down on a stool starts the next song; the checkpoint is its start.
export const sit = (bar: Bar, seat: SeatId): Bar =>
  canSit(bar) ? { ...bar, seat, song: { t: 0, judged: 0, groove: START, last: 0, hush: 0, stare: 0 }, checkpoint: { songs: bar.songs, heard: bar.heard, seat } } : bar

export const beatAt = (k: number): number => LEAD + k * BEAT

const clamp = (v: number): number => Math.max(0, Math.min(1, v))

const clam = (s: Song): Song => ({ ...s, groove: clamp(s.groove - CLAM), hush: HUSH })

// A strum: clean on a beat not yet played, a clam anywhere else.
export const strum = (bar: Bar): Bar => {
  const s = bar.song
  if (!s || bar.caught !== undefined) return bar
  const k = Math.round((s.t - LEAD) / BEAT)
  const on = k >= s.judged && k < BEATS && Math.abs(s.t - beatAt(k)) <= WINDOW
  const played = on ? { ...s, judged: k + 1, groove: clamp(s.groove + CLEAN) } : clam(s)
  return { ...bar, song: { ...played, last: s.t } }
}

// Stopped dead: no strum for STOP, once the lead-in is over.
const stopped = (s: Song): boolean => s.t - s.last > STOP && s.t > LEAD

// Where the song is, in seconds, while the guitar is heard: from the lead-in, for as long as Wade keeps playing.
export const strumming = (bar: Bar | undefined): number | undefined =>
  bar?.song && bar.caught === undefined && !stopped(bar.song) ? bar.song.t : undefined

// How much the guitar covers the room's voices, for the mixer (mixer.ts, coverGain): the playing, while a song is on.
export const cover = (bar: Bar | undefined): number => bar?.song?.groove ?? 0

// Whether stopping dead here gets Wade stared at: only within earshot of the quiet man.
const watched = (seat: SeatId | undefined): boolean => seat !== undefined && carries('quiet', seatOf(seat).at) > 0

// One frame of the song: beats let go by are clams, the booth's talk comes through under good cover, a dead stop by
// the booth builds the stare, and at the end of the song Wade sits with his guitar between songs.
export const step = (bar: Bar, dt: number): Bar => {
  const s0 = bar.song
  if (!s0 || bar.caught !== undefined || !bar.seat) return bar
  let s: Song = { ...s0, t: s0.t + dt, hush: Math.max(0, s0.hush - dt) }
  while (s.judged < BEATS && s.t > beatAt(s.judged) + WINDOW) s = { ...clam(s), judged: s.judged + 1 }
  const at = seatOf(bar.seat).at
  // He has to be playing: a chord within the last STOP, under good cover, with the booth not gone quiet.
  const listening = s.last > 0 && s.t - s.last <= STOP && s.groove >= COVER && s.hush <= 0
  const heard: Heard = listening
    ? { tolliver: clamp(bar.heard.tolliver + carries('tolliver', at) * s.groove * LISTEN * dt), quiet: clamp(bar.heard.quiet + carries('quiet', at) * s.groove * LISTEN * dt) }
    : bar.heard
  const stare = watched(bar.seat) && stopped(s) ? s.stare + dt / STARE : Math.max(0, s.stare - dt / STARE)
  if (stare >= 1) return { ...bar, heard, song: { ...s, stare: 1 }, caught: 0 }
  if (s.t >= SONG_TIME) return { ...bar, heard, songs: bar.songs + 1, song: undefined }
  return { ...bar, heard, song: { ...s, stare } }
}

// The stare runs; at its end the retry comes up.
export const stared = (bar: Bar, dt: number): Bar | 'busted' => {
  const at = (bar.caught ?? 0) + dt
  return at >= CAUGHT_TIME ? 'busted' : { ...bar, caught: at }
}

// Seconds until the next beat not yet played, for a player who keeps time (hotelBarBot.ts).
export const toNextBeat = (bar: Bar): number | undefined => {
  const s = bar.song
  return s && s.judged < BEATS ? beatAt(s.judged) - s.t : undefined
}

// --- What the story says, and what Wade hears of it ---

const ending = (label: 'most' | 'pieces') => missions.find((m) => m.id === 'theHotelBar')!.endings.find((e) => e.label === label)!

// The note only one ending applies, where the story offers it: at the corner, where Wade sits decides what he hears.
const own = (s: State, label: 'most' | 'pieces'): string | undefined => {
  const other = ending(label === 'most' ? 'pieces' : 'most').applies
  return ending(label).applies.find((n) => !other.includes(n) && offers(s, n))
}

// Setting up in the corner: the hotel bar, where the story asks the note that splits hearing most from pieces.
export const atSet = (s: State): boolean => place(s) === 'hotelBar' && own(s, 'most') !== undefined && own(s, 'pieces') !== undefined

// Heard most: every word of the quiet man's line. Anything less is pieces.
export const heardMost = (bar: Bar): boolean => bar.heard.quiet >= 1

// The note the set earned: the one its mission ending applies at the corner.
export const setNote = (s: State, bar: Bar): string => {
  const note = own(s, heardMost(bar) ? 'most' : 'pieces')
  if (!note) throw new Error(`${s.scene} offers none of the hotel bar's notes`)
  return note
}

// The booth's two lines, as the scene that hears most of it writes them: its quoted speech, Tolliver's first and the
// quiet man's after, asked of the story without keeping the state.
export const lines = (s: State): Readonly<Record<Who, string>> => {
  const most = own(s, 'most')
  if (!most) throw new Error(`${s.scene} is not where the hotel bar is heard`)
  const quoted = [...menu(send(s, most)).text.matchAll(/"([^"]+)"/g)].map((m) => m[1]!)
  if (quoted.length !== 2) throw new Error(`the hotel bar's heard scene quotes ${quoted.length} lines, not 2`)
  return { tolliver: quoted[0]!, quiet: quoted[1]! }
}

// A line as far as it has come through: its words in order up to the share heard, and an ellipsis for the rest.
export const fragment = (line: string, heard: number): string => {
  const words = line.split(/\s+/).filter(Boolean)
  const k = Math.floor(clamp(heard) * words.length + 1e-9)
  if (k === 0) return ''
  return k < words.length ? `${words.slice(0, k).join(' ')}...` : line
}

export type Overheard = Readonly<{ who: Who; at: Vec; text: string }>

// The subtitles over the booth: each voice's line as far as Wade has heard it, while there is any.
export const overheard = (s: State, bar: Bar | undefined): readonly Overheard[] => {
  if (!bar) return []
  const l = lines(s)
  return (['tolliver', 'quiet'] as const).flatMap((who) => {
    const text = fragment(l[who], bar.heard[who])
    return text ? [{ who, at: VOICES[who].at, text }] : []
  })
}

// --- The room ---

const FLOOR_Y = 0.02
const NORTH = -D / 2 + 0.1
const SOUTH = D / 2 - 0.1
const WEST = -W / 2 + 0.1
const EAST = W / 2 - 0.1

const panel = '#5e422e'
const plaster = '#9c8d74'
const mahogany = '#4a2b1d'
const mahoganyTop = '#3c2217'
const oak = '#5a422c'
const brass = '#b89444'
const oxblood = '#6b2c26'
const tungsten = '#ffb870'
const bulbGlow = '#ffe2a4'

const wall = (x: number, z: number, w: number, d: number, color = plaster): Prop => ({
  box: { x, z, w, d },
  h: CEILING,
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
  solid = false,
  roughness = 0.72,
  metalness?: number,
): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  roughness,
  ...(metalness !== undefined ? { metalness } : {}),
  ...(solid ? { solid } : {}),
})

const wainscot = (x: number, z: number, w: number, d: number, h = 1.15): Prop => ({
  box: { x, z, w, d },
  h,
  y: FLOOR_Y,
  color: panel,
  texture: 'textures/plank-siding-albedo.webp',
  tile: [Math.max(1, Math.round(Math.max(w, d) / 1.8)), 1],
  roughness: 0.84,
})

const chairRail = (x: number, z: number, w: number, d: number, y = 1.17): readonly Prop[] => [
  on(x, z, w, d, y, 0.05, oak, false, 0.62),
  on(x, z, w, d, y + 0.05, 0.018, brass, false, 0.38, 0.52),
]

// Cushioned barstool: turned oak pedestal, brass footrest ring, and oxblood leather seat (top = 0.62, non-solid).
const cushionedStool = (x: number, z: number): readonly Prop[] => [
  { ...on(x, z, 0.34, 0.34, FLOOR_Y, 0.03, '#3b281c', false, 0.7), shape: 'cylinder' },
  { ...on(x, z, 0.08, 0.08, FLOOR_Y + 0.03, 0.49, oak, false, 0.66), shape: 'cylinder' },
  { ...on(x, z, 0.3, 0.3, 0.22, 0.025, brass, false, 0.38, 0.5), shape: 'cylinder' },
  { ...on(x, z, 0.36, 0.36, 0.54, 0.08, oxblood, false, 0.56), shape: 'cylinder' },
]

// Lounge chair for seated patrons (non-solid, seat top = 0.46).
const loungeChair = (x: number, z: number, backDx: number, backDz: number): readonly Prop[] => [
  on(x, z, 0.44, 0.44, 0.41, 0.05, oxblood, false, 0.62),
  ...[[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].map(([dx, dz]) =>
    on(x + dx!, z + dz!, 0.045, 0.045, FLOOR_Y, 0.39, mahoganyTop, false, 0.68),
  ),
  on(
    x + backDx * 0.2,
    z + backDz * 0.2,
    backDx !== 0 ? 0.05 : 0.44,
    backDz !== 0 ? 0.05 : 0.44,
    0.46,
    0.44,
    mahogany,
    false,
    0.66,
  ),
]

// Warm brass table lamp resting on a 0.75 m tabletop.
const tableLamp = (x: number, z: number): readonly Prop[] => [
  { ...on(x, z, 0.14, 0.14, 0.75, 0.03, brass, false, 0.38, 0.55), shape: 'cylinder' },
  { ...on(x, z, 0.035, 0.035, 0.78, 0.2, brass, false, 0.38, 0.55), shape: 'cylinder' },
  {
    ...on(x, z, 0.22, 0.22, 0.96, 0.16, '#edd5a4', false, 0.68),
    shape: 'cone',
    glow: true,
    light: { color: tungsten, intensity: 0.72, range: 4.2, offsetY: 0.04 },
  },
]

// Low-key brass wall sconce with frosted warm shade and practical point light.
const wallSconce = (x: number, z: number, facing: 'south' | 'north' | 'west'): readonly Prop[] => {
  const dx = facing === 'west' ? -0.06 : 0
  const dz = facing === 'south' ? 0.06 : facing === 'north' ? -0.06 : 0
  return [
    on(x, z, facing === 'west' ? 0.03 : 0.12, facing === 'west' ? 0.12 : 0.03, 1.88, 0.18, brass, false, 0.38, 0.55),
    on(x + dx * 0.6, z + dz * 0.6, 0.04, 0.04, 1.94, 0.04, brass, false, 0.38, 0.55),
    {
      ...on(x + dx, z + dz, 0.12, 0.12, 1.98, 0.15, '#ffd89e', false, 0.58),
      shape: 'cylinder',
      glow: true,
      light: { color: '#ffb468', intensity: 0.65, range: 4.6, offsetY: 0.02 },
    },
  ]
}

// Framed period print (riverboat or dredge) hung flat on a wall.
const framedPrint = (
  x: number,
  z: number,
  along: 'x' | 'z',
  span: number,
  h: number,
  y: number,
  texture: string,
  faceDir: 1 | -1,
): readonly Prop[] => [
  on(x, z, along === 'x' ? span + 0.08 : 0.03, along === 'z' ? span + 0.08 : 0.03, y - 0.04, h + 0.08, mahoganyTop, false, 0.62),
  {
    ...on(
      x + (along === 'z' ? faceDir * 0.02 : 0),
      z + (along === 'x' ? faceDir * 0.02 : 0),
      along === 'x' ? span : 0.012,
      along === 'z' ? span : 0.012,
      y,
      h,
      '#e4ddd0',
      false,
      0.66,
    ),
    texture,
  },
]

// Brass ceiling pendant fixture over the bar and Tolliver's booth (y >= 2.34, clear of cutscene sightlines).
const barPendant = (x: number, z: number, intensity: number, range: number): readonly Prop[] => [
  { ...on(x, z, 0.03, 0.03, 2.52, 0.48, brass, false, 0.4, 0.52), shape: 'cylinder' },
  { ...on(x, z, 0.34, 0.34, 2.38, 0.16, '#384a3c', false, 0.48), shape: 'cone' },
  {
    ...on(x, z, 0.14, 0.14, 2.34, 0.07, bulbGlow, false, 0.5),
    shape: 'cylinder',
    glow: true,
    light: { color: tungsten, intensity, range, offsetY: -0.14 },
  },
]

const bottleColors = ['#6e4424', '#3f5734', '#563424', '#b8b29c', '#4b3b28']

const props: readonly Prop[] = [
  // PBR wood plank floor.
  {
    box: { x: 0, z: 0, w: W - 0.2, d: D - 0.2 },
    h: FLOOR_Y,
    color: '#7a6048',
    texture: 'textures/wood-floor-albedo.webp',
    tile: [5, 4],
    roughness: 0.78,
    flat: true,
  },
  // Perimeter walls (north door gap at DOOR_X = -4, DOOR = 1.2).
  wall((-W / 2 + DOOR_X - DOOR / 2) / 2, -D / 2, DOOR_X - DOOR / 2 + W / 2, 0.2),
  wall((W / 2 + DOOR_X + DOOR / 2) / 2, -D / 2, W / 2 - DOOR_X - DOOR / 2, 0.2),
  wall(0, D / 2, W, 0.2),
  wall(-W / 2, 0, 0.2, D),
  wall(W / 2, 0, 0.2, D),
  // Dark wainscot paneling + oak/brass chair rail on all four walls.
  wainscot(-5.75, NORTH + 0.02, 2.3, 0.04),
  ...chairRail(-5.75, NORTH + 0.025, 2.3, 0.05),
  wainscot(-1.05, NORTH + 0.02, 4.7, 0.04),
  ...chairRail(-1.05, NORTH + 0.025, 4.7, 0.05),
  wainscot(2.5, NORTH + 0.02, 2.4, 0.04, 0.86),
  wainscot(5.3, NORTH + 0.02, 3.2, 0.04),
  ...chairRail(5.3, NORTH + 0.025, 3.2, 0.05),
  wainscot(0, SOUTH - 0.02, W - 0.24, 0.04),
  ...chairRail(0, SOUTH - 0.025, W - 0.24, 0.05),
  wainscot(WEST + 0.02, 0, 0.04, D - 0.24),
  ...chairRail(WEST + 0.025, 0, 0.05, D - 0.24),
  wainscot(EAST - 0.02, 0, 0.04, D - 0.24),
  ...chairRail(EAST - 0.025, 0, 0.05, D - 0.24),
  // Oak door casing around the Second Avenue entry.
  on(DOOR_X - DOOR / 2 - 0.04, NORTH + 0.02, 0.08, 0.08, FLOOR_Y, 2.2, mahoganyTop, false, 0.66),
  on(DOOR_X + DOOR / 2 + 0.04, NORTH + 0.02, 0.08, 0.08, FLOOR_Y, 2.2, mahoganyTop, false, 0.66),
  on(DOOR_X, NORTH + 0.02, DOOR + 0.16, 0.08, 2.2, 0.1, mahoganyTop, false, 0.66),
  // Second Avenue through the door.
  { box: { x: DOOR_X, z: -D / 2 - 0.6, w: DOOR + 0.6, d: 0.6 }, h: 0.02, color: '#5c5c58', roughness: 0.9, flat: true },
  // Mahogany bar counter, satin top, brass footrail & brackets, taps, and till along the west wall.
  {
    box: { x: -5.2, z: 0.5, w: 0.76, d: 6.5 },
    h: 1.08,
    y: 0,
    color: mahogany,
    texture: 'textures/plank-siding-albedo.webp',
    tile: [1, 3],
    roughness: 0.72,
    solid: true,
  },
  on(-5.18, 0.5, 0.86, 6.6, 1.08, 0.05, mahoganyTop, false, 0.42),
  { ...on(-4.72, 0.5, 0.045, 6.4, 0.2, 0.045, brass, false, 0.38, 0.5), shape: 'box' },
  ...[-2.4, -0.8, 0.8, 2.4, 3.5].map((z) => on(-4.79, z, 0.12, 0.03, 0.2, 0.03, brass, false, 0.38, 0.5)),
  // Brass draft taps & vintage till on the bar top.
  ...[-1.15, -0.95].map((z) => ({ ...on(-5.32, z, 0.055, 0.055, 1.13, 0.26, brass, false, 0.38, 0.55), shape: 'cylinder' as const })),
  on(-5.35, -2.15, 0.34, 0.42, 1.13, 0.28, '#8a7244', false, 0.42, 0.52),
  // Backbar cabinet, bottle shelf, framed mirror, and muted glass bottles.
  on(-6.6, 0.5, 0.5, 6.5, 0, 0.95, mahogany, true, 0.68),
  on(-6.58, 0.5, 0.54, 6.54, 0.95, 0.04, mahoganyTop, false, 0.48),
  on(-6.7, 0.5, 0.24, 4.2, 1.38, 0.04, mahoganyTop, false, 0.58),
  on(-6.84, 0.5, 0.04, 4.28, 1.24, 1.12, mahoganyTop, false, 0.58),
  on(-6.81, 0.5, 0.025, 4.08, 1.3, 1.0, '#9aa6ac', false, 0.35, 0.48),
  ...Array.from({ length: 12 }, (_, i): Prop => ({
    ...on(-6.6, -2.2 + i * 0.48, 0.1, 0.1, 0.99, 0.26 + (i % 3) * 0.04, bottleColors[i % bottleColors.length]!, false, 0.38),
    shape: 'cylinder',
  })),
  ...Array.from({ length: 8 }, (_, i): Prop => ({
    ...on(-6.68, -1.2 + i * 0.48, 0.09, 0.09, 1.42, 0.24 + (i % 2) * 0.05, bottleColors[(i + 2) % bottleColors.length]!, false, 0.38),
    shape: 'cylinder',
  })),
  // Cushioned barstools along the bar (non-solid; includes the bush pilot's seat at -4.4, -0.4).
  ...[-1.6, -0.4, 0.8, 2.0].flatMap((z) => cushionedStool(-4.4, z)),
  // Lounge tables: the contractors' by the window, the professors' chessboard table, each with a warm brass table lamp.
  on(1.2, -2.6, 1.0, 1.0, 0.7, 0.05, mahoganyTop, true, 0.48),
  { ...on(1.2, -2.6, 0.14, 0.14, FLOOR_Y, 0.68, mahogany, false, 0.66), shape: 'cylinder' },
  { ...on(1.2, -2.6, 0.48, 0.48, FLOOR_Y, 0.04, mahoganyTop, false, 0.66), shape: 'cylinder' },
  ...tableLamp(1.48, -2.32),
  ...[[0.98, -2.75], [1.45, -2.78]].map(([x, z]) => ({ ...on(x!, z!, 0.07, 0.07, 0.75, 0.11, '#c8b282', false, 0.38), shape: 'cylinder' as const })),
  ...loungeChair(1.2, -3.5, 0, -1),
  ...loungeChair(2.1, -2.6, 1, 0),
  on(-0.6, 3.6, 0.9, 0.9, 0.7, 0.05, mahoganyTop, true, 0.48),
  { ...on(-0.6, 3.6, 0.14, 0.14, FLOOR_Y, 0.68, mahogany, false, 0.66), shape: 'cylinder' },
  { ...on(-0.6, 3.6, 0.44, 0.44, FLOOR_Y, 0.04, mahoganyTop, false, 0.66), shape: 'cylinder' },
  on(-0.55, 3.62, 0.44, 0.44, 0.75, 0.015, mahoganyTop, false, 0.62),
  on(-0.55, 3.62, 0.38, 0.38, 0.765, 0.01, '#d8d2c0', false, 0.74),
  ...tableLamp(-0.88, 3.32),
  ...loungeChair(-1.45, 3.6, -1, 0),
  ...loungeChair(0.25, 3.6, 1, 0),
  // The window on Second Avenue, with oak frame, sill, and mullions.
  on(2.5, NORTH + 0.03, 2.52, 0.1, 0.86, 0.05, mahoganyTop, false, 0.64),
  on(2.5, NORTH + 0.03, 2.52, 0.08, 2.2, 0.06, mahoganyTop, false, 0.64),
  on(1.28, NORTH + 0.03, 0.06, 0.08, 0.9, 1.3, mahoganyTop, false, 0.64),
  on(3.72, NORTH + 0.03, 0.06, 0.08, 0.9, 1.3, mahoganyTop, false, 0.64),
  on(2.5, NORTH + 0.04, 0.04, 0.04, 0.9, 1.3, mahoganyTop, false, 0.64),
  on(2.5, NORTH + 0.04, 2.4, 0.04, 1.55, 0.04, mahoganyTop, false, 0.64),
  { box: { x: 2.5, z: -D / 2 + 0.12, w: 2.4, d: 0.06 }, h: 1.3, y: 0.9, color: '#c9d2da', roughness: 0.42, glow: true },
  // Framed riverboat and dredge prints on the north, south, and east walls.
  ...framedPrint(-1.2, NORTH + 0.025, 'x', 0.72, 0.52, 1.56, 'textures/silver-pan-riverboat.webp', 1),
  ...framedPrint(-2.8, SOUTH - 0.025, 'x', 0.72, 0.52, 1.56, 'textures/silver-pan-dredge.webp', -1),
  ...framedPrint(1.2, SOUTH - 0.025, 'x', 0.72, 0.52, 1.56, 'textures/silver-pan-riverboat.webp', -1),
  ...framedPrint(EAST - 0.025, -1.4, 'z', 0.72, 0.52, 1.56, 'textures/silver-pan-dredge.webp', -1),
  ...framedPrint(EAST - 0.025, 0.8, 'z', 0.72, 0.52, 1.56, 'textures/silver-pan-riverboat.webp', -1),
  // Warm low-key brass wall sconces.
  ...wallSconce(0.1, NORTH + 0.02, 'south'),
  ...wallSconce(EAST - 0.02, -0.3, 'west'),
  ...wallSconce(-0.8, SOUTH - 0.02, 'north'),
  // Tolliver's back booth: the partition to the ceiling, and the booth filling the alcove, its table between the two men.
  {
    box: PARTITION,
    h: CEILING,
    color: panel,
    texture: 'textures/plank-siding-albedo.webp',
    tile: [2, 2],
    roughness: 0.84,
    solid: true,
    occludes: true,
  },
  { box: BOOTH, h: 0.46, color: mahogany, roughness: 0.68, solid: true },
  // Cushioned booth benches under the quiet man and Tolliver (top = 0.50 < TABLE_TOP so seatAt() grounds both cleanly).
  on(4.65, 3.9, 0.52, 1.9, 0.46, 0.04, '#5a3b2e', false, 0.78),
  on(6.45, 3.9, 0.52, 1.9, 0.46, 0.04, '#5a3b2e', false, 0.78),
  // Booth table pedestal, tabletop, and two whiskey glasses resting on the table between the two men.
  on(5.5, 3.9, 0.22, 0.7, 0.46, 0.29, mahogany, false, 0.66),
  on(5.5, 3.9, 0.9, 1.2, 0.75, 0.025, mahoganyTop, false, 0.46),
  ...[[5.25, 3.78], [5.75, 4.02]].map(([x, z]) => ({ ...on(x!, z!, 0.09, 0.09, 0.775, 0.13, '#c8b88a', false, 0.38), shape: 'cylinder' as const })),
  // Practical brass pendants over the booth and the bar.
  ...barPendant(5.5, 3.9, 1.05, 5.2),
  ...barPendant(-5.2, -1.5, 1.05, 5.4),
  ...barPendant(-5.2, 2.5, 1.05, 5.4),
  // Wade's playable corner/bar/door stools.
  ...seats.flatMap((s) => cushionedStool(s.at.x, s.at.z)),
]

// The two at the booth, and the room around them: the bartender, the waitress, the gray-haired bush pilot at the bar,
// the contractors waiting out freeze-up and the two professors over their chessboard. Gray boxes.
const figures: readonly Figure[] = [
  { id: 'tolliver', at: TOLLIVER_AT, facing: -Math.PI / 2, coat: '#3a3a40', skin: '#c49a7a', hair: '#8a8a86', height: 1.78, activity: 'sit' },
  { id: 'quietMan', at: QUIET_AT, facing: QUIET_FACING, coat: '#5a5a5e', skin: '#c49a7a', hair: '#2a2620', height: 1.76, activity: 'sit' },
  { id: 'bartender', at: vec(-6.0, -1.0), facing: Math.PI / 2, coat: '#d8d4c8', skin: '#c49a7a', hair: '#3a2e24', height: 1.74 },
  { id: 'waitress', at: vec(2.2, 0.4), facing: Math.PI, coat: '#6a3b33', skin: '#c49a7a', hair: '#7a5a3a', height: 1.62 },
  { id: 'bushPilot', at: vec(-4.4, -0.4), facing: -Math.PI / 2, coat: '#5a4a32', skin: '#c49a7a', hair: '#b0aca4', height: 1.75, activity: 'sitDrink' },
  { id: 'contractorA', at: vec(1.2, -3.5), facing: 0, coat: '#4a5a6a', skin: '#c49a7a', hair: '#3a2e24', height: 1.8, activity: 'sitDrink' },
  { id: 'contractorB', at: vec(2.1, -2.6), facing: -Math.PI / 2, coat: '#6a5a3a', skin: '#c49a7a', hair: '#1e1a17', height: 1.78, activity: 'sitDrink' },
  { id: 'professorA', at: vec(-1.45, 3.6), facing: Math.PI / 2, coat: '#5a4a4a', skin: '#c49a7a', hair: '#9a9690', height: 1.72, activity: 'sit' },
  { id: 'professorB', at: vec(0.25, 3.6), facing: -Math.PI / 2, coat: '#3e4a3a', skin: '#c49a7a', hair: '#5a4a3a', height: 1.7, activity: 'sit' },
]

export const hotelBar: Space = {
  id: 'hotelBar',
  act: 'Act 2: Freeze-up',
  place: 'hotelBar',
  name: 'The hotel bar',
  interior: true,
  size: { w: W, d: D },
  ground: '#4a3a2c',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props,
  figures,
  spots: stoolSpots,
}

// The run starts where the story is setting up in the corner; any later hotel bar scene (a link straight to what he
// heard) has no run and opens its menu.
export const arrival = (s: State): Bar | undefined => (atSet(s) ? begin() : undefined)

// A stool is there to use only while the set is on.
export const barSpot = (s: State, bar: Bar | undefined, id: string): boolean => isSeat(id) && atSet(s) && canSit(bar)
