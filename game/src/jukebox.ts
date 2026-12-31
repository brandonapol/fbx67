import { prologueThings } from '../../text-game/src/ambient/prologueThings.ts'
import type { Game, Panel } from './prologue.ts'
import type { Interactable } from './world.ts'

// The Silver Pan's jukebox: five records, picked by their button. The record on lives in the Game, and soundscape.ts
// hands its style to the jukebox voice (synth.ts). Each says the story's aside for it (text-game/src/ambient/); picking
// one sends no note and never changes the story's State.

export type SongKey = 'A1' | 'B7' | 'C3' | 'D5' | 'E2'

export type Style = 'fiddle' | 'steel' | 'polka' | 'ballad' | 'rockabilly'

export type Song = Readonly<{ key: SongKey; style: Style; label: string; bit: string }>

export const songs: readonly Song[] = [
  { key: 'A1', style: 'fiddle', label: 'A1. A fiddle reel', bit: 'fiddle' },
  { key: 'B7', style: 'steel', label: 'B7. Steel guitar', bit: 'dime' },
  { key: 'C3', style: 'polka', label: 'C3. A polka', bit: 'polka' },
  { key: 'D5', style: 'ballad', label: 'D5. A ballad', bit: 'ballad' },
  { key: 'E2', style: 'rockabilly', label: 'E2. Rockabilly', bit: 'rockabilly' },
]

// The record playing, and when it went on (the space's clock).
export type Playing = Readonly<{ key: SongKey; from: number }>

// In the bar's meters, in front of the cabinet on the east wall (silverPan.ts).
export const JUKEBOX_SPOT: Interactable = { id: 'jukebox', x: 5.5, z: -0.5, r: 1.6, prompt: 'Play the jukebox' }

const jukebox = prologueThings.find((a) => a.id === 'jukebox')!

// The airman who stands at it, by his id in the prologue's town.
export const DANCER = 'airmanJukebox'

const TITLE = 'The jukebox'

const back = { id: 'close', label: 'Step back.' }

export const jukeboxPanel: Panel = {
  kind: 'talk',
  title: TITLE,
  text: '',
  buttons: [...songs.map((s) => ({ id: `song:${s.key}`, label: s.label })), back],
}

// A record's button, pressed at the jukebox: the record goes on and the panel says the story's line for it. Any other
// button, or one pressed away from the jukebox, is not the jukebox's.
export const pickSong = (g: Game, button: string): Game | undefined => {
  const song = songs.find((s) => `song:${s.key}` === button)
  if (!song || g.panel !== jukeboxPanel) return undefined
  const lines = jukebox.lines.use?.find((b) => b.id === song.bit)?.lines ?? []
  return { ...g, record: { key: song.key, from: g.t }, panel: { kind: 'talk', title: TITLE, text: lines.map((l) => l.text).join(' '), buttons: [back] } }
}

// He steps back from the record he just put on: the moment its panel closes and the room can answer him.
export const steppedBack = (prev: Game, next: Game): boolean =>
  prev.panel?.title === TITLE && prev.panel !== jukeboxPanel && !next.panel && next.record !== undefined

export const styleOn = (g: Game): Style | undefined => songs.find((s) => s.key === g.record?.key)?.style

// How the room takes the record: the airman at the jukebox groans at the polka and dances to anything else, for the
// first DANCE seconds of it.
export const DANCE = 12

export const reaction = (g: Game): 'groan' | 'dance' | undefined => {
  const style = styleOn(g)
  if (!style || !g.record || g.t - g.record.from > DANCE) return undefined
  return style === 'polka' ? 'groan' : 'dance'
}

// The body the reaction gives him, added to his pose in the crowd (crowdView.ts): up on his feet and swaying to the
// record, or his head thrown back at the polka and brought down again.
export type Sway = Readonly<{ lift: number; yaw: number; head: number }>

const STILL: Sway = { lift: 0, yaw: 0, head: 0 }
const BEAT = 0.5
const GROAN = 2

export const swayOf = (g: Game, who: string): Sway => {
  const r = who === DANCER ? reaction(g) : undefined
  if (!r || !g.record) return STILL
  const t = g.t - g.record.from
  if (r === 'groan') return t < GROAN ? { ...STILL, head: -0.5 * Math.sin((Math.PI * t) / GROAN) } : STILL
  return { lift: 0.06 * Math.abs(Math.sin((Math.PI * t) / BEAT)), yaw: 0.4 * Math.sin((Math.PI * t) / (2 * BEAT)), head: 0 }
}
