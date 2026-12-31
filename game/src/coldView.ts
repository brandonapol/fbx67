import type { Game } from './prologue.ts'
import type { Body } from './survival.ts'
import { WET as SKI_WET } from './skiing.ts'
import type { Access, Tells } from './survivalPlay.ts'
import { WET as NIGHT_WET, tells } from './survivalPlay.ts'

// The cold you can see (#185): survivalPlay.ts's tells drawn over whichever survival run is on, Lucy's dig, the long
// night or Wade's ski search. No meter: fog at the player's mouth (render.ts draws breathAt), a shiver in the camera, frost
// closing in from the edge of the screen, rime along the bottom of it when sweat freezes in the clothes, and a hand
// that shows only once its fingers go pale. Numb feet need nothing drawn: the walk itself is slower. The
// numbers here are how it is drawn; what the body is comes from survival.ts.

// The body the cold is working on now, and whether its clothes are wet. None outside a survival run.
export const chilledBody = (g: Game): Readonly<{ body: Body; wet: boolean }> | undefined =>
  g.night
    ? { body: g.night.run.body, wet: g.night.run.carried.sweat >= NIGHT_WET }
    : g.ski
      ? { body: g.ski.body, wet: g.ski.sweat >= SKI_WET }
      : g.space === 'owensCamp' && g.dig
        ? { body: g.dig.body, wet: false }
        : undefined

export const coldOf = (g: Game, a: Access): Tells | undefined => {
  const b = chilledBody(g)
  return b && tells(b.body, b.wet, a)
}

// --- Breath ----------------------------------------------------------------------------------------------------------

// One puff of fog: how far ahead of the mouth and above it, its width in meters, and its opacity.
export type Puff = Readonly<{ ahead: number; up: number; size: number; alpha: number }>

export const PUFFS = 3

// How long a breath is let out for, as a share of the whole breath.
const OUT = 0.6

const puffAt = (u: number, i: number, alpha: number): Puff => ({
  ahead: 0.12 + (0.22 + 0.18 * i) * u,
  up: (0.02 + 0.08 * i) * u,
  size: 0.12 + (0.24 + 0.14 * i) * u,
  alpha,
})

// The fog `t` seconds in. A breath starts from nothing at each multiple of its length, spreads and thins; between
// breaths there is none. Held still (reduced motion), it is one thin haze that never moves.
export const breathAt = (t: number, l: Pick<Tells, 'breath' | 'puffs' | 'every'>): readonly Puff[] => {
  const k = l.puffs ? (t % l.every) / l.every / OUT : 0.5
  if (k >= 1) return []
  const alpha = 0.55 * l.breath * Math.sin(Math.PI * k) * (l.puffs ? 1 : 0.6)
  return alpha <= 0 ? [] : Array.from({ length: PUFFS }, (_, i) => puffAt(k, i, alpha))
}

// --- The shiver ------------------------------------------------------------------------------------------------------

// The camera's rise and fall from shivering, in meters: two quick beats against each other, so it never settles.
export const shiverAt = (t: number, l: Pick<Tells, 'shiver'> | undefined): number =>
  l ? l.shiver * Math.sin(t * 2 * Math.PI * 7) * Math.sin(t * 2 * Math.PI * 1.3) : 0

// --- Over the screen -------------------------------------------------------------------------------------------------

export type Overlay = Readonly<{ frost: number; rime: boolean; fingers: Tells['fingers']; contrast: boolean; line?: string }>

const clear: Overlay = { frost: 0, rime: false, fingers: 'fine', contrast: false }

// The night's panel already says how Lucy feels, so high contrast adds its line only where there is no such panel.
export const overlayOf = (g: Game, a: Access): Overlay => {
  const l = coldOf(g, a)
  return l ? { frost: l.frost, rime: l.rime, fingers: l.fingers, contrast: a.contrast, line: g.night ? undefined : l.words } : clear
}

// A bare right hand, back to us: the palm, then the fingertips and the thumb's, which are what turns.
const hand =
  '<svg viewBox="0 0 48 60" aria-hidden="true">' +
  '<path class="skin" d="M12 56 V41 L4 31 Q2 27 6 26 L13 32 V11 Q13 8 16 8 Q19 8 19 11 V26 V6 Q19 3 22 3 Q25 3 25 6 V26 V7 Q25 4 28 4 Q31 4 31 7 V27 V13 Q31 10 34 10 Q37 10 37 13 V42 Q37 48 34 51 V56 Z"/>' +
  '<path class="tips" d="M13 21 V11 Q13 8 16 8 Q19 8 19 11 V21 Z M19 18 V6 Q19 3 22 3 Q25 3 25 6 V18 Z M25 19 V7 Q25 4 28 4 Q31 4 31 7 V19 Z M31 23 V13 Q31 10 34 10 Q37 10 37 13 V23 Z M4 31 Q2 27 6 26 L10 29 L7 34 Z"/>' +
  '</svg>'

const HAND_LABEL: Readonly<Record<Tells['fingers'], string>> = { fine: '', pale: 'Your fingers are going pale', white: 'Your fingers are white' }

export const mountCold = (): ((o: Overlay) => void) => {
  const make = (id: string): HTMLElement => Object.assign(document.createElement('div'), { id })
  const frost = make('frost')
  const rime = make('rime')
  const fingers = make('fingers')
  const line = make('cold-line')
  fingers.innerHTML = hand
  fingers.setAttribute('role', 'img')
  line.setAttribute('aria-live', 'polite')
  // Straight after the scene, so everything the player reads or presses lies over the frost.
  document.getElementById('scene')?.after(frost, rime, fingers, line)
  const last: { key?: string } = {}
  return (o) => {
    const key = `${o.frost.toFixed(2)}|${o.rime}|${o.fingers}|${o.contrast}|${o.line ?? ''}`
    if (key === last.key) return
    last.key = key
    frost.style.opacity = o.frost.toFixed(2)
    rime.style.opacity = o.rime ? '1' : '0'
    fingers.hidden = o.fingers === 'fine'
    fingers.dataset.fingers = o.fingers
    fingers.dataset.contrast = String(o.contrast)
    fingers.setAttribute('aria-label', HAND_LABEL[o.fingers])
    line.hidden = !o.line
    line.textContent = o.line ?? ''
  }
}
