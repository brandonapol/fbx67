import { isDeepStrictEqual } from 'node:util'
import type { Act, State } from '../../text-game/src/types.ts'
import { initialState } from '../../text-game/src/state.ts'
import { choicesOf, follow, sceneOf } from '../../text-game/src/engine.ts'
import { canonical } from '../../text-game/src/liveness.ts'
import { mission, noteOf, sendMission } from '../../text-game/src/story.ts'
import { endOf, missions } from '../../text-game/src/missions.ts'
import { scenes } from '../../text-game/src/scenes/index.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, press, resume, skipActiveCutscene, tick } from './prologue.ts'
import { route } from './router.ts'
import { open as openLetter } from './letters.ts'
import { STAND_UP_SPOT } from './barfight.ts'
import { PLANS, listen, playOut } from './barfightBot.ts'
import { LAB_SPOT } from './eielson.ts'
import { WAY_NOTE } from './photoLab.ts'
import { GO, TABLE_SPOT, asks } from './kitchen.ts'
import type { Method } from './photoLab.ts'
import { playLab } from './photoLabBot.ts'
import { playCabinet } from './majorsCabinetBot.ts'
import type { Seen } from './majorsCabinetBot.ts'
import { DIAL_SPOT } from './majorsCabinet.ts'
import type { GotIn } from './majorsCabinet.ts'
import { COUNTER_SPOT, LOCK_SPOT, MAP_SPOT } from './recordsSearch.ts'
import { playRecords } from './recordsBot.ts'
import { seats } from './hotelBar.ts'
import { playBar } from './hotelBarBot.ts'
import { ORDERS, SIGNALS, MISSION as LONG_NIGHT } from './survivalPlay.ts'
import { nightOut } from './nightBot.ts'
import { MISSION as RASH_MISSION, PLANS as RASH_PLANS } from './rashPlans.ts'
import { playRash, rashOut } from './rashBot.ts'
import { ROUTE_NOTES } from './skiing.ts'
import { skiOut } from './skiBot.ts'
import { digOut } from './digBot.ts'
import { CHOICE_NOTES, WRECK_MISSION } from './wreck.ts'
import { wreckOut } from './wreckBot.ts'
import { CABIN_SPOT } from './huntingCabin.ts'
import type { SpaceId } from './levels.ts'
import { playSearch, start as startWalk } from './trailDrive.ts'
import type { Interactable } from './world.ts'
import { angleTo, vec } from './world.ts'

// The parity ratchet (#122): every note an Act 1-4 menu offers has an engine path that sends it, or is on the
// committed allowlist of notes not built yet, game/notes-allowlist.txt, which may only shrink. The notes come from the
// story and the senders from driving the engine; neither is copied here.

export const ACTS: readonly Act[] = ['Act 1: Flood', 'Act 2: Freeze-up', 'Act 3: Deep Winter', 'Act 4: Breakup']

// A note on a scene's menu is `scene:note`; at a mission's start the engine sends the mission's note instead
// (docs/story-api.md, Rule 2), so that is `missionId:note` and the scenes inside the mission send nothing of their own.
export type Offer = Readonly<{ key: string; to: State }>

export type Stop = Readonly<{ state: State; offers: readonly Offer[] }>

export const offersAt = (s: State): readonly Offer[] => {
  const m = mission(s)
  if (m) return m.endings.map((e) => ({ key: `${m.id}:${e.note}`, to: sendMission(s, e.note) }))
  const cs = choicesOf(s)
  return cs.map((c, i) => ({ key: `${s.scene}:${noteOf(i + 1, c.note)}`, to: follow(s, cs, i + 1) }))
}

const COUNTERS = ['heat', 'lucyHeat', 'eliTrust', 'joan', 'momHonesty'] as const satisfies readonly (keyof State)[]

