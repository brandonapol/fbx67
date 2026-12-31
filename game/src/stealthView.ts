import type { Game } from './prologue.ts'
import { curlyNow, watchOf } from './prologue.ts'
import { CAUGHT_LINE } from './curly.ts'
import type { Lab } from './photoLab.ts'
import { catcher, spotter } from './photoLab.ts'
import type { Cabinet } from './majorsCabinet.ts'
import type { Rash } from './rashNight.ts'
import { PATROL, lit } from './rashNight.ts'
import { AIRMAN, PRY_SPOT, spotted } from './majorsCabinet.ts'
import type { Search } from './recordsSearch.ts'
import { WATCHERS, signsOf, spotter as recordsSpotter } from './recordsSearch.ts'
import type { Bar } from './hotelBar.ts'

// Readable stealth at the survey camp (#49): instead of a cone on the ground, a small eye at the top of the screen.
// It is shut while Curly is at work, half open while his head turns (he is about to look), open while he looks, and
// its ring fills as he sees Owen. When he catches Owen hiding, his line shows under it for the busted beat.
//
// In the photo lab (photoLab.ts) the same eye reads the lab's people: open while one of them can see Wade where he has
// no business, half open when one will in a moment (footsteps in the hall), its ring filling as he is seen.

export type Eye = 'shut' | 'turning' | 'open'

export type Stealth = Readonly<{ shown: boolean; eye: Eye; aware: number; line?: string; who?: string }>

// How far ahead the eye warns of someone about to see Wade where he stands, in seconds.
export const WARN = 2

const labStealth = (g: Game, l: Lab): Stealth => {
  const crouching = g.crouching === true
  const now = spotter(l.way, l.clock, g.pos, crouching)
  const soon = now ? undefined : [0.5, 1, 1.5, WARN].map((d) => spotter(l.way, l.clock + d, g.pos, crouching)).find(Boolean)
  const caught = l.caught !== undefined ? catcher(l) : undefined
  return {
    shown: true,
    eye: now ? 'open' : soon ? 'turning' : 'shut',
    aware: l.aware,
    who: (caught ?? now ?? soon)?.who ?? 'Nobody',
    line: caught ? `${caught.who}: "${caught.line}"` : undefined,
  }
}

// In the Major's office the eye reads the duty airman the same way.
const cabinetStealth = (g: Game, c: Cabinet): Stealth => {
  const prying = g.holding?.id === PRY_SPOT.id
  const crouching = g.crouching === true
  const now = spotted(c.clock, g.pos, prying, crouching)
  const soon = !now && [0.5, 1, 1.5, WARN].some((d) => spotted(c.clock + d, g.pos, prying, crouching))
  const caught = c.caught !== undefined
  return {
    shown: true,
    eye: now ? 'open' : soon ? 'turning' : 'shut',
    aware: c.aware,
    who: now || soon || caught ? AIRMAN.who : 'Nobody',
    line: caught ? `${AIRMAN.who}: "${AIRMAN.line}"` : undefined,
  }
}

// In the land office after hours it reads the custodian and the patrol car.
const recordsStealth = (g: Game, s: Search): Stealth => {
  const signs = signsOf(s, g.pos, g.holding?.id)
  const now = recordsSpotter(s.clock, signs)
  const soon = now ? undefined : [0.5, 1, 1.5, WARN].map((d) => recordsSpotter(s.clock + d, signs)).find(Boolean)
  const by = s.caught?.by ?? now ?? soon
  return {
    shown: true,
    eye: now ? 'open' : soon ? 'turning' : 'shut',
    aware: s.aware,
    who: by ? WATCHERS[by].who : 'Nobody',
    line: s.caught ? `${WATCHERS[s.caught.by].who}: "${WATCHERS[s.caught.by].line}"` : undefined,
  }
}

// In the hotel bar the eye warns when Tolliver glances over and stares after Wade stops playing by the booth.
const barStealth = (b: Bar): Stealth => {
  const stare = b.caught !== undefined ? 1 : (b.song?.stare ?? 0)
  if (stare <= 0) return { shown: false, eye: 'shut', aware: 0 }
  return {
    shown: true,
    eye: b.caught !== undefined || stare >= 0.45 ? 'open' : 'turning',
    aware: stare,
    who: 'Tolliver',
    line: b.caught !== undefined ? 'Tolliver is staring right at you.' : undefined,
  }
}

