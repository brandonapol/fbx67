import type { Bar } from './hotelBar.ts'
import { BEAT, BEATS, COVER, LEAD, TOLLIVER_AT, WINDOW, beatAt } from './hotelBar.ts'
import type { Game } from './prologue.ts'
import { WINDOW_CLOSE, WINDOW_OPEN, fallen, gradeAt, staggering, terrainOf } from './skiing.ts'
import type { Vec } from './world.ts'
import { angleTo } from './world.ts'

// Diegetic rhythm and cadence feedback for the two timed sequences (#542):
// - Hotel bar guitar set (hotelBar.ts): 0.8 s beat pulse, groove/hush status, guitar strum tilt, and Tolliver's glance.
// - Act 3 ski search (skiing.ts): flats kick-glide window (0.5–0.8 s), stagger warning, and fall recovery.
// No arcade combo numbers or HUD meters: grounded paper-and-ink cues that respect reduced motion.

export type BarPhase = 'lead' | 'ready' | 'beat' | 'hush' | 'low'

export type BarCue = Readonly<{
  shown: boolean
  phase: BarPhase
  inWindow: boolean
  // 0..1 proximity to the beat (1 on the beat). Under reduced motion, stepped to 1 in window else 0.
  pulse: number
  groove: 'good' | 'low'
  hush: boolean
  stare: number
  text: string
}>

const hiddenBar: BarCue = { shown: false, phase: 'ready', inWindow: false, pulse: 0, groove: 'good', hush: false, stare: 0, text: '' }

export const barCueOf = (g: Game, reduced = false): BarCue => {
  const bar = g.bar
  const s = bar?.song
  if (g.space !== 'hotelBar' || !s || bar.caught !== undefined || g.panel) return hiddenBar
  const next = s.judged < BEATS ? beatAt(s.judged) : undefined
  const delta = next !== undefined ? Math.abs(s.t - next) : Infinity
  const inWindow = delta <= WINDOW
  const lead = s.t < LEAD - WINDOW
  const rawPulse = next !== undefined ? Math.max(0, 1 - delta / (BEAT / 2)) : 0
  const pulse = reduced ? (inWindow ? 1 : 0) : rawPulse
  const hush = s.hush > 0
  const groove: 'good' | 'low' = s.groove >= COVER ? 'good' : 'low'
  const phase: BarPhase = hush ? 'hush' : lead ? 'lead' : inWindow ? 'beat' : groove === 'low' ? 'low' : 'ready'
  const text =
    s.stare > 0.25
      ? 'Tolliver is glancing over'
      : hush
        ? 'The booth went quiet'
        : lead
          ? 'Count in'
          : groove === 'low'
            ? 'Keep time'
            : s.last > 0
              ? 'Steady cover'
              : 'Find the beat'
  return { shown: true, phase, inWindow, pulse, groove, hush, stare: s.stare, text }
}

// Whether the hotel bar's strum prompt replaces the fallback interact prompt.
export const strumming = (g: Game): boolean => g.space === 'hotelBar' && g.bar?.song !== undefined && g.bar.caught === undefined && !g.panel

// Guitar prop visibility and subtle strum tilt (in degrees) on Wade's figure.
export type GuitarPose = Readonly<{ visible: boolean; strumPitch: number }>

const STRUM_DECAY = 0.22

export const guitarPose = (bar: Bar | undefined, reduced = false): GuitarPose => {
  const s = bar?.song
  if (!s) return { visible: false, strumPitch: 0 }
  if (reduced || s.last <= 0) return { visible: true, strumPitch: 0 }
  const age = s.t - s.last
  const k = age >= 0 && age < STRUM_DECAY ? Math.sin((1 - age / STRUM_DECAY) * Math.PI * 0.5) : 0
  return { visible: true, strumPitch: -7 * k }
}

// Tolliver's facing in radians: facing the room at rest (-PI/2), turning toward Wade as his stare builds.
const TOLLIVER_REST = -Math.PI / 2

