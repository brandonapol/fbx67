import type { Clock, Place, SceneId, State } from '../../text-game/src/types.ts'
import type { Season, Weather } from '../../text-game/src/story.ts'
import { clock, place, season, weather } from '../../text-game/src/story.ts'
import { replay } from '../../text-game/src/engine.ts'
import { seasonOn } from '../../text-game/src/queries.ts'
import { initialState } from '../../text-game/src/state.ts'
import { sceneIds, sceneIndex } from '../../text-game/src/sceneIds.ts'
import type { Space, SpaceId } from './levels.ts'
import { sunAt } from './sun.ts'
import { LAMP_AT, LAMP_HEAD } from './highwater.ts'
import { LAMP_HEAD as LINE_HEAD, LINE_LAMP } from './searchEli.ts'
import { LAMP_AT as OFFICE_LAMP, LAMP_HEAD as OFFICE_HEAD } from './confession.ts'
import { LAMP_AT as CUSHMAN_LAMP, LAMP_HEAD as CUSHMAN_HEAD } from './rashNight.ts'
import { LAMP_AT as STOP_LAMP, LAMP_HEAD as STOP_HEAD } from './officerStop.ts'
import { ASHBY_BOOTH_AT, COURTHOUSE_LAMP, COURTHOUSE_LAMP_HEAD, HOTEL_PENDANT_Y, TOWN_LAMP, TOWN_LAMP_HEAD } from './act4Town.ts'
import { LOT_LAMP_AT, LOT_LAMP_HEAD } from './winterHospital.ts'

// Light, sky, fog and grade per space, season and moral weather, from docs/art/README.md ("Light", "Summer, the
// Prologue" and "Moral weather"). Pure data: render.ts applies it, and lighting.test.ts holds it to the art rules.

// The three moral-weather bands of design.md, keyed by the story's weather. The Prologue (summer) is not banded.
export type Band = 'alpenglow' | 'blueHour' | 'sodium'

export const bandOf: Readonly<Record<Weather, Band>> = { clear: 'alpenglow', dusk: 'blueHour', night: 'sodium' }

// The grade: PlayCanvas CameraFrame's grading, applied in HDR before tonemapping (brightness is an exposure multiplier,
// 1 leaves the frame alone; tint multiplies), and the vignette's strength.
export type Grade = Readonly<{ brightness: number; contrast: number; saturation: number; tint: string; vignette: number }>

export type Sky = Readonly<{ zenith: string; horizon: string; sunward: string }>

// halo: the diameter in meters of the glow a lamp throws into haze, when the air holds enough to show one.
export type Lamp = Readonly<{
  color: string
  intensity: number
  range: number
  at: readonly [number, number, number]
  halo?: number
}>

// The story's seasons the engine has light for: all of them (season(state) in text-game/src/story.ts).
export type LitSeason = Season

export type Lighting = Readonly<{
  grade: Band | 'summer'
  sky: Sky
  ambient: string
  sun: string
  sunIntensity: number
  // Compass degrees: azimuth clockwise from north (world -z; x is east), elevation above the horizon.
  sunAzimuth: number
  sunElevation: number
  // False when the band's key is not the sun ("sun none" in the band table): the directional light is then a soft
  // sky fill with no shadows, and the sky has no glow toward it.
  sunUp: boolean
  fog: string
  fogStart: number
  fogEnd: number
  lamp?: Lamp
  rain: boolean
  // Deep winter outdoors: breath shows as fog at every exhale, and snow lies on roofs and spruce boughs.
  breath: boolean
  snowLoad: boolean
  // A multiplier on the grade's brightness: below 1 outdoors under the high summer sun, which the summer grade (made
  // for the low midnight sun) would otherwise blow out; 1 when unset. The ambient fill is exposed down only to the
  // power 0.37 (render.ts, applyLighting).
  exposure?: number
}>

