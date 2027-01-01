import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import type { Prop } from './levels.ts'
import {
  MAX_HSV_SATURATION,
  MAX_VEHICLE_PARTS,
  MIN_LUMA,
  MIN_ROUGHNESS,
  PERIOD_PAINTS,
  pickup1967,
  placeVehicle,
  sedan1967,
  trooperCruiser1967,
} from './vehicles.ts'
import { downtownStreetVehicles, doors, legs, pieces, spawns } from './downtown.ts'
import { LEGS } from './trail.ts'
import { RADIUS, hits, vec } from './world.ts'

const parseHex = (hex: string): readonly [number, number, number] => {
  assert.match(hex, /^#[0-9a-f]{6}$/i, `valid hex color: ${hex}`)
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const hsvSaturation = (hex: string): number => {
  const [r, g, b] = parseHex(hex).map((c) => c / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

const rec709Luma = (hex: string): number => {
  const [r, g, b] = parseHex(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const checkVehicleInvariants = (name: string, props: readonly Prop[]): void => {
  assert.ok(props.length >= 16, `${name}: expected rich 1967 vehicle geometry (>= 16 parts), got ${props.length}`)
  assert.ok(props.length <= MAX_VEHICLE_PARTS, `${name}: prop count ${props.length} exceeds ${MAX_VEHICLE_PARTS} budget cap`)

  for (const p of props) {
    for (const n of [p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0]) {
      assert.ok(Number.isFinite(n), `${name}: non-finite dimension`)
    }
    assert.ok(p.box.w > 0 && p.box.d > 0 && p.h > 0, `${name}: positive dimensions`)
    assert.ok(
      p.roughness !== undefined && p.roughness >= MIN_ROUGHNESS && p.roughness <= 1,
      `${name}: roughness >= ${MIN_ROUGHNESS}, got ${p.roughness}`,
    )
    const sat = hsvSaturation(p.color)
    assert.ok(
      sat < MAX_HSV_SATURATION,
      `${name}: color ${p.color} HSV saturation ${(sat * 100).toFixed(1)}% >= ${MAX_HSV_SATURATION * 100}%`,
    )
    const luma = rec709Luma(p.color)
    assert.ok(luma >= MIN_LUMA, `${name}: color ${p.color} Rec.709 luma ${luma.toFixed(1)} < ${MIN_LUMA}`)
    if (p.rot) assert.ok(!p.solid, `${name}: rotated visual part must not be solid`)
  }

  // Wheels (4 rubber tires + 4 hubcaps = 8 rotated cylinders)
  const wheels = props.filter((p) => p.shape === 'cylinder' && p.rot?.[2] === 90)
  assert.equal(wheels.length, 8, `${name}: expected 4 tires + 4 hubcaps`)

  // Chrome bumpers (front + rear with metalness > 0 and full width)
  const bumpers = props.filter((p) => (p.metalness ?? 0) > 0 && p.shape !== 'cylinder' && p.box.w >= 1.8)
  assert.ok(bumpers.length >= 2, `${name}: expected chrome front and rear bumpers`)

  // Dark tinted glass (windshield + greenhouse)
  const glass = props.filter((p) => p.color === '#3b4952')
  assert.ok(glass.length >= 2, `${name}: expected tinted windshield and cabin glass`)

  // Headlights (2 round cylinders rotated on X) and red taillights (2)
  const headlights = props.filter((p) => p.shape === 'cylinder' && p.rot?.[0] === 90)
  const taillights = props.filter((p) => p.color === '#9c423c')
  assert.equal(headlights.length, 2, `${name}: expected 2 round headlights`)
  assert.equal(taillights.length, 2, `${name}: expected 2 red taillights`)
}

test('sedan1967, pickup1967, and trooperCruiser1967 emit valid, bounded 1967 vehicle assemblies', () => {
  checkVehicleInvariants('sedan1967 (teal)', sedan1967({ paint: PERIOD_PAINTS.teal, solid: true }))
  checkVehicleInvariants('sedan1967 (wagon)', sedan1967({ paint: PERIOD_PAINTS.cream, wagon: true, solid: true }))
  checkVehicleInvariants('pickup1967 (lumber)', pickup1967({ paint: PERIOD_PAINTS.rustRed, load: 'lumber', solid: true }))
  checkVehicleInvariants('pickup1967 (jerrycan)', pickup1967({ paint: PERIOD_PAINTS.slateBlue, load: 'jerrycan', solid: true }))
  checkVehicleInvariants('pickup1967 (tarp)', pickup1967({ paint: PERIOD_PAINTS.forestGreen, load: 'tarp', solid: true }))
  checkVehicleInvariants('trooperCruiser1967 (red)', trooperCruiser1967({ solid: true, beaconColor: 'red' }))
  checkVehicleInvariants('trooperCruiser1967 (amber)', trooperCruiser1967({ solid: true, beaconColor: 'amber' }))

  // Every period paint swatch stays desaturated and above the shadow luma floor.
  for (const [name, hex] of Object.entries(PERIOD_PAINTS)) {
    assert.ok(hsvSaturation(hex) < MAX_HSV_SATURATION, `paint ${name} (${hex}) is desaturated`)
    assert.ok(rec709Luma(hex) >= MIN_LUMA, `paint ${name} (${hex}) holds luma floor`)
  }
})

test('trooperCruiser1967 has two-tone navy/cream body, glowing roof beacon dome, and front push-bumper', () => {
  const cruiser = trooperCruiser1967({ solid: true })
  assert.ok(cruiser.some((p) => p.color === '#2c3b4f' && p.solid), 'navy solid lower body')
  assert.ok(cruiser.some((p) => p.color === '#cfc4a2'), 'cream/gold period two-tone roof & doors')
  assert.ok(cruiser.some((p) => p.glow && p.shape === 'cylinder' && (p.y ?? 0) > 1.5), 'glowing roof beacon dome')
  const pushBumper = cruiser.find((p) => p.box.z > 2.5 && p.h >= 0.3)
  assert.ok(pushBumper, 'front push-bumper ahead of grille')
})

test('winter snowCap adds roof and hood snow cleanly without breaking prop budgets or collision', () => {
  for (const [name, base, snowy] of [
    ['sedan', sedan1967({ solid: true }), sedan1967({ solid: true, snowCap: true })],
    ['pickup', pickup1967({ solid: true }), pickup1967({ solid: true, snowCap: true })],
    ['cruiser', trooperCruiser1967({ solid: true }), trooperCruiser1967({ solid: true, snowCap: true })],
  ] as const) {
    checkVehicleInvariants(`${name} + snowCap`, snowy)
    assert.ok(snowy.length > base.length, `${name}: snowCap adds snow layers`)
    const added = snowy.slice(base.length)
    assert.ok(added.every((p) => !p.solid && p.flat), `${name}: snow cap pieces are non-solid and flat`)
    assert.ok(
      snowy.filter((p) => p.color === '#dfe4e8' && p.flat).length >= 2,
      `${name}: roof and hood snow caps present`,
    )
    assert.equal(
      snowy.filter((p) => p.solid).length,
      base.filter((p) => p.solid).length,
      `${name}: snowCap does not alter solid collision count`,
    )
  }
})

test('placeVehicle rotates canonical coordinates cleanly across all 4 cardinal headings', () => {
  const base = sedan1967({ length: 4.8, width: 1.84, solid: true })
  const at = vec(10, 20)
  for (const heading of ['north', 'south', 'east', 'west'] as const) {
    const placed = placeVehicle(base, at, heading)
    const hull = placed.find((p) => p.solid)!
    assert.equal(hull.box.x, at.x)
    assert.equal(hull.box.z, at.z)
    if (heading === 'north' || heading === 'south') {
      assert.equal(hull.box.w, 1.84)
      assert.equal(hull.box.d, 4.8)
    } else {
      assert.equal(hull.box.w, 4.8)
      assert.equal(hull.box.d, 1.84)
    }
  }
})

test('downtown street vehicles and PBR sidewalk/boardwalk/siding textures exist on disk and meet roughness floors', () => {
  const kinds = new Set(downtownStreetVehicles.map((v) => v.kind))
  assert.deepEqual([...kinds].sort(), ['pickup', 'sedan', 'trooperCruiser'])

  const textured = pieces.filter((p) => p.texture !== undefined)
  assert.ok(textured.length >= 20, `expected textured downtown walks/boardwalks/siding, got ${textured.length}`)
  const uniqueTextures = new Set(textured.map((p) => p.texture!))
  for (const rel of uniqueTextures) {
    assert.ok(existsSync(new URL(`../public/${rel}`, import.meta.url)), `missing PBR texture game/public/${rel}`)
  }
  for (const p of textured) {
    assert.ok(
      p.roughness !== undefined && p.roughness >= MIN_ROUGHNESS,
      `textured downtown piece ${p.texture} must keep roughness >= ${MIN_ROUGHNESS}`,
    )
  }

  // Every downtown street vehicle stays clear of prologue legs, Act 1 flood trail legs, spawns, and doors.
  const solidBoxes = downtownStreetVehicles.flatMap((v) => v.props.filter((p) => p.solid).map((p) => p.box))
  const sampleSegs = (pts: readonly (readonly [number, number])[]) =>
    pts.slice(1).flatMap(([x1, z1], i) => {
      const [x0, z0] = pts[i]!
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25)
      return Array.from({ length: n + 1 }, (_, k) => vec(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n))
    })
  const points = [
    ...legs.flatMap((l) => sampleSegs(l.route)),
    ...Object.values(LEGS).flatMap((l) => sampleSegs(l)),
    ...spawns.filter((s) => !s.inside).map((s) => vec(s.x, s.z)),
    ...doors.map((d) => d.at),
  ]
  for (const pt of points) {
    for (const b of solidBoxes) {
      assert.ok(!hits(pt, b, RADIUS + 0.05), `point (${pt.x.toFixed(2)}, ${pt.z.toFixed(2)}) collides with street vehicle ${JSON.stringify(b)}`)
    }
  }
})
