import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Prop } from './levels.ts'
import { solids, spaces } from './levels.ts'
import {
  MAX_HSV_SATURATION,
  MIN_MATTE_ROUGHNESS,
  bushFloatplane,
  bushSkiPlane,
  highwayPickup,
  placeProps,
  policeCruiser,
} from './heroVehicles.ts'
import { CABIN_FLOOR, OWEN_SEAT, PILOT_SEAT, planeHull } from './flight.ts'
import { HUB, PLANE, SPAWN as WINTER_SPAWN, WAYS, winterCamp } from './owensCamp.ts'
import { CRUISER, OFFICER_AT, SPAWN as STREET_SPAWN, cruiser } from './officerStop.ts'
import { CRUISER_HULL, LIGHT_BAR, TRUCK_HULL, TRUCK_LENGTH } from './roadsideStop.ts'
import { BENCH_AT, CURLY_AT, STRIP_SPAWN, strip } from './bushStrip.ts'
import { blocked, vec } from './world.ts'
import type { Box, Vec } from './world.ts'

const hsvSaturation = (hex: string): number => {
  assert.match(hex, /^#[0-9a-f]{6}$/i, `valid hex color: ${hex}`)
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

const boundsOf = (props: readonly Prop[]) => {
  const xs = props.flatMap((p) => [p.box.x - p.box.w / 2, p.box.x + p.box.w / 2])
  const zs = props.flatMap((p) => [p.box.z - p.box.d / 2, p.box.z + p.box.d / 2])
  const ys = props.flatMap((p) => [p.y ?? 0, (p.y ?? 0) + p.h])
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

const checkClearLine = (a: Vec, b: Vec, walls: readonly Box[], label: string): void => {
  for (let k = 0; k <= 40; k++) {
    const p = vec(a.x + ((b.x - a.x) * k) / 40, a.z + ((b.z - a.z) * k) / 40)
    assert.equal(blocked(p, walls), false, `${label} blocked at (${p.x.toFixed(2)}, ${p.z.toFixed(2)})`)
  }
}

const HERO_ASSEMBLIES: Readonly<Record<string, readonly Prop[]>> = {
  floatplane: planeHull,
  skiPlane: bushSkiPlane(),
  blocksPlane: bushSkiPlane({ gear: 'blocks' }),
  pdCruiser: cruiser,
  trooperCruiser: [...CRUISER_HULL, LIGHT_BAR.red, LIGHT_BAR.blue],
  highwayPickup: TRUCK_HULL,
}

test('every hero vehicle meets part-count, matte roughness, desaturated HSV palette, and finite-geometry rules', () => {
  for (const [name, props] of Object.entries(HERO_ASSEMBLIES)) {
    assert.ok(props.length >= 16, `${name}: expected rich period silhouette (>= 16 parts), got ${props.length}`)
    assert.ok(props.length <= 48, `${name}: stay within draw-call budget (<= 48 parts), got ${props.length}`)
    for (const p of props) {
      for (const n of [p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0]) {
        assert.ok(Number.isFinite(n), `${name}: non-finite dimension`)
      }
      assert.ok(p.box.w > 0 && p.box.d > 0 && p.h > 0, `${name}: positive dimensions`)
      assert.ok(
        p.roughness !== undefined && p.roughness >= MIN_MATTE_ROUGHNESS && p.roughness <= 1,
        `${name}: matte roughness >= ${MIN_MATTE_ROUGHNESS}, got ${p.roughness}`,
      )
      const sat = hsvSaturation(p.color)
      assert.ok(
        sat < MAX_HSV_SATURATION,
        `${name}: color ${p.color} has HSV saturation ${(sat * 100).toFixed(1)}% >= ${MAX_HSV_SATURATION * 100}%`,
      )
      // Rotated silhouette parts are never solid collision boxes.
      if (p.rot) assert.ok(!p.solid, `${name}: rotated part must not be solid`)
    }
  }
})

test('Curly floatplane has pontoons, spinner cone, braced wings, empennage, and clear cabin seating anchors', () => {
  assert.equal(planeHull.filter((p) => p.solid).length, 0, 'flight hull carries no solid props')
  assert.ok(planeHull.some((p) => p.shape === 'cone'), 'includes propeller spinner / pontoon cones')
  assert.ok(planeHull.some((p) => p.rot !== undefined), 'includes angled struts and raked windshield')
  const b = boundsOf(planeHull)
  assert.ok(b.maxX - b.minX >= 10.5 && b.maxX - b.minX <= 11.5, `wingspan ~11 m, got ${(b.maxX - b.minX).toFixed(2)}`)
  assert.ok(b.minY >= 0, 'floats rest at y >= 0')
  // Pilot and Owen seats sit inside the cabin footprint with headroom below the wing.
  for (const seat of [PILOT_SEAT, OWEN_SEAT]) {
    assert.ok(Math.abs(seat.x) < 0.55, 'seat inside cabin width')
    assert.ok(seat.z > -1.5 && seat.z < 2.2, 'seat inside cabin length')
  }
  // Cabin interior has no solid partition at seat z = 1.2 (windshield sits forward at z > 2).
  const cabinCenterBlockers = planeHull.filter(
    (p) => Math.abs(p.box.x) < 0.2 && Math.abs(p.box.z - OWEN_SEAT.z) < 0.4 && p.box.d < 0.5 && (p.y ?? 0) > CABIN_FLOOR,
  )
  assert.equal(cabinCenterBlockers.length, 0, 'cabin camera sightline is unobstructed')
})

test('Jake winter ski plane in owensCamp preserves exact solid footprint and all walk paths', () => {
  const solidAtPlane = winterCamp.filter((p) => p.solid && Math.abs(p.box.x - PLANE.x) < 0.5 && Math.abs(p.box.z - PLANE.z) < 0.5)
  assert.equal(solidAtPlane.length, 1, 'single solid fuselage box at PLANE')
  assert.deepEqual(solidAtPlane[0]!.box, { x: PLANE.x, z: PLANE.z, w: 1.0, d: 6.4 })
  assert.equal(solidAtPlane[0]!.occludes, true)

  const walls = solids(spaces.owensCamp)
  for (const spot of ['stove', 'cache', 'marker'] as const) {
    const chain = [WINTER_SPAWN, HUB, ...WAYS[spot]]
    for (let i = 1; i < chain.length; i++) {
      checkClearLine(chain[i - 1]!, chain[i]!, walls, `owensCamp ${spot} leg ${i}`)
    }
  }
})

test('bushStrip ski planes preserve solid footprints, wing-tarp alignment, and walk paths to Curly and bench', () => {
  const curlyFuselage = strip.props.find((p) => p.solid && p.box.x === 2 && p.box.z === -2)
  assert.ok(curlyFuselage, 'Curly plane solid fuselage at (2, -2)')
  assert.deepEqual(curlyFuselage.box, { x: 2, z: -2, w: 5.0, d: 1.2 })
  assert.equal(curlyFuselage.occludes, true)

  const walls = solids(strip)
  checkClearLine(STRIP_SPAWN, vec(-3.4, 3.4), walls, 'strip spawn to staging')
  checkClearLine(vec(-3.4, 3.4), vec(CURLY_AT.x - 0.8, CURLY_AT.z - 0.4), walls, 'strip staging to Curly')
  checkClearLine(STRIP_SPAWN, vec(BENCH_AT.x - 1.2, BENCH_AT.z + 0.6), walls, 'strip spawn to bench')
})

test('Fairbanks PD cruiser on Second Avenue preserves solid footprint, wheels, beacon, and walk to officer', () => {
  const solidCruiser = cruiser.filter((p) => p.solid)
  assert.equal(solidCruiser.length, 1, 'single solid chassis box')
  assert.deepEqual(solidCruiser[0]!.box, { x: CRUISER.x, z: CRUISER.z, w: 4.8, d: 1.8 })
  assert.ok(cruiser.filter((p) => p.shape === 'cylinder').length >= 9, '4 wheels + 4 hubcaps + beacon/antenna/exhaust')
  assert.ok(cruiser.some((p) => p.glow), 'headlights and roof beacon glow')

  const walls = solids(spaces.street)
  checkClearLine(STREET_SPAWN, vec(OFFICER_AT.x - 0.8, OFFICER_AT.z + 0.3), walls, 'street spawn to officer')
})

test('Richardson Highway pickup truck and Trooper cruiser have proper footprints, wheels, and open pickup bed/rear glass', () => {
  assert.equal(TRUCK_HULL.filter((p) => p.solid).length, 0)
  assert.equal(CRUISER_HULL.filter((p) => p.solid).length, 0)

  const tb = boundsOf(TRUCK_HULL)
  assert.ok(tb.maxZ - tb.minZ >= TRUCK_LENGTH && tb.maxZ - tb.minZ <= TRUCK_LENGTH + 0.3, 'pickup length matches TRUCK_LENGTH')
  // Rotated axle-aligned wheels (diameter = box.w, center y = y + h/2) touch the road at y = 0.
  const tires = TRUCK_HULL.filter((p) => p.shape === 'cylinder' && !p.flat)
  assert.equal(tires.length, 4, 'pickup has 4 tires')
  for (const t of tires) {
    const bottomY = (t.y ?? 0) + t.h / 2 - t.box.w / 2
    assert.ok(Math.abs(bottomY) < 1e-9, `pickup tire rests on ground (got bottomY=${bottomY})`)
  }
  // Rear window glass is thin (d <= 0.08), not an opaque full-depth cab slab.
  const rearGlass = TRUCK_HULL.find((p) => Math.abs(p.box.z) < 0.1 && (p.y ?? 0) >= 1.2 && p.box.d <= 0.08)
  assert.ok(rearGlass, 'pickup has thin rear window glass')

  const cb = boundsOf(CRUISER_HULL)
  assert.ok(cb.maxZ - cb.minZ >= 5.0 && cb.maxZ - cb.minZ <= 5.3, 'Trooper cruiser length ~5.0 m')
  const lightBarMount = CRUISER_HULL.find((p) => p.box.x === 0 && Math.abs(p.box.z - LIGHT_BAR.red.box.z) < 0.05 && (p.y ?? 0) >= 1.6)
  assert.ok(lightBarMount, 'Trooper cruiser has a roof lightbar mount')
  assert.ok(Math.abs((lightBarMount.y ?? 0) + lightBarMount.h - LIGHT_BAR.red.y!) <= 0.02, 'Trooper roof lightbar mount sits right beneath LIGHT_BAR')
})

test('placeProps maps cardinal headings consistently for position, dimensions, and local rotations', () => {
  const sample: readonly Prop[] = [
    { box: { x: 1, z: 2, w: 0.4, d: 1.2 }, h: 0.5, color: '#888888', roughness: 0.6, rot: [30, 0, -20] },
  ]
  const at = vec(10, 20)
  assert.deepEqual(placeProps(sample, at, 'south')[0]!.box, { x: 11, z: 22, w: 0.4, d: 1.2 })
  assert.deepEqual(placeProps(sample, at, 'north')[0]!.box, { x: 9, z: 18, w: 0.4, d: 1.2 })
  assert.deepEqual(placeProps(sample, at, 'north')[0]!.rot, [-30, 0, 20])
  assert.deepEqual(placeProps(sample, at, 'east')[0]!.box, { x: 12, z: 19, w: 1.2, d: 0.4 })
  assert.deepEqual(placeProps(sample, at, 'east')[0]!.rot, [-20, 0, -30])
  assert.deepEqual(placeProps(sample, at, 'west')[0]!.box, { x: 8, z: 21, w: 1.2, d: 0.4 })
  assert.deepEqual(placeProps(sample, at, 'west')[0]!.rot, [20, 0, 30])
  // Direct builders return non-empty assemblies.
  assert.ok(bushFloatplane().length > 0 && policeCruiser().length > 0 && highwayPickup().length > 0)
})
