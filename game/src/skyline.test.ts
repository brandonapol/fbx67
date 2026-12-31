import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lighting } from './lighting.ts'
import { CENTER, SIZE } from './skiing.ts'
import {
  HORIZON_RADIUS,
  SKYLINE_FAR,
  SKYLINE_NEAR,
  SKYLINE_RADIUS,
  SKYLINE_RINGS,
  SKYLINE_SCALE,
  haloSpec,
  horizonRidgeCards,
  ridgeHeight,
  ringAppearance,
  ringMeshData,
  skylineColor,
  skylineMode,
  skylineStyle,
  skylineTransform,
} from './skyline.ts'

// Minimum farClip for visible bands (render.ts, farClipFor): never below 200 m.
const MIN_FAR_CLIP = 200

test('skyline rings sit beyond the playable search edge and reach out to about 5 km', () => {
  const playRadius = Math.hypot(SIZE.w, SIZE.d) / 2
  assert.ok(SKYLINE_RINGS[0]!.radius > playRadius, 'inner ring is outside the playable area')
  assert.ok(SKYLINE_RADIUS >= 4500 && SKYLINE_RADIUS <= 5500, `outer ring reaches ~5 km (${SKYLINE_RADIUS} m)`)
  assert.equal(SKYLINE_NEAR, 50)
  assert.equal(SKYLINE_FAR, 6000)
})

test('skyline follows the band rules: visible without fog on summer and clean, fog-tinted on strained, hidden at danger', () => {
  const summer = skylineStyle(lighting('search', 'summer', 'clear'))
  const clean = skylineStyle(lighting('search', 'winter', 'clear'))
  const strained = skylineStyle(lighting('search', 'winter', 'dusk'))
  const danger = skylineStyle(lighting('search', 'winter', 'night'))

  assert.equal(summer.visible, true)
  assert.equal(summer.useFog, false)
  assert.deepEqual(summer.tint, [1, 1, 1])

  assert.equal(clean.visible, true)
  assert.equal(clean.useFog, false)
  assert.deepEqual(clean.tint, [1, 1, 1])

  assert.equal(strained.visible, true)
  assert.equal(strained.useFog, false)
  assert.ok(strained.strainedHaze > clean.strainedHaze, 'strained fades further toward the band fog color')
  assert.notDeepEqual(strained.tint, [1, 1, 1], 'strained carries a runtime tint toward the fog color')

  assert.equal(danger.visible, false, 'at danger the skyline is hidden so the fog ends the world at one block')
  assert.equal(danger.useFog, false)
})

test('outer rings carry more atmospheric haze than inner rings, and strained increases haze over clean', () => {
  const clean = lighting('search', 'winter', 'clear')
  const strained = lighting('search', 'winter', 'dusk')
  const inner = ringAppearance(SKYLINE_RINGS[0]!, clean)
  const outer = ringAppearance(SKYLINE_RINGS[SKYLINE_RINGS.length - 1]!, clean)
  const innerStrained = ringAppearance(SKYLINE_RINGS[0]!, strained)
  assert.ok(outer.haze > inner.haze, 'distant hills carry more haze than foothills')
  assert.ok(innerStrained.haze > inner.haze, 'strained fades rings further toward the band fog color')
})

test('skyline geometry is low-poly, deterministic, and within perf budget', () => {
  const rings = SKYLINE_RINGS.map((_, i) => ringMeshData(CENTER, i))
  const again = SKYLINE_RINGS.map((_, i) => ringMeshData(CENTER, i))
  assert.deepEqual(rings, again, 'deterministic ring geometry')
  const totalTriangles = rings.reduce((sum, r) => sum + r.triangles, 0)
  assert.ok(totalTriangles > 0 && totalTriangles < 2000, `low-poly triangle count (${totalTriangles})`)
  for (let i = 0; i < SKYLINE_RINGS.length; i++) {
    assert.equal(rings[i]!.positions.length / 3, rings[i]!.normals.length / 3)
    const h = ridgeHeight(0, i)
    assert.ok(h >= SKYLINE_RINGS[i]!.minHeight && h <= SKYLINE_RINGS[i]!.maxHeight)
  }
})

test('skylineTransform preserves exact screen-space direction and fits the 5 km shell inside farClip', () => {
  const cam: readonly [number, number, number] = [-37, 29.5, 47]
  const t = skylineTransform(cam)
  const p: readonly [number, number, number] = [CENTER.x + SKYLINE_RADIUS, 145, CENTER.z - 1200]
  const scaled: readonly [number, number, number] = [
    t.pos[0] + p[0] * t.scale,
    t.pos[1] + p[1] * t.scale,
    t.pos[2] + p[2] * t.scale,
  ]
  const orig = [p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]] as const
  const next = [scaled[0] - cam[0], scaled[1] - cam[1], scaled[2] - cam[2]] as const
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(next[i]! - orig[i]! * SKYLINE_SCALE) < 1e-9)
  const dist = Math.hypot(next[0], next[1], next[2])
  assert.ok(dist < MIN_FAR_CLIP, `scaled outer skyline (${dist.toFixed(1)} m) fits inside farClip (${MIN_FAR_CLIP} m)`)
})

test('skylineMode follows docs/art/README.md beyond-the-play-area rules', () => {
  assert.equal(skylineMode(lighting('downtown', 'summer', 'clear')), 'baked')
  assert.equal(skylineMode(lighting('downtown', 'winter', 'clear')), 'baked')
  assert.equal(skylineMode(lighting('downtown', 'winter', 'dusk')), 'tinted')
  assert.equal(skylineMode(lighting('downtown', 'winter', 'night')), 'hidden')
  assert.equal(skylineMode(lighting('downtown', 'flood', 'night')), 'hidden')
})

test('skylineColor shifts toward fog in blueHour and stays valid hex across bands', () => {
  const summer = skylineColor(lighting('downtown', 'summer', 'clear'))
  const dusk = skylineColor(lighting('downtown', 'winter', 'dusk'))
  assert.match(summer, /^#[0-9a-f]{6}$/)
  assert.match(dusk, /^#[0-9a-f]{6}$/)
  assert.notEqual(summer, dusk)
})

test('horizonRidgeCards is deterministic, rings the horizon at HORIZON_RADIUS, and fits the background camera clip range', () => {
  const a = horizonRidgeCards()
  const b = horizonRidgeCards()
  assert.deepEqual(a, b)
  assert.equal(a.length, 24)
  assert.ok(HORIZON_RADIUS > SKYLINE_NEAR && HORIZON_RADIUS < SKYLINE_FAR)
  a.forEach((c) => {
    const r = Math.hypot(c.x, c.z)
    assert.ok(Math.abs(r - HORIZON_RADIUS) < 1e-6)
    assert.ok(c.h > 30 && c.h < 300)
  })
})

test('haloSpec returns a 4 m halo on winter danger street lamps and undefined when no halo is set', () => {
  const clear = lighting('downtown', 'summer', 'clear')
  assert.equal(haloSpec(clear), undefined)

  const streetNight = lighting('street', 'winter', 'night')
  const halo = haloSpec(streetNight)
  assert.ok(halo !== undefined, 'expected a lamp halo on winter night street')
  assert.equal(halo.diameter, 4)
  assert.ok(halo.opacity > 0 && halo.opacity < 0.5)
})
