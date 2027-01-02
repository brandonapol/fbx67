import type { Season } from '../../text-game/src/story.ts'
import type { Prop, SpaceId } from './levels.ts'
import type { PickupLoad } from './vehicles.ts'
import { PERIOD_PAINTS, pickup1967, sedan1967 } from './vehicles.ts'
import type { Look } from './ambient.ts'
import type { Vec } from './world.ts'
import { add, distance, normalize, scale, sub, vec } from './world.ts'

// Living 1967 downtown Fairbanks traffic and ambient sidewalk strollers (#618).
// Pure data and deterministic kinematic helpers; render.ts builds lightweight dynamic groups
// once per space load and updates transforms each frame without rebuilding the scene.

export type TrafficKind = 'sedan' | 'pickup'

export type TrafficRoute = Readonly<{
  id: string
  kind: TrafficKind
  paint: string
  load?: PickupLoad
  from: Vec
  to: Vec
  speed: number
  // Initial normalized loop position in [0, 1) so t = 0 poses are spread cleanly across town.
  phase: number
}>

export type TrafficPose = Readonly<{
  at: Vec
  yaw: number
  along: number
  speed: number
  yielding: boolean
}>

// Yield tuning: cars notice a player in their lane up to 6.5 m ahead and ease smoothly
// to a full stop 3.5 m before the player's position (clearing the ~2.5 m front bumper).
export const YIELD_DISTANCE = 6.5
export const STOP_GAP = 3.5
export const YIELD_LANE_HALF = 2.1

// Gentle 1967 traffic cruising Second Ave (eastbound/westbound center lanes, clearing curb-parked cars)
// and Cushman St (southbound/northbound center lanes, staying south of First Ave and clear of the bridge walkout).
export const TRAFFIC_ROUTES: readonly TrafficRoute[] = [
  {
    id: 'secondEast',
    kind: 'sedan',
    paint: PERIOD_PAINTS.cream,
    from: vec(-48, 56.95),
    to: vec(188, 56.95),
    speed: 4.6,
    phase: 0.12,
  },
  {
    id: 'secondWest',
    kind: 'pickup',
    paint: PERIOD_PAINTS.slateBlue,
    load: 'tarp',
    from: vec(188, 55.05),
    to: vec(-48, 55.05),
    speed: 4.2,
    phase: 0.35,
  },
  {
    id: 'cushmanSouth',
    kind: 'sedan',
    paint: PERIOD_PAINTS.forestGreen,
    from: vec(-0.98, 10),
    to: vec(-0.98, 132),
    speed: 4.0,
    phase: 0.62,
  },
  {
    id: 'cushmanNorth',
    kind: 'pickup',
    paint: PERIOD_PAINTS.ochre,
    load: 'lumber',
    from: vec(0.98, 132),
    to: vec(0.98, 10),
    speed: 3.8,
    phase: 0.18,
  },
]

// Traffic and sidewalk strollers run only in dry/non-flood downtown Fairbanks (never in flood, line, or cushman).
export const shouldRunTraffic = (space: SpaceId, season: Season): boolean =>
  space === 'downtown' && season !== 'flood'

// Canonical local props (+z forward, y = 0 ground) for a moving vehicle. Non-solid because it yields to the player.
export const trafficProps = (route: TrafficRoute): readonly Prop[] =>
  route.kind === 'pickup'
    ? pickup1967({ paint: route.paint, width: 1.82, load: route.load, solid: false })
    : sedan1967({ paint: route.paint, solid: false })

const wrapMod = (v: number, m: number): number => ((v % m) + m) % m

// Deterministic pose for a traffic vehicle at `time` seconds, yielding smoothly if `playerPos` is ahead in its lane.
export const trafficPose = (
  route: TrafficRoute,
  time: number,
  playerPos?: Vec,
  reduced = false,
): TrafficPose => {
  const len = distance(route.from, route.to)
  const dir = normalize(sub(route.to, route.from))
  const yaw = Math.atan2(dir.x, dir.z)
  const effTime = reduced ? 0 : Math.max(0, time)
  const rawAlong = wrapMod(route.phase * len + effTime * route.speed, len)

  let along = rawAlong
  let speed = reduced ? 0 : route.speed
  let yielding = false

  if (playerPos) {
    const rel = sub(playerPos, route.from)
    const playerAlong = rel.x * dir.x + rel.z * dir.z
    const playerLat = Math.abs(rel.x * dir.z - rel.z * dir.x)

    if (playerLat <= YIELD_LANE_HALF && playerAlong >= 0 && playerAlong <= len) {
      const stopAt = Math.max(0, playerAlong - STOP_GAP)
      const brakeStart = Math.max(0, playerAlong - YIELD_DISTANCE)
      const brakeSpan = stopAt - brakeStart
      const releaseAt = playerAlong + 2.5

      if (rawAlong >= brakeStart && rawAlong <= releaseAt) {
        yielding = true
        if (brakeSpan <= 1e-6) {
          along = stopAt
          speed = 0
        } else {
          // Smooth quadratic deceleration over [brakeStart, brakeStart + 2 * brakeSpan]:
          // continuous position and velocity at entry (u = 0), zero velocity at u = 2 (along = stopAt),
          // and held stopped at stopAt while rawAlong <= releaseAt.
          const u = (rawAlong - brakeStart) / brakeSpan
          if (u >= 2) {
            along = stopAt
            speed = 0
          } else {
            along = brakeStart + brakeSpan * (u - 0.25 * u * u)
            speed = reduced ? 0 : route.speed * Math.max(0, 1 - 0.5 * u)
          }
        }
      }
    }
  }

  return {
    at: add(route.from, scale(dir, along)),
    yaw,
    along,
    speed,
    yielding,
  }
}

