import type { State } from '../../text-game/src/types.ts'
import { menu, mission, place } from '../../text-game/src/story.ts'
import type { Interaction, Offer } from './oneHand.ts'
import { offer, playable } from './oneHand.ts'

// The rash plans: burn and gunpoint (docs/acts/act3-missions.md, section 5; issue #227).
//
// Wade's arm is in a sling from a3_arm on (oneHand.ts, #88): driving a stick shift and shooting a rifle are ruled out
// as playable verbs. Each plan opens on a staged one-handed beat the player watches — grinding the gears until the
// borrowed truck stalls in the ruts on the cabin road, or catching the rifle strap on the cast behind a spruce outside
// Tolliver's house — and then hands over on foot.
//
// Lucy has followed him and always intercepts:
//   1. at a line before the target that every way forward crosses (progress >= INTERCEPT_LINE),
//   2. on the lead-in's own timer (elapsed >= INTERCEPT_TIME),
//   3. on turning back past the start (turnBack), because she is behind him.
//
// No verb finishes a plan: there is no drive, pour, light, aim or fire verb, and neither the cabin nor Tolliver is
// ever in reach. Being spotted (headlights on the cabin road, or a streetlight / neighbor's window outside the house)
// is a retry from the post-staged checkpoint, never an ending (docs/story-api.md, Rule 4). The mission's notes go only
// at Lucy's interception, landing on a3_confession_burn or a3_confession_gun.

export const MISSION = 'theRashPlan'

export type Plan = 'burn' | 'gunpoint'
export const PLANS: readonly Plan[] = ['burn', 'gunpoint']

export type Stage = 'staged' | 'foot'
export type Verb = 'advance' | 'cover' | 'turnBack'
export type InterceptReason = 'line' | 'timer' | 'back'
export type BustReason = 'headlights' | 'streetlight'

export type Doing = Readonly<{ verb: Verb; left: number; total: number }>

export type Rash = Readonly<{
  plan: Plan
  // True when started from a3_rash (the mission's start), so interception sends [plan, 'go']; false when entered
  // directly at a3_rash_burn or a3_rash_gun (e.g. from Dottie's café or a deep link), where only 'go' remains.
  fromMission: boolean
  stage: Stage
  stagedAt: number
  elapsed: number
  progress: number
  covered: boolean
  doing?: Doing
  busted?: BustReason
  intercepted?: InterceptReason
}>

export type Button = Readonly<{ id: string; label: string }>
export type RashPanel = Readonly<{ kind: 'story' | 'busted'; title: string; text: string; buttons: readonly Button[] }>

// --- Tuning ----------------------------------------------------------------------------------------------------------

// Seconds for the one-handed staged beat before Wade takes over on foot (checkpoint 2).
export const STAGED_TIME = 6

// Steps forward before Lucy's interception line; the cabin and Tolliver are never in reach.
export const INTERCEPT_LINE = 3

// Seconds on foot before Lucy intercepts on the lead-in's own timer (cabin coming into sight / headlights turning in).
export const INTERCEPT_TIME = 18

// Hazard window on foot: patrol headlights sweeping the cabin road, or a streetlight and neighbor's window on the lot.
export const HAZARD_START = 7
export const HAZARD_END = 11

export const STEP_SECONDS: Readonly<Record<Verb, number>> = {
  advance: 2,
  cover: 4,
  turnBack: 1,
}

// --- One-handed rules (#88) ------------------------------------------------------------------------------------------

// The ruled-out interaction each plan stages instead of offering as a verb.
export const ruledOutInteraction = (plan: Plan): Interaction => (plan === 'burn' ? 'driveStick' : 'shootRifle')

// What oneHand.ts gives for that interaction at this state: always `{ kind: 'instead', via: 'staged' }` once the arm
// is broken.
export const stagedAlternative = (s: State, plan: Plan): Offer => offer(s, ruledOutInteraction(plan), ['staged'])

// The only movement/stealth interactions this mission ever uses; neither driveStick nor shootRifle is among them.
export const PLAN_INTERACTIONS: readonly Interaction[] = ['step', 'cover']

export const allowedInteractions = (s: State): readonly Interaction[] => playable(s, PLAN_INTERACTIONS)

// --- Start -----------------------------------------------------------------------------------------------------------

const isPlan = (note: string): note is Plan => (PLANS as readonly string[]).includes(note)

