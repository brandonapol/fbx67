import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Season, Weather } from '../../text-game/src/story.ts'
import type { Prop, Space } from './levels.ts'
import { spaces } from './levels.ts'
import { lighting } from './lighting.ts'
import {
  DIAMOND_DUST_COUNT,
  PARHELION_ANGLE_DEG,
  PILLAR_HEIGHT_MAX,
  PILLAR_HEIGHT_MIN,
  SPINDRIFT_COUNT,
  SPINDRIFT_SPACES,
  WINTER_OPTICS_PALETTE,
  diamondDustActive,
  diamondDustStep,
  hsvSaturation,
  lightPillarsFor,
  spindriftActive,
  spindriftStep,
  sunDogsSpec,
  winterOpticsActive,
} from './winterOptics.ts'

const dot = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

const angleDeg = (a: readonly [number, number, number], b: readonly [number, number, number]): number =>
  (Math.acos(Math.max(-1, Math.min(1, dot(a, b)))) * 180) / Math.PI

test('sun dogs and 22-degree halo are active only in outdoor winter alpenglow with sun up', () => {
  const winterDay = lighting('owensCamp', 'winter', 'clear', '1967-12-21T12:00')
  const spec = sunDogsSpec(winterDay, 'winter', false)
  assert.ok(spec, 'outdoor winter day should produce sun dogs')
  assert.equal(spec.halo.radiusDeg, PARHELION_ANGLE_DEG)
  assert.equal(spec.shimmer, true)

  // Inactive at blueHour and sodium night in winter.
  const winterDusk = lighting('owensCamp', 'winter', 'dusk')
  const winterNight = lighting('owensCamp', 'winter', 'night')
  assert.equal(sunDogsSpec(winterDusk, 'winter', false), undefined)
  assert.equal(sunDogsSpec(winterNight, 'winter', false), undefined)

  // Inactive indoors even in winter clear weather.
  assert.equal(sunDogsSpec(winterDay, 'winter', true), undefined)

  // Inactive in every non-winter season.
  const nonWinter: readonly Season[] = ['summer', 'flood', 'freezeup', 'breakup']
  const weathers: readonly Weather[] = ['clear', 'dusk', 'night']
  for (const s of nonWinter) {
    for (const w of weathers) {
      const l = lighting('downtown', s, w)
      assert.equal(sunDogsSpec(l, s, false), undefined, `${s} ${w} should have no sun dogs`)
    }
  }
})

test('parhelia sit at exact +/-22 degrees angular separation from the sun on the parhelic circle', () => {
  const cases = [
    { sunAzimuth: 185, sunElevation: 0 },
    { sunAzimuth: 180, sunElevation: 2 },
    { sunAzimuth: 160, sunElevation: 6 },
    { sunAzimuth: 220, sunElevation: 12 },
  ] as const

  for (const c of cases) {
    const spec = sunDogsSpec({ grade: 'alpenglow', sunUp: true, ...c }, 'winter', false)
    assert.ok(spec)
    const leftSep = angleDeg(spec.sunDir, spec.left.dir)
    const rightSep = angleDeg(spec.sunDir, spec.right.dir)
    assert.ok(Math.abs(leftSep - PARHELION_ANGLE_DEG) < 1e-6, `left separation ${leftSep} at elev ${c.sunElevation}`)
    assert.ok(Math.abs(rightSep - PARHELION_ANGLE_DEG) < 1e-6, `right separation ${rightSep} at elev ${c.sunElevation}`)
    // Both parhelia lie on the parhelic circle at the same elevation as the sun.
    assert.ok(Math.abs(spec.left.dir[1] - spec.sunDir[1]) < 1e-9)
    assert.ok(Math.abs(spec.right.dir[1] - spec.sunDir[1]) < 1e-9)
    // Symmetrical flanking around sun azimuth.
    assert.ok(spec.left.azimuthDeg < c.sunAzimuth)
    assert.ok(spec.right.azimuthDeg > c.sunAzimuth)
  }
})

test('light pillars are active only in outdoor winter blueHour and sodium scenes', () => {
  const streetSpace = spaces.street
  const winterSodium = lighting('street', 'winter', 'night')
  const winterBlue = lighting('street', 'winter', 'dusk')
  const winterDay = lighting('street', 'winter', 'clear')

  const sodiumPillars = lightPillarsFor(streetSpace, winterSodium, 'winter')
  const bluePillars = lightPillarsFor(streetSpace, winterBlue, 'winter')
  assert.ok(sodiumPillars.length >= 2, 'street space should derive pillars for streetlamp and cruiser beacon')
  assert.equal(bluePillars.length, sodiumPillars.length)

  // No pillars during winter alpenglow daylight.
  assert.deepEqual(lightPillarsFor(streetSpace, winterDay, 'winter'), [])

  // No pillars indoors, even in winter night with indoor practicals.
  for (const id of ['bar', 'room', 'jail', 'cafe'] as const) {
    const l = lighting(id, 'winter', 'night')
    assert.deepEqual(lightPillarsFor(spaces[id], l, 'winter'), [], `${id} is indoor`)
  }

  // No pillars in summer, Act 1 flood, freezeup, or breakup.
  for (const s of ['summer', 'flood', 'freezeup', 'breakup'] as const) {
    for (const w of ['clear', 'dusk', 'night'] as const) {
      const l = lighting('street', s, w)
      assert.deepEqual(lightPillarsFor(streetSpace, l, s), [], `${s} ${w} should have no light pillars`)
    }
  }
})