// Two states are one stop when they differ only in the counters, after canonicalization. The counters shade scenes
// but no Act 1-4 menu offers a note by them: walked with them the sweep reaches the same 131 notes from 1.2 million
// states in half a minute, and this walk from about 3,000 states in a fraction of a second.
const stopKey = (s: State): string => {
  const c: Record<string, unknown> = { ...canonical(s) }
  COUNTERS.forEach((k) => delete c[k])
  return JSON.stringify(Object.keys(c).sort().map((k) => [k, c[k]]))
}

const later = (s: State): boolean => !ACTS.includes(sceneOf(s).act) && sceneOf(s).act !== 'Prologue'

// Every Act 1-4 stop the story reaches from the start, breadth first, with the notes its menu offers.
export const walk = (): readonly Stop[] => {
  const seen = new Set<string>()
  const stops: Stop[] = []
  const go = (frontier: readonly State[]): void => {
    if (frontier.length === 0) return
    const next: State[] = []
    frontier.forEach((s) => {
      const k = stopKey(s)
      if (seen.has(k) || later(s)) return
      seen.add(k)
      const offers = offersAt(s)
      if (ACTS.includes(sceneOf(s).act)) stops.push({ state: s, offers })
      offers.forEach((o) => next.push(o.to))
    })
    go(next)
  }
  go([initialState])
  return stops
}

export const storyNotes = (stops: readonly Stop[]): ReadonlySet<string> => new Set(stops.flatMap((s) => s.offers.map((o) => o.key)))

export type Sender = Readonly<{ key: string; space: SpaceId; spot: string }>

// Stands just short of a spot, looking at it, so the engine's own focus picks it. A scene's text that came up on
// arrival (the Chiefs meeting's, chiefsMeeting.ts) is put away first, as a player does before walking.
const facing = (g: Game, i: Interactable): Game => {
  const pos = vec(i.x, i.z - Math.min(0.2, i.r / 2))
  const view = angleTo(pos, i)
  return { ...g, panel: g.panel?.buttons.some((b) => b.id.startsWith('note:')) ? g.panel : undefined, pos, facing: view, view, vel: vec(0, 0) }
}

// Everything one spot leads to: the game after using it, after holding it to the end, after skipping any cutscene it
// starts (and using any diegetic choice spots that cutscene unlocks), and after each button on the panels it opens,
// `depth` steps deep.
const outcomes = (g: Game, depth: number): readonly Game[] => [
  g,
  ...(g.cutscene ? outcomes(skipActiveCutscene(g), depth) : []),
  ...(g.holding ? outcomes(tick(g, { dir: vec(0, 0), hold: true }, g.holding.time + 1e-3), depth) : []),
  ...(!g.cutscene && !g.panel && g.staged && depth > 0
    ? available(g).flatMap((spot) => outcomes(interact(facing(g, spot)), depth - 1))
    : []),
  ...(g.panel && depth > 0 ? g.panel.buttons.flatMap((b) => outcomes(press(g, b.id), depth - 1)) : []),
]

// The notes the engine sends at this stop: it enters the space the story routes to, uses every spot there, and keeps
// each note whose story the result lands on. A letter is written in its view; any other stop with no space only has
// the fallback menu, which builds nothing.
// `without` leaves spots out, as if the engine had no such spot.
// A letter home (letters.ts) is written through the letter view wherever the story stands, so its notes are sent by
// picking each line the view offers, the spot being the letter itself.
export const LETTER = 'letter'
const letterSenders = (stop: Stop, g: Game): readonly Sender[] =>
  (g.home?.choices ?? []).flatMap((c) => {
    const landed = press(g, `note:${c.note}`).story
    return stop.offers.filter((o) => isDeepStrictEqual(landed, o.to)).map((o) => ({ key: o.key, space: g.space, spot: LETTER }))
  })

// A fight has no spot to use: its notes are sent by playing it out. From the barfight's opening prompt, every plan of
// the scripted player (barfightBot.ts), the spot being the fight itself.
export const FIGHT = 'fight'
// A play is a few hundred milliseconds of ticks, so each stop's are played once.
const fought = new WeakMap<Stop, readonly State[]>()
const fightSenders = (stop: Stop, arrived: Game): readonly Sender[] => {
  const g = arrived.space === 'pan' ? listen(arrived) : arrived
  if (!available(g).some((s) => s.id === STAND_UP_SPOT.id)) return []
  const landed = fought.get(stop) ?? PLANS.map((p) => playOut(g, p).story)
  fought.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: FIGHT }))
}