export const grades: Readonly<Record<Lighting['grade'], Grade>> = {
  // Muted and grounded: warmth comes from the light, so the grade only pulls saturation down a touch.
  summer: { brightness: 1.3, contrast: 1.06, saturation: 0.78, tint: '#fff8f0', vignette: 0.25 },
  // Clean: rose-gold, lifted and soft.
  alpenglow: { brightness: 1.05, contrast: 0.98, saturation: 0.95, tint: '#fff0ea', vignette: 0.2 },
  // Strained: cold and flattened.
  blueHour: { brightness: 1, contrast: 1, saturation: 0.72, tint: '#dde6ff', vignette: 0.35 },
  // Danger: sodium amber, crushed and close.
  sodium: { brightness: 0.7, contrast: 1, saturation: 0.55, tint: '#ffe8cc', vignette: 0.4 },
}

// The Prologue, July at 11 pm: the sun north-northwest, its disc just up (the stated cheat in docs/art/README.md).
// With a story clock the sun is the real one (sun.ts); these are the sun's place when a scene has no clock.
const summer: Lighting = {
  grade: 'summer',
  sky: { zenith: '#8592b4', horizon: '#7d8fb8', sunward: '#f3b98a' },
  ambient: '#a09cae',
  sun: '#ffc48a',
  sunIntensity: 2.4,
  sunAzimuth: 340,
  sunElevation: 3,
  sunUp: true,
  fog: '#c4aa9a',
  fogStart: 30,
  fogEnd: 220,
  rain: false,
  breath: false,
  snowLoad: false,
}

// docs/art/README.md, "Band by season": each cell's sun (absent where the cell says "sun none") and fog range in
// meters. This is the table's one copy in code; lighting.test.ts reads the README and holds these rows to it..
export type Arc = Readonly<{ elevation: readonly [number, number]; azimuth: readonly [number, number] }>
export type Cell = Readonly<{ sun?: Arc; fog: readonly [number, number] }>
export type BandedSeason = Exclude<LitSeason, 'summer'>

export const bandBySeason: Readonly<Record<BandedSeason, Readonly<Record<Band, Cell>>>> = {
  // Act 1, flood (Aug 1967, overcast): overcast daylight, overcast dusk with streetlights, night in rain.
  flood: { alpenglow: { fog: [10, 120] }, blueHour: { fog: [8, 80] }, sodium: { fog: [4, 40] } },
  // Act 2, fall (Sep-Nov, freeze-up): alpenglow under a low southern sun, blue hour, sodium lamps in frost haze.
  freezeup: {
    alpenglow: { sun: { elevation: [0, 12], azimuth: [160, 230] }, fog: [60, 240] },
    blueHour: { fog: [30, 160] },
    sodium: { fog: [15, 100] },
  },
  // Act 3, winter (Dec-Feb): alpenglow under a sun that barely clears the hills, blue hour, sodium in ice fog.
  winter: {
    alpenglow: { sun: { elevation: [0, 12], azimuth: [160, 220] }, fog: [60, 240] },
    blueHour: { fog: [30, 160] },
    sodium: { fog: [6, 70] },
  },
  // Act 4, breakup (spring 1968): a clear spring sun well above winter's, blue hour, sodium lamps in river mist.
  breakup: {
    alpenglow: { sun: { elevation: [15, 40], azimuth: [150, 250] }, fog: [80, 240] },
    blueHour: { fog: [30, 160] },
    sodium: { fog: [10, 80] },
  },
}

// Each band's palette, the same in every banded season: sky, ambient, the key's color and strength, and the haze.
// Breakup's row reuses these provisional values, as docs/art/README.md says it does until #54 (the alpenglow resample,
// blocked on a photo) retunes them: no breakup-only color exists yet, and the grey-brown snowmelt is not in them.
// Where the cell has no sun the directional light is a soft overhead sky fill, so its place is fixed.
type Palette = Omit<Lighting, 'grade' | 'sunUp' | 'fogStart' | 'fogEnd' | 'lamp' | 'rain' | 'breath' | 'snowLoad'>
const SKY_FILL = { sunAzimuth: 200, sunElevation: 55 } as const

