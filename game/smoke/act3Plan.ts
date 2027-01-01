import type { SceneId } from '../../text-game/src/types.ts'
import type { SpaceId } from '../src/levels.ts'
import { spaces } from '../src/levels.ts'
import type { Game } from '../src/prologue.ts'
import { nextPress } from '../src/survivalPlay.ts'
import { CRASH_TIME } from '../src/engineOut.ts'
import { REACH, REACH_AT, playing, timeOf } from '../src/brokenArm.ts'
import { skiTarget } from '../src/skiBot.ts'
import { nextSpot, wayTo } from '../src/digBot.ts'
import { nextWreckSpot, wayToWreck } from '../src/wreckBot.ts'
import { rashNext } from '../src/rashBot.ts'
import { available, focus } from '../src/prologue.ts'
import { yawTo } from './act1Plan.ts'
import type { Step } from './act2Plan.ts'
import { nextStep as act2Step } from './act2Plan.ts'

export { bands, label } from './act1Plan.ts'
export type { Step } from './act2Plan.ts'
export { beatName, isBeat } from './act2Plan.ts'

// How long a wait on the night lasts when nothing is under way: the fire burns and the night counts on meanwhile.
export const NIGHT_WAIT = 1

// What a player does next: Act 2's planner (act2Plan.ts), but on the long night the button its steady player presses
// next (survivalPlay.ts, nextPress) as that button's key, or a wait while it lets the night run (to the end of the task
// under way); and on skis, steering for the next point along the route (skiBot.ts), past the panel at the first smell of
// smoke. The run still takes every first choice: fire first, smoke, and the ridge. The crash before the night plays out:
// a wait to its end, nothing in it is played (engineOut.ts). So do Wade's fall at the wreck and the splint (brokenArm.ts).
// On a rash plan it is the plan's own player (rashBot.ts).
export const nextStep = (g: Game): Step => {
  if (g.cutscene) return { kind: 'key', key: 'Enter' }
  if (g.crash !== undefined) return { kind: 'wait', seconds: Math.max(CRASH_TIME - g.crash, 1 / 30) }
  if (playing(g.arm)) return { kind: 'wait', seconds: Math.max(timeOf(g.arm.beat) - g.arm.t, 1 / 30) }
  if (g.night) {
    const id = nextPress(g.night)
    const i = id === undefined ? -1 : (g.panel?.buttons.findIndex((b) => b.id === id) ?? -1)
    return i >= 0 ? { kind: 'key', key: String(i + 1) } : { kind: 'wait', seconds: g.night.doing ? Math.max(g.night.doing.left, 1 / 30) : NIGHT_WAIT }
  }
  if (g.ski && !g.panel) {
    const to = skiTarget(g.ski.route, g.pos)
    return { kind: 'steer', x: to.x, z: to.z, getUp: false }
  }
  if (g.rashNight && !g.panel) return rashNext(g)
  // At Owen's camp Lucy walks the camp's ways (digBot.ts) to the first choice's spot, the stove; after a wrong dig to
  // the spot the letter names; then back to Jake.
  if (g.space === 'owensCamp' && !g.panel && !g.holding) {
    const id = nextSpot(g)
    const spot = available(g).find((i) => i.id === id)
    if (spot && focus(g)?.id === spot.id) return { kind: 'interact', spot: spot.id, hold: spot.hold !== undefined }
    if (spot) {
      const points = wayTo(g.pos, id!).map((p) => [p.x, p.z] as const)
      const end = points.at(-1)!
      return { kind: 'walk', spot: spot.id, points, yaw: yawTo({ x: end[0], z: end[1] }, spot) }
    }
  }
  // At the wreck Wade walks in to the hatch and reaches (brokenArm.ts); the fall and the splint are waits, above.
  const reach = g.space === 'wreck' && !g.panel ? available(g).find((i) => i.id === REACH) : undefined
  if (reach) return focus(g)?.id === REACH ? { kind: 'interact', spot: REACH, hold: false } : { kind: 'walk', spot: REACH, points: [[REACH_AT.x, REACH_AT.z]], yaw: yawTo(REACH_AT, reach) }
  // After the splint, Wade examines all three engine clues one-handed, then walks back to Jake (wreckBot.ts).
  if (g.space === 'wreck' && g.wreck && !g.panel && !g.holding && g.staged !== 'a3_wreck_jake') {
    const id = nextWreckSpot(g)
    const spot = available(g).find((i) => i.id === id)
    if (spot && focus(g)?.id === spot.id) return { kind: 'interact', spot: spot.id, hold: false }
    if (spot) {
      const points = wayToWreck(g.pos, id!).map((p) => [p.x, p.z] as const)
      const end = points.at(-1)!
      return { kind: 'walk', spot: spot.id, points, yaw: yawTo({ x: end[0], z: end[1] }, spot) }
    }
  }
  return act2Step(g)
}

