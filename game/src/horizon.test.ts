import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spaces } from './levels.ts'
import { lighting } from './lighting.ts'
import { farClipFor } from './render.ts'
import {
  HORIZON_FAR_RADIUS,
  HORIZON_FAR_SEGMENTS,
  HORIZON_NEAR_RADIUS,
  HORIZON_NEAR_SEGMENTS,
  HORIZON_SKIRT_Y,
  deltaRangeHeight,
  horizonAnchor,
  horizonElevation,
  horizonMeshData,
  horizonPalette,
  horizonVertexColors,
  rec709Luma,
  shouldRenderHorizon,
  whiteMountainsHeight,
} from './horizon.ts'

const DEG = Math.PI / 180

const sampleArc = (centerDeg: number, halfSpanDeg: number, samples = 120): readonly number[] =>
  Array.from({ length: samples + 1 }, (_, i) => {
    const deg = centerDeg - halfSpanDeg + (2 * halfSpanDeg * i) / samples
    const rad = (((deg % 360) + 360) % 360) * DEG
    return horizonElevation(rad, 'mountains')
  })

const maxSlope = (heights: readonly number[]): number => {
  let max = 0
  for (let i = 1; i < heights.length; i++) {
    const d = Math.abs(heights[i]! - heights[i - 1]!)
    if (d > max) max = d
  }
  return max
}

test('south (+z) Delta Range peaks are taller and sharper than north (-z) White Mountains ridges', () => {
  const south = sampleArc(180, 55)
  const north = sampleArc(0, 55)
  const maxSouth = Math.max(...south)
  const maxNorth = Math.max(...north)

  assert.ok(maxSouth > maxNorth * 1.6, `Delta Range max (${maxSouth.toFixed(1)} m) should be noticeably taller than White Mountains (${maxNorth.toFixed(1)} m)`)
  assert.ok(maxNorth > 8, `White Mountains should still read clearly above the valley floor (${maxNorth.toFixed(1)} m)`)

  const southSharpness = maxSlope(south)
  const northSharpness = maxSlope(north)
  assert.ok(
    southSharpness > northSharpness * 2,
    `Delta Range slope (${southSharpness.toFixed(2)}) should be sharper than rolling White Mountains (${northSharpness.toFixed(2)})`,
  )

  // Verify the southern arc maps to +z and northern arc maps to -z in the generated mesh.
  const mesh = horizonMeshData('mountains')
  let maxSouthZHeight = 0
  let maxNorthZHeight = 0
  for (let v = 0; v < mesh.positions.length; v += 3) {
    const y = mesh.positions[v + 1]!
    const z = mesh.positions[v + 2]!
    if (z > HORIZON_FAR_RADIUS * 0.5 && y > maxSouthZHeight) maxSouthZHeight = y
    if (z < -HORIZON_FAR_RADIUS * 0.5 && y > maxNorthZHeight) maxNorthZHeight = y
  }
  assert.ok(maxSouthZHeight > maxNorthZHeight * 1.6, `mesh +z peak (${maxSouthZHeight.toFixed(1)}) > -z ridge (${maxNorthZHeight.toFixed(1)})`)
  assert.ok(deltaRangeHeight(Math.PI) > whiteMountainsHeight(0))
})

test('horizon meshes stay at expected radii inside farClip, extend skirt below y = 0 with positive crests, finite attributes, and low triangle count', () => {
  const summer = lighting('downtown', 'summer', 'clear')
  const minFarClip = farClipFor(summer)
  assert.ok(HORIZON_FAR_RADIUS < minFarClip, `far horizon (${HORIZON_FAR_RADIUS} m) fits inside farClip (${minFarClip} m)`)
  assert.ok(HORIZON_NEAR_RADIUS < HORIZON_FAR_RADIUS, 'foothills sit inside the far mountain ring')
  assert.ok(HORIZON_SKIRT_Y <= -40, `skirt extends well below ground (${HORIZON_SKIRT_Y} m) to prevent floating sky gap`)

  const mountains = horizonMeshData('mountains', summer)
  const foothills = horizonMeshData('foothills', summer)
  assert.deepEqual(mountains, horizonMeshData('mountains', summer), 'deterministic mesh data')

  const totalTriangles = mountains.triangles + foothills.triangles
  assert.ok(totalTriangles > 100 && totalTriangles < 1500, `low triangle count well under budget (${totalTriangles})`)
  assert.equal(mountains.segments, HORIZON_FAR_SEGMENTS)
  assert.equal(foothills.segments, HORIZON_NEAR_SEGMENTS)

  for (const m of [mountains, foothills]) {
    const vertCount = m.positions.length / 3
    assert.equal(m.normals.length, vertCount * 3)
    assert.equal(m.colors.length, vertCount * 4)
    assert.equal(m.indices.length, m.triangles * 3)

    for (const v of m.positions) assert.ok(Number.isFinite(v), 'finite position')
    for (const v of m.normals) assert.ok(Number.isFinite(v), 'finite normal')
    for (const v of m.colors) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, 'color channel in [0, 1]')

    for (let col = 0; col <= m.segments; col++) {
      const skirtIdx = col * m.rows * 3
      const sx = m.positions[skirtIdx]!
      const sy = m.positions[skirtIdx + 1]!
      const sz = m.positions[skirtIdx + 2]!
      assert.equal(sy, HORIZON_SKIRT_Y, 'skirt base extends below y = 0 (no floating sky gap)')
      assert.ok(sy < 0, 'skirt base is strictly below y = 0')
      assert.ok(Math.abs(Math.hypot(sx, sz) - m.radius) < 1e-6, 'skirt vertex sits on horizon radius')

      const baseIdx = (col * m.rows + 1) * 3
      const by = m.positions[baseIdx + 1]!
      assert.equal(by, 0, 'atmospheric haze base row stays at y = 0')

      const topIdx = (col * m.rows + m.rows - 1) * 3
      const tx = m.positions[topIdx]!
      const ty = m.positions[topIdx + 1]!
      const tz = m.positions[topIdx + 2]!
      assert.ok(ty > 0, 'crest vertex rises strictly above y = 0')
      assert.ok(Math.abs(Math.hypot(tx, tz) - m.radius) < 1e-6, 'crest vertex sits on horizon radius')
    }
  }
})