const palette: Readonly<Record<Band, Palette>> = {
  alpenglow: {
    sky: { zenith: '#7f8fb5', horizon: '#f2b8a8', sunward: '#f2b8a8' },
    ambient: '#9aa5c4',
    sun: '#ffc7a6',
    sunIntensity: 0.7,
    ...SKY_FILL,
    fog: '#e7c4c0',
  },
  blueHour: {
    sky: { zenith: '#2f3d6b', horizon: '#6d7fae', sunward: '#6d7fae' },
    ambient: '#9aa6d0',
    sun: '#8b9ac4',
    sunIntensity: 0.35,
    ...SKY_FILL,
    fog: '#4f5f8a',
  },
  sodium: {
    sky: { zenith: '#1a1a20', horizon: '#3a3026', sunward: '#3a3026' },
    ambient: '#a8947a',
    sun: '#8a6f50',
    sunIntensity: 0.15,
    ...SKY_FILL,
    fog: '#6b5a44',
  },
}

// What the air does in each banded season: rain in the flood; breath and snow load in deep winter. Freeze-up's ice and
// first snow are on the ground, in the town's layer (freezeup.ts), not in the air.
const AIR: Readonly<Record<BandedSeason, Pick<Lighting, 'rain' | 'breath' | 'snowLoad'>>> = {
  flood: { rain: true, breath: false, snowLoad: false },
  freezeup: { rain: false, breath: false, snowLoad: false },
  winter: { rain: false, breath: true, snowLoad: true },
  // March to May: the cold has broken, so no breath fog and no snow load; the melt is on the ground, not in the air.
  breakup: { rain: false, breath: false, snowLoad: false },
}

// The band's key where it is not the sun: streetlights at blue hour, sodium lamps at danger.
const streetKey: Readonly<Record<Band, Pick<Lamp, 'color' | 'intensity'> | undefined>> = {
  alpenglow: undefined,
  blueHour: { color: '#ffd9a0', intensity: 1.8 },
  sodium: { color: '#ff9a3c', intensity: 2.6 },
}
const STREETLIGHT_RANGE = 16

// The one streetlight each street space has today, at its lamp head: across Third from Owen's door, by the line,
// past the officer's cruiser on Second, by the alley on Cushman, and at the base's gate.
const streetlight: Readonly<Partial<Record<SpaceId, Lamp['at']>>> = {
  flood: [LAMP_AT.x, LAMP_HEAD - 0.15, LAMP_AT.z],
  line: [LINE_LAMP.x, LINE_HEAD - 0.15, LINE_LAMP.z],
  street: [STOP_LAMP.x, STOP_HEAD - 0.15, STOP_LAMP.z - 0.5],
  tollivers: [OFFICE_LAMP.x, OFFICE_HEAD - 0.15, OFFICE_LAMP.z],
  hospitalLot: [LOT_LAMP_AT.x - 0.4, LOT_LAMP_HEAD - 0.15, LOT_LAMP_AT.z],
  breakupTown: [TOWN_LAMP.x, TOWN_LAMP_HEAD - 0.15, TOWN_LAMP.z],
  courthouse: [COURTHOUSE_LAMP.x, COURTHOUSE_LAMP_HEAD - 0.15, COURTHOUSE_LAMP.z],
  cushman: [CUSHMAN_LAMP.x - 0.4, CUSHMAN_HEAD - 0.15, CUSHMAN_LAMP.z],
  // The floodlight on the gate shack's roof (eielson.ts).
  rashBarracks: [0, 3.9, 0],
}

// The spaces played only in the middle of a December night (confession.ts): the clean band has no sun to give them, so
// it is the blue hour there.
const afterDark: readonly SpaceId[] = ['tollivers', 'barracks']