// On Cushman with the lunchbox the eye reads the patrol car behind Wade: he can't see it, so it warns early enough to
// make a doorway.
const HEADLIGHTS_WARN = 6

const rashStealth = (g: Game, r: Rash): Stealth => {
  const now = lit(r.t, g.pos)
  const soon = !now && Array.from({ length: HEADLIGHTS_WARN * 2 }, (_, i) => (i + 1) / 2).some((d) => lit(r.t + d, g.pos))
  const caught = r.caught !== undefined
  return {
    shown: true,
    eye: now || caught ? 'open' : soon ? 'turning' : 'shut',
    aware: r.aware,
    who: now || soon || caught ? PATROL.who : 'Nobody',
    line: caught ? `${PATROL.who}: "${PATROL.line}"` : undefined,
  }
}

export const stealthOf = (g: Game): Stealth => {
  if (g.space === 'records' && g.records && !g.panel) return recordsStealth(g, g.records)
  if (g.space === 'hotelBar' && g.bar?.song && !g.panel) return barStealth(g.bar)
  if (g.space === 'eielson' && g.cabinet && !g.panel) return cabinetStealth(g, g.cabinet)
  if (g.space === 'eielson' && g.lab && !g.panel) return labStealth(g, g.lab)
  if (g.rashNight?.phase === 'walk' && !g.panel) return rashStealth(g, g.rashNight)
  if (g.space !== 'camp' || g.panel || g.flight !== undefined) return { shown: false, eye: 'shut', aware: 0 }
  const w = watchOf(g)
  const p = curlyNow(g)
  const turning = !p.eyes && (p.beat === 'glance' || (w.alarm !== undefined && Math.abs(p.head) > 0.05))
  const eye: Eye = p.eyes ? 'open' : turning ? 'turning' : 'shut'
  return { shown: true, eye, aware: w.aware, line: w.caught !== undefined ? `Curly: "${CAUGHT_LINE}"` : undefined }
}

const RING = 2 * Math.PI * 15

const markup = `<svg viewBox="0 0 36 36" aria-hidden="true"><circle class="track" cx="18" cy="18" r="15"/><circle class="fill" cx="18" cy="18" r="15" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/><path class="lid" d="M8 18 Q18 9 28 18 Q18 27 8 18 Z"/><circle class="pupil" cx="18" cy="18" r="3.4"/></svg>`

export const mountStealth = (): ((g: Game) => void) => {
  const el = document.createElement('div')
  el.id = 'stealth'
  el.hidden = true
  el.setAttribute('role', 'img')
  el.innerHTML = markup
  const line = document.createElement('div')
  line.id = 'stealth-line'
  line.hidden = true
  line.setAttribute('aria-live', 'assertive')
  const hudTop = document.getElementById('hud-top') ?? (() => {
    const stack = document.createElement('div')
    stack.id = 'hud-top'
    document.body.append(stack)
    return stack
  })()
  hudTop.append(el, line)
  const fill = el.querySelector<SVGCircleElement>('.fill')
  const last: { key?: string } = {}
  return (g: Game): void => {
    const s = stealthOf(g)
    const key = `${s.shown}|${s.eye}|${s.aware.toFixed(2)}|${s.line ?? ''}|${s.who ?? ''}`
    if (key === last.key) return
    last.key = key
    el.hidden = !s.shown
    el.dataset.eye = s.eye
    // Curly at the camp unless the lab names who.
    const who = s.who ?? 'Curly'
    el.setAttribute('aria-label', s.eye === 'open' ? (s.aware > 0 ? `${who} can see you` : `${who} is looking`) : s.eye === 'turning' ? `${who} is turning` : s.who ? 'Nobody is looking' : 'Curly is at work')
    fill?.setAttribute('stroke-dashoffset', String(RING * (1 - s.aware)))
    line.hidden = !s.line
    line.textContent = s.line ?? ''
  }
}