test('horizon atmospheric palettes stay above Rec.709 shadow floor, never glow, and adapt across weather/seasons', () => {
  const cases = [
    lighting('downtown', 'summer', 'clear'),
    lighting('flood', 'flood', 'clear'),
    lighting('downtown', 'winter', 'clear'),
    lighting('downtown', 'winter', 'dusk'),
    lighting('downtown', 'winter', 'night'),
  ] as const

  for (const l of cases) {
    const pal = horizonPalette(l)
    for (const c of [pal.base, pal.body, pal.crest, pal.foothillBody, pal.foothillCrest]) {
      const y = rec709Luma(c)
      assert.ok(y >= 0.15, `luma ${y.toFixed(3)} stays safely above Rec.709 p1 >= 16 floor (${l.grade})`)
      assert.ok(y <= 0.87, `luma ${y.toFixed(3)} stays below glow/bloom threshold (${l.grade})`)
    }
    const mountainColors = horizonVertexColors('mountains', l)
    assert.equal(mountainColors.length, (HORIZON_FAR_SEGMENTS + 1) * 4 * 4)
    const foothillColors = horizonVertexColors('foothills', l)
    assert.equal(foothillColors.length, (HORIZON_NEAR_SEGMENTS + 1) * 3 * 4)
  }

  // Daytime clear palettes keep clear atmospheric-perspective contrast against the horizon sky
  // so mountains do not wash out into the sky tint.
  const hexToRgb = (hex: string): readonly [number, number, number] => {
    const n = parseInt(hex.slice(1), 16)
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
  }
  const rgbDist = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
    Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

  for (const season of ['summer', 'freezeup', 'winter', 'breakup'] as const) {
    const l = lighting('downtown', season, 'clear')
    const pal = horizonPalette(l)
    const skyHorizon = hexToRgb(l.sky.horizon)
    assert.ok(
      rgbDist(pal.body, skyHorizon) >= 0.2,
      `${season} clear mountain body should read clearly against horizon sky (dist=${rgbDist(pal.body, skyHorizon).toFixed(3)})`,
    )
    assert.ok(
      rgbDist(pal.crest, skyHorizon) >= 0.2,
      `${season} clear mountain crest should not wash out into horizon sky (dist=${rgbDist(pal.crest, skyHorizon).toFixed(3)})`,
    )
  }

  const clearWinter = horizonPalette(lighting('downtown', 'winter', 'clear'))
  const floodOvercast = horizonPalette(lighting('flood', 'flood', 'clear'))
  const night = horizonPalette(lighting('downtown', 'winter', 'night'))
  assert.ok(clearWinter.snowStrength > floodOvercast.snowStrength, 'clear winter has stronger snow-cap highlights than overcast flood')
  assert.ok(rec709Luma(clearWinter.crest) > rec709Luma(night.crest), 'clear winter crest is brighter than winter night')
})

test('outdoor spaces get the horizon; interior: true spaces and story do not', () => {
  const allSpaces = Object.values(spaces)
  const outdoor = allSpaces.filter((s) => !s.interior)
  const indoor = allSpaces.filter((s) => s.interior)

  assert.ok(outdoor.length > 0, 'expected outdoor spaces')
  assert.ok(indoor.length > 0, 'expected indoor spaces')

  for (const s of outdoor) assert.equal(shouldRenderHorizon(s), true, `outdoor space ${s.id} renders horizon`)
  for (const s of indoor) assert.equal(shouldRenderHorizon(s), false, `interior space ${s.id} does not render horizon`)
  assert.equal(shouldRenderHorizon(spaces.story), false, 'story backdrop does not render horizon')
  assert.equal(shouldRenderHorizon({ id: 'story', interior: false }), false, 'story id is always excluded')

  // Anchor tracks camera XZ and sits 1.7 m below eye level (y = 0 at standard standing eye height).
  assert.deepEqual(horizonAnchor([70, 1.7, 40]), [70, 0, 40])
})
