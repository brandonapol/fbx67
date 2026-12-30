import type { Clock } from '../../text-game/src/types.ts'
import type { Season } from '../../text-game/src/story.ts'
import type { SpaceId } from './levels.ts'
import type { Building, Rect } from './downtown.ts'
import { blocks, buildings } from './downtown.ts'
import { stageOf } from './freezeup.ts'

// Act 2/3 winter snow-load roof caps, eave cornices, and storefront awning snow pads for downtown Fairbanks
// (docs/art/README.md, #471). Pure data derived from downtown.ts so render.ts stays thin and tests hold.

// Matte dry subarctic snow: roughness >= 0.75 and muted cool-white albedo (every RGB channel <= 90% white).
export const SNOW_ROUGHNESS = 0.84
export const SNOW_ALBEDO_CAP = '#d4dce4'
export const SNOW_ALBEDO_CORNICE = '#ccd5df'
export const SNOW_ALBEDO_AWNING = '#d0d8e2'

// Storefront awning snow pads sit at 3.15 m — clear of 2.2 m doors, walk paths, and 2.0 m smoke camera lenses.
export const AWNING_CLEARANCE_Y = 3.15
const BASE_ROOF_SNOW_H = 0.08

export type SnowOverlayKind = 'roofCap' | 'cornice' | 'awning'

export type SnowOverlay = Readonly<{
  id: string
  kind: SnowOverlayKind
  box: Readonly<{ x: number; z: number; w: number; d: number }>
  y: number
  h: number
  color: string
  roughness: number
  solid: false
}>

// Normalized roof snow-load depth in [0, 1]: 0 before the first staying snow (Oct 10), moderate in late freeze-up,
// full in deep winter. Breakup has no roof snow-load layer.
export const snowLoadDepth = (season: Season, clock?: Clock): number => {
  if (season === 'winter') return 1
  if (season !== 'freezeup') return 0
  const stage = stageOf(season, clock)
  return stage === 'snow' || stage === 'skim' ? 0.55 : 0
}

const rectBox = (r: Rect) => ({ x: (r[0] + r[1]) / 2, z: (r[2] + r[3]) / 2, w: r[1] - r[0], d: r[3] - r[2] })

const buildingOverlays = (b: Building, depth: number): readonly SnowOverlay[] => {
  const [x0, x1, z0, z1] = b.rect
  const out: SnowOverlay[] = []
  const capH = 0.16 + 0.18 * depth
  const inset = 0.15
  out.push({
    id: `${b.id}-roof-cap`,
    kind: 'roofCap',
    box: rectBox([x0 + inset, x1 - inset, z0 + inset, z1 - inset]),
    y: b.h + BASE_ROOF_SNOW_H,
    h: capH,
    color: SNOW_ALBEDO_CAP,
    roughness: SNOW_ROUGHNESS,
    solid: false,
  })

  if (b.door && b.h <= 16) {
    const overhang = 0.35
    const corniceH = 0.14 + 0.1 * depth
    const d = b.door
    const corniceRect: Rect | undefined =
      d.z === z0
        ? [x0 + 0.1, x1 - 0.1, z0 - overhang, z0 + 0.15]
        : d.z === z1
          ? [x0 + 0.1, x1 - 0.1, z1 - 0.15, z1 + overhang]
          : d.x === x0
            ? [x0 - overhang, x0 + 0.15, z0 + 0.1, z1 - 0.1]
            : d.x === x1
              ? [x1 - 0.15, x1 + overhang, z0 + 0.1, z1 - 0.1]
              : undefined
    if (corniceRect) {
      out.push({
        id: `${b.id}-cornice`,
        kind: 'cornice',
        box: rectBox(corniceRect),
        y: b.h - 0.02,
        h: corniceH,
        color: SNOW_ALBEDO_CORNICE,
        roughness: SNOW_ROUGHNESS,
        solid: false,
      })
    }

    // Storefront awning snow cap over north/south avenue entrances on low- and mid-rise buildings.
    if ((d.z === z0 || d.z === z1) && b.h >= 4.5 && b.h <= 11) {
      const span = Math.min(4.2, x1 - x0 - 1.2)
      if (span >= 1.8) {
        const cx = Math.max(x0 + 0.6 + span / 2, Math.min(x1 - 0.6 - span / 2, d.x))
        const proj = 0.85
        const awRect: Rect =
          d.z === z0 ? [cx - span / 2, cx + span / 2, z0 - proj, z0] : [cx - span / 2, cx + span / 2, z1, z1 + proj]
        out.push({
          id: `${b.id}-awning`,
          kind: 'awning',
          box: rectBox(awRect),
          y: AWNING_CLEARANCE_Y,
          h: 0.1 + 0.08 * depth,
          color: SNOW_ALBEDO_AWNING,
          roughness: SNOW_ROUGHNESS,
          solid: false,
        })
      }
    }
  }

  return out
}

const blockOverlay = (b: (typeof blocks)[number], depth: number): SnowOverlay => {
  const [x0, x1, z0, z1] = b.rect
  const inset = 0.25
  return {
    id: `${b.id}-roof-cap`,
    kind: 'roofCap',
    box: rectBox([x0 + inset, x1 - inset, z0 + inset, z1 - inset]),
    y: 3.5 + BASE_ROOF_SNOW_H,
    h: 0.14 + 0.12 * depth,
    color: SNOW_ALBEDO_CAP,
    roughness: SNOW_ROUGHNESS,
    solid: false,
  }
}

// Non-solid snow-load overlays for downtown roofs, cornices, and awnings in Act 2 freeze-up (snow+) and Act 3 winter.
export const snowLoadFor = (space: SpaceId, season: Season, clock?: Clock): readonly SnowOverlay[] => {
  if (space !== 'downtown' && space !== 'street') return []
  const depth = snowLoadDepth(season, clock)
  if (depth <= 0) return []
  return [...buildings.flatMap((b) => buildingOverlays(b, depth)), ...blocks.map((b) => blockOverlay(b, depth))]
}
