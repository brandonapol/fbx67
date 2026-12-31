import { test } from 'node:test'
import assert from 'node:assert/strict'
import { poses } from './probe.ts'
import { AWNING_CLEARANCE_Y, SNOW_ROUGHNESS, snowLoadDepth, snowLoadFor } from './snowLoad.ts'

const rgbChannels = (hex: string): readonly [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

test('snowLoadDepth gates strictly on freeze-up snow stage and deep winter', () => {
  assert.equal(snowLoadDepth('summer', '1967-07-14T23:00'), 0)
  assert.equal(snowLoadDepth('flood', '1967-08-15T12:00'), 0)
  assert.equal(snowLoadDepth('freezeup', '1967-09-12T08:30'), 0, 'frost stage has no roof snow')
  assert.equal(snowLoadDepth('freezeup', '1967-09-30T12:00'), 0, 'bare-birch stage has no roof snow')
  assert.equal(snowLoadDepth('breakup', '1968-04-15T12:00'), 0)

  const lateFall = snowLoadDepth('freezeup', '1967-10-28T12:30')
  const winter = snowLoadDepth('winter', '1967-12-21T12:00')
  assert.ok(lateFall > 0 && lateFall < winter, 'deep winter accumulates thicker snow load than freeze-up')
  assert.equal(winter, 1)
})

test('snowLoadFor activates only in downtown/street spaces during snow-bearing seasons and derives caps, cornices, and awnings', () => {
  assert.equal(snowLoadFor('downtown', 'summer').length, 0)
  assert.equal(snowLoadFor('downtown', 'flood').length, 0)
  assert.equal(snowLoadFor('bar', 'winter').length, 0)
  assert.equal(snowLoadFor('camp', 'winter').length, 0)

  const winter = snowLoadFor('downtown', 'winter', '1967-12-21T12:00')
  const fall = snowLoadFor('downtown', 'freezeup', '1967-10-28T12:30')
  assert.ok(winter.length > 0 && fall.length === winter.length)
  assert.ok(winter.some((o) => o.kind === 'roofCap'))
  assert.ok(winter.some((o) => o.kind === 'cornice'))
  assert.ok(winter.some((o) => o.kind === 'awning'))
  assert.ok(snowLoadFor('street', 'winter').length === winter.length)

  const winterCap = winter.find((o) => o.id === 'silverPan-roof-cap')!
  const fallCap = fall.find((o) => o.id === 'silverPan-roof-cap')!
  assert.ok(winterCap.h > fallCap.h, 'winter roof caps are deeper than late freeze-up')
})

test('snow overlays respect matte roughness >= 0.75, cool-white albedo <= 90% pure white, and non-solid flag', () => {
  assert.ok(SNOW_ROUGHNESS >= 0.75)
  const overlays = snowLoadFor('downtown', 'winter')
  for (const o of overlays) {
    assert.equal(o.solid, false, `${o.id} must be non-solid`)
    assert.ok(o.roughness >= 0.75, `${o.id} roughness ${o.roughness} below 0.75`)
    const [r, g, b] = rgbChannels(o.color)
    assert.ok(Math.max(r, g, b) <= 0.9, `${o.id} albedo ${o.color} exceeds 90% white`)
    assert.ok(b >= g && g >= r, `${o.id} albedo ${o.color} should read as muted cool-white`)
    assert.ok(o.y >= AWNING_CLEARANCE_Y, `${o.id} at y=${o.y} must stay above walk paths and doors`)
  }
})

test('snow overlays stay clear of downtown and street smoke camera lenses', () => {
  const overlays = snowLoadFor('downtown', 'winter')
  const cameras = [poses.downtown, poses.downtown_freezeup, poses.sign, poses.street, poses.flight]
  for (const pose of cameras) {
    const [ex, ey, ez] = pose.shot.eye
    for (const o of overlays) {
      const dx = Math.max(0, Math.abs(ex - o.box.x) - o.box.w / 2)
      const dy = Math.max(0, ey < o.y ? o.y - ey : ey > o.y + o.h ? ey - (o.y + o.h) : 0)
      const dz = Math.max(0, Math.abs(ez - o.box.z) - o.box.d / 2)
      const dist = Math.hypot(dx, dy, dz)
      assert.ok(dist >= 0.8, `overlay ${o.id} too close (${dist.toFixed(2)} m) to camera at [${ex}, ${ey}, ${ez}]`)
    }
  }
})
