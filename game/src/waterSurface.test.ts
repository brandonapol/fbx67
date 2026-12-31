import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lighting } from './lighting.ts'
import {
  FLOODWATER_COLOR,
  WATER_ROUGHNESS_FLOOR,
  WATER_TEX_SIZE,
  generateRippleNormalData,
  generateWaterRoughnessData,
  isFloodwaterProp,
  waterFlowOffset,
  waterSurfaceSpec,
  waterTileCount,
} from './waterSurface.ts'

const hsvSaturation = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

test('waterSurfaceSpec holds muted glacial-silt albedo, roughness >= 0.3, and non-metallic Fresnel across flood bands', () => {
  for (const w of ['clear', 'dusk', 'night'] as const) {
    const spec = waterSurfaceSpec(lighting('flood', 'flood', w))
    assert.match(spec.albedo, /^#[0-9a-f]{6}$/)
    assert.ok(hsvSaturation(spec.albedo) < 0.45, `${w}: silt albedo must stay muted, got ${spec.albedo}`)
    assert.ok(spec.roughness >= WATER_ROUGHNESS_FLOOR, `${w}: roughness ${spec.roughness} below floor`)
    assert.equal(spec.metalness, 0, `${w}: water is dielectric`)
    assert.ok(spec.reflectivity > 0.25 && spec.reflectivity <= 0.55, `${w}: moderate turbid Fresnel reflectivity`)
    assert.ok(spec.bumpiness > 0.15 && spec.bumpiness <= 0.5, `${w}: subtle ripple bumpiness`)
  }
})

test('generateRippleNormalData produces deterministic unit-length tangent-space normals with positive Z', () => {
  const a = generateRippleNormalData(32)
  const b = generateRippleNormalData(32)
  assert.deepEqual(a, b)
  assert.equal(a.length, 32 * 32 * 4)

  let minX = 255
  let maxX = 0
  for (let i = 0; i < a.length; i += 4) {
    const nx = (a[i]! / 255) * 2 - 1
    const ny = (a[i + 1]! / 255) * 2 - 1
    const nz = (a[i + 2]! / 255) * 2 - 1
    assert.ok(nz > 0.5, 'tangent-space normal Z must point upward')
    const len = Math.hypot(nx, ny, nz)
    assert.ok(Math.abs(len - 1) < 0.03, `normal length ${len} not unit`)
    assert.equal(a[i + 3], 255)
    minX = Math.min(minX, a[i]!)
    maxX = Math.max(maxX, a[i]!)
  }
  assert.ok(maxX - minX > 10, 'normal map must have visible ripple variation')
})

test('generateWaterRoughnessData clamps every texel at or above WATER_ROUGHNESS_FLOOR', () => {
  const data = generateWaterRoughnessData(0.32, 0.08, 32)
  assert.equal(data.length, 32 * 32 * 4)
  const minByte = Math.round(WATER_ROUGHNESS_FLOOR * 255)
  let minSeen = 255
  let maxSeen = 0
  for (let i = 0; i < data.length; i += 4) {
    const v = data[i]!
    assert.ok(v >= minByte, `roughness texel ${v} fell below floor ${minByte}`)
    assert.equal(data[i + 1], v)
    assert.equal(data[i + 2], v)
    assert.equal(data[i + 3], 255)
    minSeen = Math.min(minSeen, v)
    maxSeen = Math.max(maxSeen, v)
  }
  assert.ok(maxSeen > minSeen, 'roughness map should vary across silt streaks')
  assert.equal(WATER_TEX_SIZE, 128)
})

test('waterFlowOffset drifts gently with time and freezes under reducedMotion', () => {
  assert.deepEqual(waterFlowOffset(12.5, true), [0, 0])
  const [u0, v0] = waterFlowOffset(0, false)
  const [u1, v1] = waterFlowOffset(5, false)
  assert.equal(u0, 0)
  assert.equal(v0, 0)
  assert.ok(u1 > 0 && u1 < 1)
  assert.ok(v1 > 0 && v1 < 1)
  assert.ok(u1 > v1, 'dominant flow runs along the street axis')
})

test('isFloodwaterProp identifies large flat floodwater sheets and ignores small props or non-water', () => {
  assert.equal(isFloodwaterProp({ color: FLOODWATER_COLOR, flat: true, box: { x: 0, z: 0, w: 330, d: 260 } }), true)
  assert.equal(isFloodwaterProp({ color: FLOODWATER_COLOR, flat: false, box: { x: 0, z: 0, w: 330, d: 260 } }), false)
  assert.equal(isFloodwaterProp({ color: FLOODWATER_COLOR, flat: true, box: { x: 0, z: 0, w: 2, d: 2 } }), false)
  assert.equal(isFloodwaterProp({ color: '#4b4b4d', flat: true, box: { x: 0, z: 0, w: 200, d: 200 } }), false)
  const [tu, tv] = waterTileCount(330, 260, 5.5)
  assert.ok(tu >= 50 && tv >= 40)
})