const fresh = (plan: Plan, fromMission: boolean): Rash => ({
  plan,
  fromMission,
  stage: 'staged',
  stagedAt: 0,
  elapsed: 0,
  progress: 0,
  covered: false,
})

// Starts the lead-in from a3_rash (the mission's prompt) without sending the note yet: the story waits until Lucy
// intercepts.
export const begins = (s: State, note: string): Rash | undefined => {
  if (mission(s)?.id !== MISSION || !isPlan(note)) return undefined
  return fresh(note, true)
}

// Starts the lead-in when arriving directly at the cabin road or Tolliver's house with the lead-in's single 'go'
// option (from Dottie's café or a deep link), read from place(s) and menu(s) rather than scene ids.
export const beginsAtScene = (s: State): Rash | undefined => {
  const opts = menu(s).options
  if (opts.length !== 1 || opts[0]?.note !== 'go') return undefined
  const p = place(s)
  if (p === 'tolliversCabin') return fresh('burn', false)
  if (p === 'tolliversHouse') return fresh('gunpoint', false)
  return undefined
}

// --- Queries ---------------------------------------------------------------------------------------------------------

export const intercepted = (r: Rash): boolean => r.intercepted !== undefined

export const hazardActive = (r: Rash): boolean =>
  r.stage === 'foot' && !r.busted && !r.intercepted && r.elapsed >= HAZARD_START && r.elapsed < HAZARD_END

export const verbs = (r: Rash): readonly Verb[] =>
  r.stage !== 'foot' || r.doing || r.busted || r.intercepted ? [] : ['advance', 'cover', 'turnBack']

// The scene notes to send at Lucy's interception, read from the story's own mission / menu definitions.
export const sceneNotes = (s: State, r: Rash): readonly string[] => {
  if (r.fromMission) {
    const ending = mission(s)?.endings.find((e) => e.note === r.plan)
    if (!ending) throw new Error(`${MISSION} has no ending ${r.plan}`)
    return ending.applies
  }
  const go = menu(s).options[0]?.note
  if (!go) throw new Error(`${s.scene} has no follow-up note`)
  return [go]
}

// --- Transitions -----------------------------------------------------------------------------------------------------

const bustFor = (plan: Plan): BustReason => (plan === 'burn' ? 'headlights' : 'streetlight')

export const retry = (r: Rash): Rash => ({
  ...r,
  stage: 'foot',
  stagedAt: STAGED_TIME,
  elapsed: 0,
  progress: 0,
  covered: false,
  doing: undefined,
  busted: undefined,
  intercepted: undefined,
})

export const act = (r: Rash, v: Verb): Rash => {
  if (!verbs(r).includes(v)) return r
  if (v === 'advance' && hazardActive(r)) return { ...r, covered: false, doing: undefined, busted: bustFor(r.plan) }
  const total = STEP_SECONDS[v]
  return { ...r, covered: v === 'cover', doing: { verb: v, left: total, total } }
}

export const press = (r: Rash, id: string): Rash => {
  if (!id.startsWith('rash:')) return r
  const rest = id.slice(5)
  if (rest === 'retry') return r.busted ? retry(r) : r
  return act(r, rest as Verb)
}

export const step = (r: Rash, dt: number): Rash => {
  if (r.busted || r.intercepted || dt <= 0) return r
  if (r.stage === 'staged') {
    const stagedAt = r.stagedAt + dt
    if (stagedAt < STAGED_TIME) return { ...r, stagedAt }
    return { ...r, stage: 'foot', stagedAt: STAGED_TIME, elapsed: 0, progress: 0, covered: false }
  }
  const prevElapsed = r.elapsed
  const elapsed = prevElapsed + dt
  // Walking in the open when the hazard window opens busts the player: retry from the post-staged checkpoint.
  if (r.doing?.verb === 'advance' && !r.covered && elapsed >= HAZARD_START && prevElapsed < HAZARD_END) {
    return { ...r, elapsed, doing: undefined, busted: bustFor(r.plan) }
  }
  let next: Rash = { ...r, elapsed }
  if (r.doing) {
    const left = r.doing.left - dt
    if (left > 0) {
      next = { ...next, doing: { ...r.doing, left } }
    } else if (r.doing.verb === 'turnBack') {
      return { ...next, doing: undefined, intercepted: 'back' }
    } else if (r.doing.verb === 'advance') {
      const progress = r.progress + 1
      next = { ...next, progress, doing: undefined }
      if (progress >= INTERCEPT_LINE) return { ...next, intercepted: 'line' }
    } else {
      next = { ...next, covered: false, doing: undefined }
    }
  }
  if (next.elapsed >= INTERCEPT_TIME) return { ...next, doing: undefined, intercepted: 'timer' }
  return next
}