// Interiors are lit by their practicals: bulbs at about 2700 K (#ffb877) and the window, with warm bounce in the shade.
const indoorLamp: Readonly<Partial<Record<SpaceId, Lamp>>> = {
  bar: { color: '#ffb877', intensity: 2.2, range: 14, at: [0, 2.6, 0] },
  // The Silver Pan in Act 1: the same bulbs over the same room, the Saturday after the water.
  pan: { color: '#ffb877', intensity: 2.2, range: 14, at: [0, 2.6, 0] },
  boarding: { color: '#ffb877', intensity: 2.0, range: 12, at: [-2.5, 2.6, 2.5] },
  room: { color: '#ffd29a', intensity: 1.8, range: 8, at: [1.2, 2.2, -1.2] },
  // The jail: caged bulbs over the cell and the desk, and the desk lamp.
  jail: { color: '#ffd29a', intensity: 1.8, range: 12, at: [0, 2.6, 0] },
  // The help tent at night: two lanterns on the uprights.
  helpTent: { color: '#ffc27a', intensity: 1.6, range: 11, at: [0, 2.2, 0] },
  // The land office: the power is off after the water, so only the gray morning through the door and window off Second.
  office: { color: '#cfd6dc', intensity: 1.5, range: 13, at: [0.5, 2.6, -3.5] },
  // The land office after hours (recordsSearch.ts): the lights off, the streetlight through the front window.
  records: { color: '#ffb066', intensity: 0.8, range: 8, at: [2.6, 1.9, -3.2] },
  // The land office in November, the power back (actTransitions.ts).
  letGo: { color: '#ffd9a0', intensity: 1.9, range: 13, at: [0, 2.6, 2.0] },
  // Lucy's kitchen: the bulb over her table.
  kitchen: { color: '#ffb877', intensity: 1.8, range: 9, at: [0.6, 2.3, 0.6] },
  // The same bulb the night she brings Wade in out of the cold, and the light over Barnette's desk (confession.ts).
  winterKitchen: { color: '#ffb877', intensity: 1.8, range: 9, at: [0.6, 2.3, 0.6] },
  post: { color: '#e8e4d2', intensity: 1.7, range: 10, at: [0, 2.5, -0.4] },
  // The Silver Pan in November: the same bulbs, over Curly's booth (bushStrip.ts).
  steak: { color: '#ffb877', intensity: 2.2, range: 14, at: [0, 2.6, 0] },
  // The café: the lamps over Dottie's counter.
  cafe: { color: '#ffcf8a', intensity: 1.9, range: 12, at: [-0.7, 2.4, 2.0] },
  // Curly's hangar at Phillips Field: one bare bulb over the workbench in the cold (curlysHangar.ts).
  curlysHangar: { color: '#ffd9a8', intensity: 1.9, range: 12, at: [0, 2.8, -2.5] },
  // The community hall: the bulbs over the chairs.
  hall: { color: '#ffb877', intensity: 2.0, range: 14, at: [-1.0, 2.6, 0] },
  // The hotel dining room in Act 4: the pendant hung low over Ashby's booth, so the light falls off from their table.
  hotelLunch: { color: '#ffd29a', intensity: 1.9, range: 14, at: [ASHBY_BOOTH_AT.x, HOTEL_PENDANT_Y - 0.05, ASHBY_BOOTH_AT.z] },
  // St. Joseph's ward in winter: the ceiling lamps over the beds.
  hospital: { color: '#ffe4c4', intensity: 1.9, range: 13, at: [0, 2.7, 0] },
  // The munitions bunker: its one bulb.
  igloo: { color: '#ffd29a', intensity: 1.6, range: 10, at: [0, 2.5, 0] },
  story: { color: '#8a93a6', intensity: 0.6, range: 10, at: [0, 3, 0] },
}

// Indoor fog is smoke in lamplight: warm and dark, never the sky's haze.
// Indoors fog veils the far wall of a 12 m room 10-20% (docs/art/README.md, Summer: start 2 m, end 60 m).
// No rain falls indoors, whatever the season outside.
const INDOOR = {
  fogStart: 2,
  fogEnd: 60,
  fog: '#4a3a2e',
  ambient: '#a49482',
  sunIntensity: summer.sunIntensity * 0.5,
  exposure: 1,
  rain: false,
  breath: false,
  snowLoad: false,
} as const

// The midnight-sun cheat (docs/art/README.md, Light): the Prologue text keeps the sun up at eleven, so while the real
// sun is below this elevation the disc is held here, in the north-northwest arc the rule gives for 11 pm.
export const MIDNIGHT_SUN = { elevation: 3, azimuth: [330, 350] } as const