// Two panels deep, or at a mission's start as many as its longest ending has notes: a mission played through its scenes'
// menus (the hotel bar, the Major's cabinet) sends one note per menu until it lands where its mission note does.
const depthAt = (s: State): number => Math.max(2, ...(mission(s)?.endings.map((e) => e.applies.length) ?? []))

// The photo lab's notes go as its run plays (photoLab.ts): from the counter, every way in with every method, played by
// the lab's scripted player (photoLabBot.ts), the spot being the counter where the way in is picked. Lucy asks first, in
// her kitchen (kitchen.ts): telling her he will go takes Wade to the counter.
const toBase = (g: Game): Game => (g.space === 'kitchen' && asks(g.story) ? press(g, GO.id) : g)
const METHODS: readonly Method[] = ['crossCheck', 'pullAll']
const labbed = new WeakMap<Stop, readonly State[]>()
const labSenders = (stop: Stop, arrived: Game): readonly Sender[] => {
  const g = toBase(arrived)
  const spot = available(g).find((i) => i.id === LAB_SPOT.id)
  if (!spot) return []
  const staged = skipActiveCutscene(interact(facing(g, spot)))
  const landed =
    labbed.get(stop) ??
    Object.values(WAY_NOTE).flatMap((way) => METHODS.map((m) => playLab(press(staged, `note:${way}`), m).story))
  labbed.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: spot.id }))
}

// The search for Eli is walked, not pressed from one spot: Wade wades from stop to stop through the flooded town and up
// to the help tent and back (trailDrive.ts), so its notes are sent by playing every ending of the mission from the line,
// the spot being the trail itself.
export const TRAIL = 'trail'
const SEARCH = 'searchForEli'
const trailed = new WeakMap<Stop, readonly State[]>()
const trailSenders = (stop: Stop, g: Game): readonly Sender[] => {
  const m = mission(stop.state)
  if (m?.id !== SEARCH || g.space !== 'line') return []
  const landed = trailed.get(stop) ?? m.endings.map((e) => playSearch(startWalk(g), e.applies, endOf(m, e)).game.story)
  trailed.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: TRAIL }))
}

// The Major's cabinet plays on the base (majorsCabinet.ts): searching tonight at Lucy's table takes Wade to the hall
// outside the Major's office, and its notes go as the run plays. Every way in with every getaway is played by the
// cabinet's scripted player (majorsCabinetBot.ts), the spot being the cabinet's dial.
const CABINET = 'theMajorsCabinet'
const GOT_IN: readonly GotIn[] = ['combo', 'forced']
const SEEN: readonly Seen[] = ['seen', 'unseen']
const cabineted = new WeakMap<Stop, readonly State[]>()
const cabinetSenders = (stop: Stop, g: Game): readonly Sender[] => {
  const table = available(g).find((i) => i.id === TABLE_SPOT.id)
  if (mission(stop.state)?.id !== CABINET || !table) return []
  const staged = skipActiveCutscene(interact(facing(g, table)))
  const landed =
    cabineted.get(stop) ??
    GOT_IN.flatMap((how) => SEEN.map((seen) => playCabinet(press(staged, 'note:search'), how, seen).story))
  cabineted.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: 'eielson', spot: DIAL_SPOT.id }))
}