test('light pillars deduplicate matching streetlamp props and obey tapered height and opacity bounds', () => {
  const winterSodium = lighting('street', 'winter', 'night')
  const winterBlue = lighting('street', 'winter', 'dusk')
  const sodiumPillars = lightPillarsFor(spaces.street, winterSodium, 'winter')
  const bluePillars = lightPillarsFor(spaces.street, winterBlue, 'winter')

  // Primary streetlamp uses sodium amber in -40F ice fog and pale tungsten in blueHour.
  const sodiumLamp = sodiumPillars[0]!
  const blueLamp = bluePillars[0]!
  assert.equal(sodiumLamp.kind, 'sodium')
  assert.equal(sodiumLamp.color, WINTER_OPTICS_PALETTE.pillarSodium)
  assert.equal(blueLamp.kind, 'tungsten')
  assert.equal(blueLamp.color, WINTER_OPTICS_PALETTE.pillarTungsten)
  assert.ok(sodiumLamp.height > blueLamp.height, 'ice fog pillars rise higher than blueHour pillars')
  assert.ok(sodiumLamp.opacity > blueLamp.opacity)

  // Synthetic outdoor yard with multiple lamps: verify height [6, 18] m and non-clipped opacity.
  const yardProps: readonly Prop[] = [
    { box: { x: 0, z: 0, w: 0.4, d: 0.4 }, y: 3.8, h: 0.3, color: '#ffd9a0', glow: true },
    { box: { x: 6, z: 2, w: 0.25, d: 0.25 }, y: 1.5, h: 0.2, color: '#e0322a', glow: true },
    { box: { x: -5, z: 4, w: 0.25, d: 0.25 }, y: 1.5, h: 0.2, color: '#2a5ae0', glow: true },
    { box: { x: 10, z: -3, w: 0.6, d: 0.6 }, y: 0.1, h: 0.4, color: '#ff9a3a', glow: true },
  ]
  const yard: Pick<Space, 'interior' | 'props'> = { interior: false, props: yardProps }
  const pillars = lightPillarsFor(yard, { grade: 'sodium', lamp: undefined }, 'winter')
  assert.equal(pillars.length, 4)
  for (const p of [...sodiumPillars, ...bluePillars, ...pillars]) {
    assert.ok(p.height >= PILLAR_HEIGHT_MIN && p.height <= PILLAR_HEIGHT_MAX, `height ${p.height} out of [6, 18]`)
    assert.ok(p.opacity > 0 && p.opacity <= 0.45, `opacity ${p.opacity} out of bounds`)
    assert.ok(p.width >= 0.5 && p.width <= 1.3, `width ${p.width} out of bounds`)
  }
  assert.ok(pillars.some((p) => p.kind === 'beacon' && p.color === WINTER_OPTICS_PALETTE.pillarBeaconRed))
  assert.ok(pillars.some((p) => p.kind === 'beacon' && p.color === WINTER_OPTICS_PALETTE.pillarBeaconBlue))
})

test('diamond dust and spindrift follow seasonal, snow-stage, and exposed-snowfield gating', () => {
  const l = lighting('owensCamp', 'winter', 'clear')
  assert.equal(diamondDustActive('winter', undefined, false), true)
  assert.equal(diamondDustActive('winter', undefined, true), false)
  assert.equal(diamondDustActive('summer', undefined, false), false)
  assert.equal(diamondDustActive('flood', undefined, false), false)
  assert.equal(diamondDustActive('breakup', undefined, false), false)
  // Freeze-up: inactive before snow (September), active once snow stays (Oct 10+).
  assert.equal(diamondDustActive('freezeup', '1967-09-15T12:00', false), false)
  assert.equal(diamondDustActive('freezeup', '1967-10-15T12:00', false), true)
  assert.equal(winterOpticsActive('summer', undefined, false), false)
  assert.equal(winterOpticsActive('flood', undefined, false), false)

  const dust = diamondDustStep([0, 1.7, 0], 3.5, l, 'winter', false)
  assert.equal(dust.active, true)
  assert.equal(dust.glints.length, DIAMOND_DUST_COUNT)
  assert.equal(diamondDustStep([0, 1.7, 0], 3.5, l, 'summer', false).glints.length, 0)
  assert.equal(diamondDustStep([0, 1.7, 0], 3.5, l, 'winter', true).glints.length, 0)

  // Spindrift only on exposed snowfields (owensCamp, search, wreck, strip).
  for (const id of SPINDRIFT_SPACES) {
    assert.equal(spindriftActive(id, 'winter', undefined, false), true, `${id} should have spindrift`)
    const drift = spindriftStep(id, [0, 1.7, 0], 0, 2.0, l, 'winter', false)
    assert.equal(drift.active, true)
    assert.equal(drift.ribbons.length, SPINDRIFT_COUNT)
    drift.ribbons.forEach((r) => assert.ok(r.pos[1] >= 0.1 && r.pos[1] <= 0.6, `low ground-hugging ribbon y=${r.pos[1]}`))
  }
  assert.equal(spindriftActive('downtown', 'winter', undefined, false), false)
  assert.equal(spindriftActive('street', 'winter', undefined, false), false)
  assert.equal(spindriftStep('downtown', [0, 1.7, 0], 0, 2.0, l, 'winter', false).ribbons.length, 0)
})