// The winter clean band's sun (the Act 3 row). Without a clock the clean band's disc (fall's or winter's) sits a
// little east of south, a few degrees up, as it does near noon in late December; both rows' arcs hold it.
export const WINTER_SUN: Arc = bandBySeason.winter.alpenglow.sun!
const WINTER_NOON = { sunAzimuth: 185, sunElevation: 2 } as const
const WINTER_SUN_INTENSITY = 1.4
// Breakup's clean-band disc without a clock: due south at noon, a little under the row's midpoint, as the noon sun
// passes 20 degrees by mid-March and nears 40 by early May. Its intensity is winter's, the one provisional value.
const BREAKUP_NOON = { sunAzimuth: 185, sunElevation: 25 } as const

// In ice fog each sodium lamp reads as a halo about 4 m across.
export const ICE_FOG_HALO = 4

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v))

// The summer sun at a clock: the real sun when it is above the cheat's disc, else the cheat. Azimuths are compared
// as signed degrees around north, so 8 degrees past north clamps to 350, not 330.
export const summerSun = (at: Clock): Pick<Lighting, 'sunAzimuth' | 'sunElevation'> => {
  const real = sunAt(at)
  if (real.elevation >= MIDNIGHT_SUN.elevation) return { sunAzimuth: real.azimuth, sunElevation: real.elevation }
  const signed = real.azimuth > 180 ? real.azimuth - 360 : real.azimuth
  const [lo, hi] = MIDNIGHT_SUN.azimuth
  return { sunAzimuth: clamp(signed, lo - 360, hi - 360) + 360, sunElevation: MIDNIGHT_SUN.elevation }
}

// The summer grade is set for a sun a few degrees up; as the sun climbs past LOW_SUN the frame is exposed down, to about
// 0.3 at the camp's 10 am sun (about 42 degrees), so a morning keeps the targets' grade (docs/art/README.md).
const LOW_SUN = 10

export const summerExposure = (elevation: number): number => {
  const rad = (d: number): number => (d * Math.PI) / 180
  return 1 / (1 + 4.6 * Math.max(0, Math.sin(rad(elevation)) - Math.sin(rad(LOW_SUN))))
}

// The sun at a clock held inside a cell's arc.
const heldSun = (arc: Arc, at: Clock): Pick<Lighting, 'sunAzimuth' | 'sunElevation'> => {
  const real = sunAt(at)
  return { sunAzimuth: clamp(real.azimuth, ...arc.azimuth), sunElevation: clamp(real.elevation, ...arc.elevation) }
}

export const winterSun = (at: Clock): Pick<Lighting, 'sunAzimuth' | 'sunElevation'> => heldSun(WINTER_SUN, at)

// A banded season's light: the band's palette, the table's cell, and the season's air. A cell with a sun holds the
// real one inside its arc (the clean band always has its low disc); without a clock the disc sits at winter noon.
const banded = (season: BandedSeason, band: Band, when?: Clock): Lighting => {
  const cell = bandBySeason[season][band]
  const [fogStart, fogEnd] = cell.fog
  const base: Lighting = { ...palette[band], grade: band, sunUp: false, fogStart, fogEnd, ...AIR[season] }
  if (!cell.sun) return base
  const noon = season === 'breakup' ? BREAKUP_NOON : WINTER_NOON
  const at = when === undefined ? noon : heldSun(cell.sun, when)
  return { ...base, sunUp: true, sunIntensity: WINTER_SUN_INTENSITY, ...at }
}

const outdoors = (space: SpaceId, season: LitSeason, weather: Weather, when?: Clock): Lighting => {
  if (season === 'summer') {
    if (when === undefined) return summer
    const sun = summerSun(when)
    return { ...summer, ...sun, exposure: summerExposure(sun.sunElevation) }
  }
  const band = weather === 'clear' && afterDark.includes(space) ? 'blueHour' : bandOf[weather]
  const base = banded(season, band, when)
  const key = streetKey[band]
  const at = streetlight[space]
  if (!key || !at) return base
  const halo = season === 'winter' && band === 'sodium' ? { halo: ICE_FOG_HALO } : {}
  return { ...base, lamp: { ...key, range: STREETLIGHT_RANGE, at, ...halo } }
}