// The hotel bar's set is played, not picked (hotelBar.ts): at Lucy's table, the note that brings the guitar takes Wade
// to the bar's door, and its scripted player (hotelBarBot.ts) plays the set on every stool to the end, then tells Lucy,
// the spot being the set itself.
export const SET = 'set'
const BAR = 'theHotelBar'
const barred = new WeakMap<Stop, readonly State[]>()
const barSenders = (stop: Stop, arrived: Game): readonly Sender[] => {
  const m = mission(stop.state)
  const table = m?.id === BAR && arrived.space === 'kitchen' ? available(arrived).find((i) => i.id === TABLE_SPOT.id) : undefined
  if (!m || !table) return []
  const staged = skipActiveCutscene(interact(facing(arrived, table)))
  const going = m.endings.flatMap((e) => e.applies.slice(0, 1)).find((n) => press(staged, `note:${n}`).bar)
  if (!going) return []
  const landed =
    barred.get(stop) ??
    seats.flatMap((s) => {
      const played = playBar(press(staged, `note:${going}`), s.id)
      if (played.cutscene) return [skipActiveCutscene(played).story]
      return (played.panel?.buttons ?? []).map((b) => press(played, b.id).story)
    })
  barred.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: 'hotelBar', spot: SET }))
}

// The long night is played, not picked (survivalPlay.ts): on the wreck's hillside, once the crash is played out
// (engineOut.ts), the order prompt starts it, and its steady player (nightBot.ts) plays each order with each signal to
// first light, the spot being the night itself.
export const NIGHT = 'night'
const nighted = new WeakMap<Stop, readonly State[]>()
const nightSenders = (stop: Stop): readonly Sender[] => {
  if (mission(stop.state)?.id !== LONG_NIGHT) return []
  const g = resume(stop.state, [0])
  const landed = nighted.get(stop) ?? ORDERS.flatMap((o) => SIGNALS.map((sig) => nightOut(press(g, `note:${o}`), sig).story))
  nighted.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: NIGHT }))
}

// The ski search is skied (skiing.ts): on the slope, each route's note at the prompt puts Wade on skis, and its steady
// skier (skiBot.ts) skis it to the top of the slope, the spot being the slope itself.
export const SLOPE = 'slope'
const SKI = 'theSkiSearch'
const skied = new WeakMap<Stop, readonly State[]>()
const skiSenders = (stop: Stop, g: Game): readonly Sender[] => {
  if (mission(stop.state)?.id !== SKI || g.space !== 'search') return []
  const landed = skied.get(stop) ?? Object.values(ROUTE_NOTES).map((n) => skiOut(press(g, `note:${n}`)).story)
  skied.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: SLOPE }))
}

// Lucy's dig is dug (owensCamp.ts): at the camp, its steady player (digBot.ts) digs each place first, rereads after a
// wrong one and digs the right one, then goes home with Jake, the spot being the dig itself.
export const DIG = 'dig'
const DIG_MISSION = 'lucysDig'
const FIRST_DIGS = ['stove', 'cache', 'marker'] as const
const dug = new WeakMap<Stop, readonly State[]>()
const digSenders = (stop: Stop, g: Game): readonly Sender[] => {
  if (mission(stop.state)?.id !== DIG_MISSION || g.space !== 'owensCamp') return []
  const landed = dug.get(stop) ?? FIRST_DIGS.map((first) => digOut(g, first).story)
  dug.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: DIG }))
}

// The rash plans (burn and gunpoint) are played through their one-handed lead-ins until Lucy intercepts
// (rashPlans.ts): from a3_rash, each plan's steady player (rashBot.ts) plays it out to a3_confession_*.
export const RASH = 'rash'
const rashed = new WeakMap<Stop, readonly State[]>()
const rashSenders = (stop: Stop): readonly Sender[] => {
  if (mission(stop.state)?.id !== RASH_MISSION) return []
  const g = resume(stop.state, [0])
  const landed = rashed.get(stop) ?? RASH_PLANS.map((p) => rashOut(press(g, `note:${p}`)).story)
  rashed.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: RASH }))
}