// Act 3 played as the smoke test plays it: from where the Act 2 run reaches Act 3's first scene to Act 4's first
// scene, every choice the first. Act 1's planner says what a player does next (act1Plan.ts, nextStep); act3Plan.test.ts
// proves it headless, and act3.test.ts does the same steps in the browser. The a3_camp start the prologue's run opens
// (starts.ts) is another path; this one is the Act 2 run's, so the three act runs are one playthrough, and on it the
// heat alone sets each beat's band.
export const ACT3_FIRST: SceneId = 'a3_camp'

export const ACT3_PATH = Array.from({ length: 47 }, () => 1).join(',')

// The same path on past the fall at the wreck, where the story has Wade one-handed (oneHandPose.ts), and the poses that
// show it.
export const SLUNG_PATH = Array.from({ length: 55 }, () => 1).join(',')

export const slungPoses = ['sling', 'sling_smoke'] as const

export const ACT4_FIRST: SceneId = 'a4_news'

// The Act 3 spaces are levels.ts's spaces of that act. The crash and the long night play on the wreck's hillside
// (`wreck`, engineOut.ts), the search's ridge on its slope (`search`, skiing.ts), and the safe in the
// munitions bunker, the barracks and on Cushman Street (rashNight.ts); the rest of the act plays as panels
// over the story backdrop, and its beats are its places
// (act2Plan.ts, isBeat). A space built for an Act 3 place joins this list, the run visits it, and docs/perf.md budgets
// it.
export const act3Spaces: readonly SpaceId[] = Object.values(spaces)
  .filter((s) => s.act === 'Act 3: Deep Winter')
  .map((s) => s.id)

// The probe pose each space Act 3 plays in has its frame taken from (src/probe.ts).
export const poseFor: Readonly<Partial<Record<SpaceId, string>>> = {
  story: 'story',
  wreck: 'wreck',
  search: 'search',
  owensCamp: 'owensCamp',
  curlysHangar: 'curlysHangar',
  tollivers: 'tollivers',
  winterKitchen: 'winterKitchen',
  barracks: 'barracks',
  post: 'post',
  hospital: 'hospital',
  hospitalLot: 'hospitalLot',
  igloo: 'igloo',
  rashBarracks: 'rashBarracks',
  cushman: 'cushman',
  huntingCabin: 'huntingCabin',
}

// More frames of a space the run visits, by pose, each in every band: the smoke Wade follows, from both of the search's
// routes. The visit is from the Act 3 start, before Lucy's signal, so it is the least there ever is to see: the thread.
export const alsoFor: Readonly<Partial<Record<SpaceId, readonly string[]>>> = {
  search: ['search_smoke_ridge', 'search_smoke_creek'],
}

// The beats of the run, in order: the first scene at each place on the path, by its beat's name (act2Plan.ts, beatName),
// including a3_hangar in Curly's hangar and the safe's spaces.
export const act3Beats: readonly string[] = [
  'a3_camp',
  'a3_crash',
  'a3_search',
  'a3_arm',
  'a3_home',
  'a3_curly',
  'a3_hangar',
  'a3_hangar_curlysHangar',
  'a3_eli',
  'a3_rash',
  'a3_rash_safe',
  'a3_rash_safe_rashBarracks',
  'a3_rash_safe_cushman',
  'a3_confession_safe',
  'a3_joan',
]
