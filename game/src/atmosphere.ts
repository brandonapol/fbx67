import type { Season } from '../../text-game/src/story.ts'
import type { SpaceId } from './levels.ts'

// Atmospheric particle kinematics for Act 2 freeze-up chimney smoke and Act 3 deep-winter breath vapor
// (docs/art/README.md#moral-weather-act-1-on, #471). Pure functions of time so render.ts stays thin and tests hold.

export const BREATH_PERIOD_S = 3.2
export const BREATH_DURATION_S = 1.6

export type Puff = Readonly<{
  x: number
  y: number
  z: number
  scale: number
  opacity: number
}>

// Periodic exhale plume in front of the player's face at -40°F (`l.breath === true`). Returns undefined between exhales.
export const breathPuff = (
  t: number,
  pos: Readonly<{ x: number; z: number }>,
  facing: number,
  eyeHeight: number,
): Puff | undefined => {
  const phase = ((t % BREATH_PERIOD_S) + BREATH_PERIOD_S) % BREATH_PERIOD_S
  if (phase > BREATH_DURATION_S) return undefined
  const u = phase / BREATH_DURATION_S
  const fwd = 0.24 + u * 0.42
  return {
    x: pos.x + Math.sin(facing) * fwd,
    y: eyeHeight - 0.14 + u * 0.34,
    z: pos.z + Math.cos(facing) * fwd,
    scale: 0.12 + u * 0.28,
    opacity: 0.18 * Math.sin(Math.PI * u),
  }
}

export type Chimney = Readonly<{
  id: string
  x: number
  y: number
  z: number
}>

// Downtown Fairbanks roof chimneys active from freeze-up through deep winter (docs/art/README.md: "from 1 September
// ice in the puddles, chimney smoke and the birches turned"). Coordinates match buildings in downtown.ts.
const DOWNTOWN_CHIMNEYS: readonly Chimney[] = [
  { id: 'silverPan', x: 31, y: 6.2, z: 40 },
  { id: 'ptarmigan', x: 14, y: 5.7, z: 41 },
  { id: 'nordale', x: 28, y: 11.2, z: 71 },
  { id: 'coop', x: 48, y: 8.2, z: 71 },
  { id: 'nlCafe', x: 12, y: 4.7, z: 71 },
  { id: 'landOffice', x: 107, y: 7.2, z: 71 },
  { id: 'boardingHouse', x: 134, y: 7.2, z: 89 },
]

export const chimneysFor = (space: SpaceId, season: Season): readonly Chimney[] => {
  if (space !== 'downtown') return []
  if (season !== 'freezeup' && season !== 'winter') return []
  return DOWNTOWN_CHIMNEYS
}

export const SMOKE_PUFFS_PER_CHIMNEY = 5
export const SMOKE_CYCLE_S = 6.0

// Straight-rising pale wood/coal chimney smoke in calm subarctic air, drifting gently east.
export const smokePuffAt = (c: Chimney, index: number, t: number): Puff => {
  const offset = (index / SMOKE_PUFFS_PER_CHIMNEY) * SMOKE_CYCLE_S
  const u = (((t + offset) % SMOKE_CYCLE_S) + SMOKE_CYCLE_S) % SMOKE_CYCLE_S / SMOKE_CYCLE_S
  return {
    x: c.x + u * 1.4,
    y: c.y + u * 7.5,
    z: c.z + Math.sin(u * Math.PI * 2 + index) * 0.18,
    scale: 0.35 + u * 1.15,
    opacity: 0.26 * (1 - u) * Math.min(1, u * 5),
  }
}