export const tolliverYaw = (bar: Bar | undefined, wadeAt: Vec): number => {
  const s = bar?.song
  if (!s && bar?.caught === undefined) return TOLLIVER_REST
  const k = bar.caught !== undefined ? 1 : Math.max(0, Math.min(1, s?.stare ?? 0))
  if (k <= 0) return TOLLIVER_REST
  const target = angleTo(TOLLIVER_AT, wadeAt)
  const diff = Math.atan2(Math.sin(target - TOLLIVER_REST), Math.cos(target - TOLLIVER_REST))
  return TOLLIVER_REST + diff * k
}

// --- Act 3 ski search flats cadence & stagger tell -------------------------------------------------------------------

export type SkiState = 'down' | 'wobble' | 'glide' | 'kick' | 'ready'

export type SkiCue = Readonly<{
  shown: boolean
  state: SkiState
  inWindow: boolean
  pulse: number
  text: string
}>

const hiddenSki: SkiCue = { shown: false, state: 'ready', inWindow: false, pulse: 0, text: '' }

export const skiCueOf = (g: Game, reduced = false): SkiCue => {
  const ski = g.ski
  if (g.space !== 'search' || !ski || g.panel) return hiddenSki
  if (fallen(ski)) return { shown: true, state: 'down', inWindow: false, pulse: 0, text: 'Down — getting up' }
  if (staggering(ski)) return { shown: true, state: 'wobble', inWindow: false, pulse: 0, text: 'Off balance — wait for the glide' }
  const terrain = terrainOf(gradeAt(g.pos, g.facing))
  if (terrain !== 'flat') return hiddenSki
  const inWindow = ski.since >= WINDOW_OPEN && ski.since <= WINDOW_CLOSE
  if (inWindow) return { shown: true, state: 'kick', inWindow: true, pulse: 1, text: 'Kick now' }
  if (ski.since < WINDOW_OPEN) {
    const pulse = reduced ? 0 : Math.max(0, Math.min(1, ski.since / WINDOW_OPEN))
    return { shown: true, state: 'glide', inWindow: false, pulse, text: 'Glide…' }
  }
  return { shown: true, state: 'ready', inWindow: false, pulse: 0, text: 'Tap forward to kick, hold to shuffle' }
}

// --- Mounted DOM view ------------------------------------------------------------------------------------------------

export const mountRhythm = (): ((g: Game, reduced: boolean) => void) => {
  const el = document.createElement('div')
  el.id = 'rhythm'
  el.hidden = true
  el.setAttribute('aria-live', 'polite')
  el.innerHTML = '<span class="beat-dot" aria-hidden="true"></span><span class="beat-text"></span>'
  document.body.append(el)
  const dot = el.querySelector<HTMLElement>('.beat-dot')
  const label = el.querySelector<HTMLElement>('.beat-text')
  const last: { key?: string } = {}
  return (g, reduced) => {
    const bar = barCueOf(g, reduced)
    const ski = bar.shown ? hiddenSki : skiCueOf(g, reduced)
    const shown = bar.shown || ski.shown
    const kind = bar.shown ? 'bar' : ski.shown ? 'ski' : ''
    const state = bar.shown ? bar.phase : ski.state
    const inWindow = bar.shown ? bar.inWindow : ski.inWindow
    const pulse = bar.shown ? bar.pulse : ski.pulse
    const text = bar.shown ? bar.text : ski.text
    const key = `${shown}|${kind}|${state}|${inWindow}|${pulse.toFixed(2)}|${reduced}|${text}`
    if (key === last.key) return
    last.key = key
    el.hidden = !shown
    if (!shown) return
    el.dataset.kind = kind
    el.dataset.state = state
    el.dataset.window = inWindow ? 'on' : ''
    el.dataset.reduced = String(reduced)
    if (dot) dot.style.setProperty('--pulse', pulse.toFixed(2))
    if (label && label.textContent !== text) label.textContent = text
  }
}