// --- Ambient strolling townsfolk loops along First and Second Ave sidewalks ---

export type StrollerLoop = Readonly<{
  id: string
  from: Vec
  to: Vec
  speed: number
  phase: number
  // Sidewalk-safe lateral sidestep direction (unit vector pointing away from doorways/curbs).
  yieldSide: -1 | 1
  look: Look
}>

export type StrollerPose = Readonly<{
  at: Vec
  yaw: number
  speed: number
  yielding: boolean
}>

export const STROLLER_LOOPS: readonly StrollerLoop[] = [
  {
    id: 'strollerFirstEast',
    from: vec(12, 3.4),
    to: vec(68, 3.4),
    speed: 1.05,
    phase: 0.15,
    yieldSide: -1,
    look: { coat: '#4e6058', skin: '#d8aa86', hair: '#3b2c20', height: 1.74 },
  },
  {
    id: 'strollerFirstWest',
    from: vec(-46, 3.4),
    to: vec(-10, 3.4),
    speed: 0.95,
    phase: 0.55,
    yieldSide: -1,
    look: { coat: '#6a5846', skin: '#e0b492', hair: '#685038', height: 1.66 },
  },
  {
    id: 'strollerSecondSouth',
    from: vec(16, 61.6),
    to: vec(54, 61.6),
    speed: 1.0,
    phase: 0.72,
    yieldSide: -1,
    look: { coat: '#525c6a', skin: '#d2a07c', hair: '#2a221c', height: 1.79 },
  },
  {
    id: 'strollerSecondNorth',
    from: vec(90, 50.4),
    to: vec(146, 50.4),
    speed: 1.05,
    phase: 0.3,
    yieldSide: 1,
    look: { coat: '#76564a', skin: '#deb290', hair: '#4a3626', height: 1.64 },
  },
]

const STROLLER_YIELD_AHEAD = 2.0
const STROLLER_YIELD_WIDE = 0.85
const STROLLER_SIDESTEP = 0.45

// Deterministic ping-pong stroll along a sidewalk segment, gently sidestepping if the player is directly ahead.
export const strollerPose = (
  loop: StrollerLoop,
  time: number,
  playerPos?: Vec,
  reduced = false,
): StrollerPose => {
  const len = distance(loop.from, loop.to)
  const axis = normalize(sub(loop.to, loop.from))
  const effTime = reduced ? 0 : Math.max(0, time)
  const cycle = 2 * len
  const d = wrapMod(loop.phase * cycle + effTime * loop.speed, cycle)
  const forward = d < len
  const along = forward ? d : cycle - d
  const dir = forward ? axis : scale(axis, -1)
  const yaw = Math.atan2(dir.x, dir.z)
  const baseAt = add(loop.from, scale(axis, along))

  let at = baseAt
  let yielding = false

  if (playerPos) {
    const rel = sub(playerPos, baseAt)
    const ahead = rel.x * dir.x + rel.z * dir.z
    const lat = Math.abs(rel.x * dir.z - rel.z * dir.x)
    if (ahead > -0.3 && ahead < STROLLER_YIELD_AHEAD && lat < STROLLER_YIELD_WIDE) {
      yielding = true
      const perp = vec(-axis.z, axis.x)
      const blend = Math.max(0, Math.min(1, 1 - Math.abs(ahead - 0.6) / STROLLER_YIELD_AHEAD))
      at = add(baseAt, scale(perp, loop.yieldSide * STROLLER_SIDESTEP * blend))
    }
  }

  return {
    at,
    yaw,
    speed: reduced ? 0 : loop.speed,
    yielding,
  }
}