// The story backdrop belongs to no place: a slate floor fading into slate, lit only enough to read as a room.
const STORY = { fog: '#3a3f4c', fogStart: 0, fogEnd: 12, ambient: '#8a93a6' } as const

// The land office with its lights off at half past nine: what the streetlight does not reach is dark and blue, and only
// just readable.
const LIGHTS_OFF = { fog: '#12151d', ambient: '#3f4a64', sunIntensity: 0.1 } as const

export const lighting = (space: SpaceId, season: LitSeason, weather: Weather, when?: Clock): Lighting => {
  const base = outdoors(space, season, weather, when)
  const lamp = indoorLamp[space]
  if (!lamp) return base
  return { ...base, ...INDOOR, ...(space === 'story' ? STORY : space === 'records' ? LIGHTS_OFF : {}), lamp }
}

// The story backdrop belongs to no place and no hour.
const BACKDROP: LitSeason = 'summer'

export type Time = Readonly<{ season: LitSeason; clock?: Clock }>

const sceneAt = (scene: SceneId): State => ({ ...initialState, scene })

// The scene whose hour a space shows: the current one when it is set here (or the space spans places, as downtown
// does); once the story has moved on to another place, the last scene on the path that was set here. Hiding at the
// camp sends the story to 14 August while Owen is still on the gravel bar in July.
const sceneHere = (space: Space, s: State, path: readonly number[]): State | undefined =>
  space.place === undefined || place(s) === space.place
    ? s
    : replay(path).findLast((x) => place(x) === space.place)

// Every dated scene, in play order, read once from the story.
const cache: { dated?: readonly State[] } = {}
const datedScenes = (): readonly State[] => (cache.dated ??= sceneIds.map(sceneAt).filter((x) => clock(x) !== undefined))

// The story's first dated scene at a place: its season, when there is no path to say which visit this is.
const firstAt = (p: Place): State | undefined => datedScenes().find((x) => place(x) === p)

// The nearest scene at or before this one, in play order, that has a clock: an undated scene is in its season.
const lastDated = (s: State): State | undefined => datedScenes().findLast((x) => sceneIndex(x.scene) <= sceneIndex(s.scene))

// The story's own season, wherever the player stands: an undated scene is in the last dated one's.
export const storySeason = (s: State): LitSeason => {
  const dated = lastDated(s)
  return (dated && season(dated)) ?? 'summer'
}

const ACT_SEASON: Readonly<Record<string, LitSeason>> = {
  Prologue: 'summer',
  'Act 1: Flood': 'flood',
  'Act 2: Freeze-up': 'freezeup',
  'Act 3: Deep Winter': 'winter',
  'Act 4: Breakup': 'breakup',
}

// The season a space belongs to by its act, used for standalone ?cutscene=<id> previews that have no story path.
export const spaceSeason = (space: Space): LitSeason | undefined => (space.act ? ACT_SEASON[space.act] : undefined)

// When a space is lit: the story's clock, and the season from it (docs/story-api.md, "Where, when and what next").
// The season is always the story's: a scene with no clock is in the season of the last dated scene before it, and
// takes the default sun. A space the story has left, with no path to read, is in the season of its place's first
// dated scene. The story backdrop belongs to no place and no hour.
export const timeOf = (space: Space, s: State, path: readonly number[] = []): Time => {
  if (space.id === 'story') return { season: BACKDROP }
  const here = sceneHere(space, s, path)
  const shown = here ?? (space.place && firstAt(space.place))
  const at = here && clock(here)
  // An Act 4 space whose scenes have no clock yet lights in spring breakup daylight rather than winter's last clock.
  const lit: LitSeason = at === undefined && space.act === 'Act 4: Breakup' ? 'breakup' : shown ? storySeason(shown) : 'summer'
  return at === undefined ? { season: lit } : { season: lit, clock: at }
}