test('all winter optics palette colors stay strictly below 70% HSV saturation and never clip pure white', () => {
  for (const [name, hex] of Object.entries(WINTER_OPTICS_PALETTE)) {
    const sat = hsvSaturation(hex)
    assert.ok(sat < 0.7, `${name} (${hex}) saturation ${(sat * 100).toFixed(1)}% must be < 70%`)
    assert.notEqual(hex.toLowerCase(), '#ffffff', `${name} must not clip pure white`)
  }
})

test('reducedMotion keeps sun dogs and light pillars crisp without shimmer and freezes diamond dust and spindrift', () => {
  const winterDay = lighting('owensCamp', 'winter', 'clear')
  const winterNight = lighting('street', 'winter', 'night')

  const dogsReduced = sunDogsSpec(winterDay, 'winter', false, true)
  assert.ok(dogsReduced)
  assert.equal(dogsReduced.shimmer, false)

  const pillarsReduced = lightPillarsFor(spaces.street, winterNight, 'winter', spaces.street.props, true)
  assert.ok(pillarsReduced.length > 0)
  pillarsReduced.forEach((p) => assert.equal(p.shimmer, false))

  const dustT0 = diamondDustStep([4, 1.7, -2], 0, winterDay, 'winter', false, undefined, true)
  const dustT1 = diamondDustStep([4, 1.7, -2], 12.5, winterDay, 'winter', false, undefined, true)
  assert.deepEqual(dustT0, dustT1, 'reducedMotion freezes diamond dust across time')

  const dustMoving0 = diamondDustStep([4, 1.7, -2], 0, winterDay, 'winter', false, undefined, false)
  const dustMoving1 = diamondDustStep([4, 1.7, -2], 12.5, winterDay, 'winter', false, undefined, false)
  assert.notDeepEqual(dustMoving0.glints, dustMoving1.glints, 'normal motion animates diamond dust')

  const driftT0 = spindriftStep('search', [10, 1.7, 5], 0, 0, winterDay, 'winter', false, undefined, true)
  const driftT1 = spindriftStep('search', [10, 1.7, 5], 0, 9.2, winterDay, 'winter', false, undefined, true)
  assert.deepEqual(driftT0, driftT1, 'reducedMotion freezes spindrift ribbons across time')

  const driftMoving0 = spindriftStep('search', [10, 1.7, 5], 0, 0, winterDay, 'winter', false, undefined, false)
  const driftMoving1 = spindriftStep('search', [10, 1.7, 5], 0, 9.2, winterDay, 'winter', false, undefined, false)
  assert.notDeepEqual(driftMoving0.ribbons, driftMoving1.ribbons, 'normal motion animates spindrift ribbons')
})

// #642: p.while-gated glowing props (wreck cockpit beacon & campfire) must not spawn light pillars when hidden.
test('lightPillarsFor gates p.while glowing props on active marks so hidden wreck lights cast no pillars (#642)', () => {
  const wreckNight = lighting('wreck', 'winter', 'night')

  // Before impact: neither wrecked nor burning is active -> zero pillars on empty snow.
  const beforeImpact = lightPillarsFor(spaces.wreck, wreckNight, 'winter', spaces.wreck.props, false, () => false)
  assert.deepEqual(beforeImpact, [], 'hidden wreck beacon and campfire must produce zero light pillars before impact')

  // After impact, before fire is lit: only the wrecked cockpit beacon pillar appears.
  const afterImpact = lightPillarsFor(spaces.wreck, wreckNight, 'winter', spaces.wreck.props, false, (m) => m === 'wrecked')
  assert.equal(afterImpact.length, 1)
  assert.equal(afterImpact[0]!.while, 'wrecked')

  // With fire burning: both wrecked beacon and burning campfire pillars appear.
  const withFire = lightPillarsFor(
    spaces.wreck,
    wreckNight,
    'winter',
    spaces.wreck.props,
    false,
    (m) => m === 'wrecked' || m === 'burning',
  )
  assert.equal(withFire.length, 2)
  assert.deepEqual(withFire.map((p) => p.while).sort(), ['burning', 'wrecked'])
})