// --- Panel presentation ----------------------------------------------------------------------------------------------

const STAGED_TEXT: Readonly<Record<Plan, readonly [string, string]>> = {
  burn: [
    'Two in the morning on the cabin road. Steering with your knee, reaching across the stick with your good hand — the gears grind on every shift.',
    'The truck bucks in the ruts and stalls dead. It will not catch again. One kerosene can in your good hand; the second stays by the door.',
  ],
  gunpoint: [
    'In the dark behind a spruce at the edge of the lot. The borrowed rifle hangs off your good shoulder.',
    'You try bringing it up once. The strap catches on the cast and the stock will not come to your shoulder; you let it hang again against your hip.',
  ],
}

const FOOT_TEXT: Readonly<Record<Plan, Readonly<{ idle: string; hazard: string; busted: string }>>> = {
  burn: {
    idle: 'On foot down the dark cabin road with the single can of kerosene in your good hand.',
    hazard: 'Headlights crest the rise behind you, sweeping the ruts.',
    busted: 'The headlights catch you in the middle of the road with the kerosene can.',
  },
  gunpoint: {
    idle: 'Waiting in the spruce shadow off the road, the rifle slung useless against your hip.',
    hazard: 'A porch light clicks on next door and the streetlight washes the curb.',
    busted: 'You step out into the streetlight with the rifle hanging off your shoulder.',
  },
}

const VERB_LABELS: Readonly<Record<Plan, Readonly<Record<Verb, string>>>> = {
  burn: {
    advance: 'Walk further down the cabin road',
    cover: 'Step into the spruce until the lights pass',
    turnBack: 'Turn back toward the highway',
  },
  gunpoint: {
    advance: 'Move closer to the driveway',
    cover: 'Keep low behind the spruce',
    turnBack: 'Turn back down the street',
  },
}

const DOING_TEXT: Readonly<Record<Plan, Readonly<Record<Verb, string>>>> = {
  burn: {
    advance: 'Walking down the rutted road with the kerosene can…',
    cover: 'Crouching in the spruce out of the headlights…',
    turnBack: 'Heading back past the stalled truck…',
  },
  gunpoint: {
    advance: 'Edging along the spruce line toward the driveway…',
    cover: 'Holding still in the dark behind the spruce…',
    turnBack: 'Backing away down the street…',
  },
}

const planTitle = (s: State, plan: Plan): string =>
  mission(s)?.title ?? (plan === 'burn' ? 'Kerosene' : 'Borrowed Rifle')

export const panelOf = (s: State, r: Rash): RashPanel => {
  const title = planTitle(s, r.plan)
  if (r.busted) {
    return {
      kind: 'busted',
      title,
      text: FOOT_TEXT[r.plan].busted,
      buttons: [{ id: 'rash:retry', label: 'Try again' }],
    }
  }
  if (r.stage === 'staged') {
    const [early, late] = STAGED_TEXT[r.plan]
    const text = r.stagedAt < STAGED_TIME / 2 ? early : late
    return { kind: 'story', title, text, buttons: [] }
  }
  const hazard = hazardActive(r)
  const base = hazard ? FOOT_TEXT[r.plan].hazard : FOOT_TEXT[r.plan].idle
  const action = r.doing ? `${DOING_TEXT[r.plan][r.doing.verb]} ${Math.ceil(r.doing.left)} s` : ''
  const text = [base, action].filter(Boolean).join('\n\n')
  const buttons = verbs(r).map((v) => ({ id: `rash:${v}`, label: VERB_LABELS[r.plan][v] }))
  return { kind: 'story', title, text, buttons }
}

// --- Steady player for headless runs (rashBot.ts, notesRatchet.ts) ---------------------------------------------------

export const nextPress = (r: Rash): string | undefined => {
  if (r.intercepted) return undefined
  if (r.busted) return 'rash:retry'
  if (r.stage === 'staged' || r.doing) return undefined
  return hazardActive(r) ? 'rash:cover' : 'rash:advance'
}