// A date's time, its season from the story's own ranges (seasonOn in text-game/src/queries.ts).
export const timeAt = (c: Clock): Time => ({ season: seasonOn(c), clock: c })

export const lightingFor = (space: Space, s: State, path: readonly number[] = []): Lighting => {
  const t = timeOf(space, s, path)
  return lighting(space.id, t.season, weather(s), t.clock)
}

// The unit vector toward the sun in world space (x east, y up, z south).
export const sunDirection = (l: Pick<Lighting, 'sunAzimuth' | 'sunElevation'>): readonly [number, number, number] => {
  const a = (l.sunAzimuth * Math.PI) / 180
  const e = (l.sunElevation * Math.PI) / 180
  return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]
}

const rgb = (hex: string): readonly [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const mix = (a: readonly number[], b: readonly number[], t: number): readonly [number, number, number] => [
  a[0]! + (b[0]! - a[0]!) * t,
  a[1]! + (b[1]! - a[1]!) * t,
  a[2]! + (b[2]! - a[2]!) * t,
]

const luma = (hex: string): number => {
  const [r, g, b] = rgb(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const toHex = (c: readonly number[]): string => `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`

// The end of civil twilight at Owen's camp in December, the tones the daylight goes down to: deep blue, a last mauve in
// the southwest, and enough fill off the snow to keep the shadow floor (docs/art/README.md, Light).
const LAST_LIGHT = {
  sky: { zenith: '#1c2440', horizon: '#3d4763', sunward: '#6a5560' },
  ambient: '#727ea8',
  sun: '#6a5f78',
  fog: '#343d57',
  sunShare: 0.2,
} as const

// The light with `gone` of the day's light spent, from 0 (the light as it is, untouched) to 1 (dark): the sky, the key,
// the fill and the haze go down together, slowly at first and slowly at the end. A tone already darker than the last
// light's stays: nothing gets brighter as the day goes.
export const dusk = (l: Lighting, gone: number): Lighting => {
  const u = clamp(gone, 0, 1)
  if (u === 0) return l
  const k = u * u * (3 - 2 * u)
  const down = (from: string, to: string): string => (luma(to) < luma(from) ? toHex(mix(rgb(from), rgb(to), k)) : from)
  return {
    ...l,
    sky: {
      zenith: down(l.sky.zenith, LAST_LIGHT.sky.zenith),
      horizon: down(l.sky.horizon, LAST_LIGHT.sky.horizon),
      sunward: down(l.sky.sunward, LAST_LIGHT.sky.sunward),
    },
    ambient: down(l.ambient, LAST_LIGHT.ambient),
    sun: down(l.sun, LAST_LIGHT.sun),
    sunIntensity: l.sunIntensity * (1 - (1 - LAST_LIGHT.sunShare) * k),
    fog: down(l.fog, LAST_LIGHT.fog),
  }
}

// The analytic sky in sRGB for a unit view direction: horizon to zenith by height, warming toward the sun near the
// horizon, and the sun's disc and halo when it is up. Below the horizon it is the fog color, so the ground's far edge
// meets it without a seam; the first few degrees above blend fog into sky.
const HAZE_BAND = 0.08

export const skyColor = (l: Lighting, dir: readonly [number, number, number]): readonly [number, number, number] => {
  if (dir[1] <= 0) return rgb(l.fog)
  const up = dir[1]
  const sky = mix(rgb(l.sky.horizon), rgb(l.sky.zenith), Math.pow(up, 0.5))
  const away = mix(rgb(l.fog), sky, Math.min(1, up / HAZE_BAND))
  if (!l.sunUp) return away
  const s = sunDirection(l)
  const cos = dir[0] * s[0] + dir[1] * s[1] + dir[2] * s[2]
  const toward = Math.pow(Math.max(0, (cos + 1) / 2), 3) * (1 - Math.pow(up, 0.6))
  const glow = mix(away, rgb(l.sky.sunward), toward)
  const disc = cos > 0.9995 ? 1 : Math.pow(Math.max(0, cos), 600) * 0.6
  return mix(glow, rgb(l.sun), disc)
}
