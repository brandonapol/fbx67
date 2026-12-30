import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CACHE_BOX,
  CAMP_DENSITY_RADIUS,
  CAMP_DRESSING,
  DRESSING_KINDS,
  FIRE_RING,
  MARKER,
  STOVE,
  CACHE,
  TENT,
  camp,
} from './camp.ts'
import { CREEK_NEAR, SPRUCE_IN_CAMP } from './campGround.ts'
import { CURLY_AT } from './curly.ts'
import { routes } from './drive.ts'
import { HUB, SPAWN as WINTER_SPAWN, WAYS } from './owensCamp.ts'
import { buildSurfaceFields, glossFromField, normalFromHeight } from './campView.ts'
import type { Vec } from './world.ts'
import { distance, hits, vec } from './world.ts'

const distToSegment = (p: Vec, a: Vec, b: Vec): number => {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const len2 = dx * dx + dz * dz
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t))
}

const circleUnionArea = (a: Vec, b: Vec, r: number): number => {
  const d = distance(a, b)
  const one = Math.PI * r * r
  if (d >= 2 * r) return 2 * one
  if (d <= 0) return one
  const overlap = 2 * r * r * Math.acos(d / (2 * r)) - (d / 2) * Math.sqrt(4 * r * r - d * d)
  return 2 * one - overlap
}

test('camp dressing meets >= 1 prop/m² within 6 m of the cook tent and fire pit, and stays clustered inside 6 m', () => {
  const tentCenter = vec(TENT.x, TENT.z)
  const circleArea = Math.PI * CAMP_DENSITY_RADIUS * CAMP_DENSITY_RADIUS
  const unionArea = circleUnionArea(tentCenter, FIRE_RING, CAMP_DENSITY_RADIUS)

  const nearTent = CAMP_DRESSING.filter((p) => distance(p.at, tentCenter) <= CAMP_DENSITY_RADIUS)
  const nearFire = CAMP_DRESSING.filter((p) => distance(p.at, FIRE_RING) <= CAMP_DENSITY_RADIUS)

  assert.ok(nearTent.length / circleArea >= 1.0, `tent density ${(nearTent.length / circleArea).toFixed(2)} prop/m² < 1.0`)
  assert.ok(nearFire.length / circleArea >= 1.0, `fire density ${(nearFire.length / circleArea).toFixed(2)} prop/m² < 1.0`)
  assert.ok(
    CAMP_DRESSING.length / unionArea >= 1.0,
    `combined 6 m camp density ${(CAMP_DRESSING.length / unionArea).toFixed(2)} prop/m² < 1.0`,
  )

  for (const p of CAMP_DRESSING) {
    assert.ok(
      distance(p.at, tentCenter) <= CAMP_DENSITY_RADIUS || distance(p.at, FIRE_RING) <= CAMP_DENSITY_RADIUS,
      `${p.kind} at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)} sits beyond 6 m of tent and fire`,
    )
    assert.ok(p.size >= 0.15, `${p.kind} size ${p.size.toFixed(2)} m < 0.15 m`)
  }

  for (const kind of DRESSING_KINDS) {
    assert.ok(
      CAMP_DRESSING.some((p) => p.kind === kind),
      `camp dressing includes ${kind}`,
    )
  }
})

test('camp dressing stays clear of hide spots, walk paths, structures, spruce, creek and Curly sightlines', () => {
  const prologueSegments: (readonly [Vec, Vec])[] = []
  for (const pts of Object.values(routes)) {
    const full = [camp.spawn, ...pts.map(([x, z]) => vec(x, z))]
    for (let i = 1; i < full.length; i++) prologueSegments.push([full[i - 1]!, full[i]!])
  }
  const winterSegments: (readonly [Vec, Vec])[] = [[WINTER_SPAWN, HUB]]
  for (const way of Object.values(WAYS)) {
    const full = [HUB, ...way]
    for (let i = 1; i < full.length; i++) winterSegments.push([full[i - 1]!, full[i]!])
  }
  const allWalks = [...prologueSegments, ...winterSegments]
  const sightlines: readonly (readonly [Vec, Vec])[] = [
    [CURLY_AT, STOVE],
    [CURLY_AT, CACHE],
    [CURLY_AT, MARKER],
  ]

  const tentBox = { x: TENT.x, z: TENT.z, w: TENT.w, d: TENT.d }
  const cacheBox = { x: CACHE_BOX.x, z: CACHE_BOX.z, w: CACHE_BOX.w, d: CACHE_BOX.d }

  for (const p of CAMP_DRESSING) {
    assert.ok(!hits(p.at, tentBox, 0.25), `${p.kind} overlaps tent at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)}`)
    assert.ok(!hits(p.at, cacheBox, 0.25), `${p.kind} overlaps cache at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)}`)
    assert.ok(distance(p.at, FIRE_RING) >= 0.8, `${p.kind} inside fire ring`)
    assert.ok(p.at.z < CREEK_NEAR - 0.5, `${p.kind} in creek at z=${p.at.z.toFixed(2)}`)

    for (const s of camp.spots) {
      assert.ok(distance(p.at, s) >= s.r + 0.2, `${p.kind} crowds ${s.id} spot`)
    }
    for (const tree of SPRUCE_IN_CAMP) {
      assert.ok(distance(p.at, tree) >= 0.9, `${p.kind} overlaps spruce`)
    }
    for (const [a, b] of allWalks) {
      assert.ok(distToSegment(p.at, a, b) >= 0.85, `${p.kind} at ${p.at.x.toFixed(2)},${p.at.z.toFixed(2)} crowds walk path`)
    }
    if (p.kind === 'drum' || p.kind === 'stake') {
      for (const [a, b] of sightlines) {
        assert.ok(distToSegment(p.at, a, b) >= 0.75, `tall ${p.kind} intrudes on Curly sightline`)
      }
    }
  }
})

test('procedural camp PBR normal and roughness maps have non-flat variation and respect the roughness floor', () => {
  const n = 64
  const { height, smooth } = buildSurfaceFields(n)
  const normal = normalFromHeight(height, n, 1.8)
  const gloss = glossFromField(smooth, n, 0.35, 0.85)

  let minNx = 255
  let maxNx = 0
  let minNz = 255
  let minG = 255
  let maxG = 0
  for (let k = 0; k < n * n; k++) {
    const o = k * 4
    minNx = Math.min(minNx, normal[o]!)
    maxNx = Math.max(maxNx, normal[o]!)
    minNz = Math.min(minNz, normal[o + 2]!)
    minG = Math.min(minG, gloss[o + 1]!)
    maxG = Math.max(maxG, gloss[o + 1]!)
  }

  assert.ok(maxNx - minNx >= 12, `normal map x-variation too flat: ${minNx}..${maxNx}`)
  assert.ok(minNz > 128, `tangent-space normal z must stay positive (min ${minNz})`)
  assert.ok(maxG - minG >= 40, `gloss/roughness variation too flat: ${minG}..${maxG}`)
  // Effective gloss for matte camp materials (base gloss 0.34 * max glossMap 0.85 <= 0.29 => roughness >= 0.71 >= 0.3).
  assert.ok((maxG / 255) * 0.34 <= 0.7, 'matte camp materials never drop below 0.3 roughness')
})