// Lucy's search of the land office sends all its notes together as she locks up (recordsSearch.ts): its scripted player
// (recordsBot.ts) reads the book in each place, and each note is where the story stood along the path the game sent, the
// spot being the back door.
const searched = new WeakMap<Stop, readonly State[]>()
const recordsSenders = (stop: Stop, g: Game): readonly Sender[] => {
  if (!g.records) return []
  const landed =
    searched.get(stop) ??
    [COUNTER_SPOT.note, MAP_SPOT.note].flatMap((way) => {
      const done = playRecords(g, way)
      const along = done.path.slice(g.path.length).reduce<readonly State[]>((ss, n) => [...ss, follow(ss.at(-1)!, choicesOf(ss.at(-1)!), n)], [stop.state])
      if (!isDeepStrictEqual(along.at(-1), done.story)) throw new Error(`the search of the land office lands off its own path at ${stop.state.scene}`)
      return along.slice(1)
    })
  searched.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: LOCK_SPOT.id }))
}

// Wade's morning at the wreck (wreck.ts): after the fall's yell, its steady player (wreckBot.ts) examines all three
// engine clues one-handed and then wakes Jake to pick wakeJake or keepIt, the spot being the wreck itself.
export const WRECK = 'wreck'
const wrecked = new WeakMap<Stop, readonly State[]>()
const wreckSenders = (stop: Stop, g: Game): readonly Sender[] => {
  if (mission(stop.state)?.id !== WRECK_MISSION || g.space !== 'wreck') return []
  const landed = wrecked.get(stop) ?? CHOICE_NOTES.map((choice) => wreckOut(g, choice).story)
  wrecked.set(stop, landed)
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: WRECK }))
}

// The rash plans are walked, not picked (rashNight.ts): from the prompt, its scripted player (rashBot.ts) plays staying
// out of it to the car and the safe to where Lucy stops Wade, the spot being the plan itself.
export const PLAN = 'plan'
const PLAYED_PLANS = ['none', 'safe'] as const
// Nothing on a plan reads the story's state, so each is played out once, from the first stop asked, and the choices it
// sent are taken from every other (rashNight.test.ts plays them from states that differ).
const plansSent: { choices?: readonly (readonly number[])[] } = {}
const planSenders = (stop: Stop): readonly Sender[] => {
  if (mission(stop.state)?.id !== RASH_MISSION) return []
  const g = resume(stop.state, [0])
  const sent = (plansSent.choices ??= PLAYED_PLANS.map((n) => playRash(g, n).path.slice(g.path.length)))
  const landed = sent.map((ns) => ns.reduce((s, n) => follow(s, choicesOf(s), n), stop.state))
  return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space: g.space, spot: PLAN }))
}

// At the hunting cabin (a3_curly, huntingCabin.ts) the cabin beat plays before the hospital-desk letter opens:
// warn and ignore play their setup cutscene on interact, confront plays out the fight to the car and its cutscene.
const cabinLetter = (g0: Game): Game => {
  const spot = available(g0).find((i) => i.id === CABIN_SPOT.id)
  if (!spot) return g0
  let cur = interact(facing(g0, spot))
  for (let n = 0; cur.scuffle && n < 30 * 60; n++) cur = tick(cur, { dir: vec(0, 0), hold: false }, 1 / 30)
  return cur.cutscene ? skipActiveCutscene(cur) : cur
}

export const sendersAt = (stop: Stop, without: (space: SpaceId, spot: string) => boolean = () => false): readonly Sender[] => {
  const r = route(stop.state, 'story')
  if (openLetter(stop.state)) {
    const g0 = resume(stop.state, [0])
    const g = g0.space === 'huntingCabin' ? cabinLetter(g0) : g0
    return without(g.space, LETTER) ? [] : letterSenders(stop, g)
  }
  if (r.to !== 'space') return [...(without('story', NIGHT) ? [] : nightSenders(stop)), ...(without('story', RASH) ? [] : rashSenders(stop)), ...(without('story', PLAN) ? [] : planSenders(stop))]
  const g = resume(stop.state, [0])
  // The search is played from its start; its spots send nothing on their own.
  if (g.records) return without(g.space, LOCK_SPOT.id) ? [] : recordsSenders(stop, g)
  // An arrival cutscene that unlocks room spots (e.g. the Chiefs meeting hall) is skipped so its spots are exposed.
  const ready = g.cutscene ? skipActiveCutscene(g) : g
  // The space Wade is in, which is not always the one the story routes to: the photo lab is asked in Lucy's kitchen.
  const space = ready.space
  return [...(without(r.space, FIGHT) ? [] : fightSenders(stop, ready)), ...(without(space, NIGHT) ? [] : nightSenders(stop)), ...(without(space, SLOPE) ? [] : skiSenders(stop, ready)), ...(without(space, DIG) ? [] : digSenders(stop, ready)), ...(without(space, WRECK) ? [] : wreckSenders(stop, ready)), ...(without(space, TRAIL) ? [] : trailSenders(stop, ready)), ...(without('eielson', LAB_SPOT.id) ? [] : labSenders(stop, ready)), ...(without('eielson', DIAL_SPOT.id) ? [] : cabinetSenders(stop, ready)), ...(without('hotelBar', SET) ? [] : barSenders(stop, ready)), ...available(ready)
    .filter((i) => !without(space, i.id))
    .flatMap((i) => {
      const at = facing(ready, i)
      if (focus(at)?.id !== i.id) throw new Error(`the probe cannot focus ${space}/${i.id} at ${stop.state.scene}`)
      const landed = outcomes(interact(at), depthAt(stop.state)).map((o) => o.story).filter((s) => s !== stop.state)
      return stop.offers.filter((o) => landed.some((s) => isDeepStrictEqual(s, o.to))).map((o) => ({ key: o.key, space, spot: i.id }))
    })]
}

export const engineSenders = (stops: readonly Stop[], without?: (space: SpaceId, spot: string) => boolean): readonly Sender[] =>
  stops.flatMap((s) => sendersAt(s, without))

// One key per line; blank lines and lines from `#` on are ignored.
export const parseAllowlist = (text: string): readonly string[] =>
  text
    .split('\n')
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean)

// `base` is main's allowlist and `baseMenus` the scenes and missions main's story had. A line not on main's list fails,
// unless its scene or mission is new since main: a new scene the engine has not built yet starts on the list. So may a
// line whose scene's act main's ACTS did not cover (`baseActs`, read from main's notesRatchet.ts; `actOf` names a key's
// act): an act joining the ratchet brings its unbuilt notes with it.
export type Ratchet = Readonly<{
  story: ReadonlySet<string>
  sent: ReadonlySet<string>
  allowed: readonly string[]
  base?: readonly string[]
  baseMenus?: ReadonlySet<string>
  baseActs?: ReadonlySet<string>
  actOf?: (key: string) => string | undefined
}>

const menuOf = (key: string): string => key.slice(0, key.indexOf(':'))

// The act of a key's scene, or of its mission's first scene.
export const keyAct = (key: string): string | undefined => {
  const menu = menuOf(key)
  const scene = missions.find((m) => m.id === menu)?.start ?? menu
  return scenes.find((sc) => sc.id === scene)?.act
}

// Why the ratchet fails, one line per note; empty when it holds.
export const failures = ({ story, sent, allowed, base, baseMenus, baseActs, actOf = keyAct }: Ratchet): readonly string[] => {
  const listed = new Set(allowed)
  return [
    ...[...story].filter((k) => !sent.has(k) && !listed.has(k)).map((k) => `${k}: on a story menu, but no engine path sends it`),
    ...allowed.filter((k) => sent.has(k)).map((k) => `${k}: the engine sends it now; delete it from the allowlist`),
    ...allowed.filter((k) => !story.has(k)).map((k) => `${k}: no Act 1-4 menu offers it; delete it from the allowlist`),
    ...allowed.filter((k, i) => allowed.indexOf(k) !== i).map((k) => `${k}: listed twice`),
    ...(base
      ? allowed
          .filter((k) => !base.includes(k) && (baseMenus === undefined || baseMenus.has(menuOf(k))))
          .filter((k) => baseActs === undefined || baseActs.has(actOf(k) ?? ''))
          .map((k) => `${k}: not on main's allowlist, which may only shrink`)
      : []),
  ]
}
