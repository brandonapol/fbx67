import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { initialState } from '../../text-game/src/state.ts'
import { menu, send, sendMission } from '../../text-game/src/story.ts'
import type { NightOrder, NightSignal, State } from '../../text-game/src/types.ts'
import { starts } from '../smoke/starts.ts'
import { WRECK, heightAt } from './skiing.ts'
import {
  ORBIT_ALTITUDE,
  ORBIT_BANK,
  ORBIT_CENTER,
  ORBIT_CLEARANCE,
  ORBIT_PERIOD,
  ORBIT_RADIUS,
  SPOTTER_MATERIALS,
  SPOTTER_PARTS,
  STEADY_GLIDE,
  spotterPose,
  spotterVisible,
} from './spotterPlane.ts'
import { angleBetween, angleTo, distance, vec } from './world.ts'

// --- Story gating ----------------------------------------------------------------------------------------------------

test('spotterVisible is true only when nightSignal is stampX, and false for smoke, saveFire, or unset', () => {
  assert.equal(spotterVisible({ ...initialState, nightSignal: 'stampX' }), true)
  assert.equal(spotterVisible({ ...initialState, nightSignal: 'smoke' }), false)
  assert.equal(spotterVisible({ ...initialState, nightSignal: 'saveFire' }), false)
  assert.equal(spotterVisible(initialState), false)
})

const toCrash = (): State => {
  const camp = starts.find((s) => s.scene === 'a3_camp')!.path.split(',').map(Number)
  let s = replay(camp).at(-1)!
  while (s.scene !== 'a3_crash') s = send(s, menu(s).options[0]!.note)
  return s
}

test('spotterVisible matches every theLongNight mission ending at a3_search', () => {
  const crash = toCrash()
  const orders: readonly NightOrder[] = ['fire', 'jake']
  const signals: readonly NightSignal[] = ['smoke', 'stampX', 'saveFire']
  for (const order of orders) {
    for (const signal of signals) {
      const atSearch = sendMission(crash, `${order}.${signal}`)
      assert.equal(atSearch.scene, 'a3_search')
      assert.equal(spotterVisible(atSearch), signal === 'stampX', `${order}.${signal}`)
    }
  }
})

// --- Orbit, heading, and bank math -----------------------------------------------------------------------------------

test('spotterPose circles the wreck clearing at constant radius and altitude over one full period', () => {
  const wreckY = heightAt(WRECK)
  assert.deepEqual(ORBIT_CENTER, WRECK)
  assert.ok(ORBIT_ALTITUDE >= wreckY + ORBIT_CLEARANCE - 1e-9)

  for (const t of [0, 3.5, 8, 16, 24.25, ORBIT_PERIOD, 100, -12.5]) {
    const p = spotterPose(t)
    assert.ok(Number.isFinite(p.at.x) && Number.isFinite(p.at.z) && Number.isFinite(p.y))
    assert.ok(Number.isFinite(p.heading) && Number.isFinite(p.bank))
    assert.ok(Math.abs(distance(p.at, ORBIT_CENTER) - ORBIT_RADIUS) < 1e-9, `radius at t=${t}`)
    assert.equal(p.y, ORBIT_ALTITUDE)
  }

  const start = spotterPose(0)
  const full = spotterPose(ORBIT_PERIOD)
  assert.ok(distance(start.at, full.at) < 1e-9)
  assert.ok(angleBetween(start.heading, full.heading) < 1e-9)
})

test('spotterPose heading is always tangent to the direction of travel and banks into the left-hand turn', () => {
  const eps = 1e-4
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * ORBIT_PERIOD
    const p = spotterPose(t)
    const before = spotterPose(t - eps)
    const after = spotterPose(t + eps)
    const velocityHeading = angleTo(before.at, after.at)
    assert.ok(angleBetween(p.heading, velocityHeading) < 1e-6, `tangent heading at t=${t}`)
    // Negative Z roll drops the +X port wing into the left-hand (CCW from above) circle.
    assert.equal(p.bank, ORBIT_BANK)
    assert.ok(p.bank < -0.15 && p.bank > -0.6, `gentle bank angle: ${p.bank}`)
  }

  // At t = 0 (south of wreck, +Z), left-hand orbit heads east (+X, heading = +pi/2).
  const p0 = spotterPose(0)
  assert.ok(Math.abs(p0.at.x - WRECK.x) < 1e-9)
  assert.ok(Math.abs(p0.at.z - (WRECK.z + ORBIT_RADIUS)) < 1e-9)
  assert.ok(angleBetween(p0.heading, angleTo(vec(0, 0), vec(1, 0))) < 1e-9)
})

// --- Reduced-motion steady glide -------------------------------------------------------------------------------------

test('spotterPose freezes on a level steady glide pose when reducedMotion is true', () => {
  assert.equal(STEADY_GLIDE.bank, 0)
  assert.ok(Math.abs(distance(STEADY_GLIDE.at, ORBIT_CENTER) - ORBIT_RADIUS) < 1e-9)
  assert.equal(STEADY_GLIDE.y, ORBIT_ALTITUDE)

  for (const t of [0, 1, 7.5, ORBIT_PERIOD / 2, 123.45]) {
    assert.deepEqual(spotterPose(t, true), STEADY_GLIDE)
  }
})

// --- Low-poly silhouette, material compliance, and perf budget -------------------------------------------------------

const hsvSaturation = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

test('bush plane silhouette meets low-poly primitive budget, matte material rules, and has no brand markings', () => {
  assert.ok(SPOTTER_PARTS.length >= 12 && SPOTTER_PARTS.length <= 16, `part count: ${SPOTTER_PARTS.length}`)
  const ids = new Set(SPOTTER_PARTS.map((p) => p.id))
  assert.equal(ids.size, SPOTTER_PARTS.length, 'part ids are unique')

  const forbidden = /(cessna|piper|beech|havilland|beaver|cub|supercub|tailnum|n\d{3,})/i
  for (const part of SPOTTER_PARTS) {
    assert.ok(part.material in SPOTTER_MATERIALS, `known material for ${part.id}`)
    assert.ok(part.size.every((s) => s > 0), `positive dimensions for ${part.id}`)
    assert.equal(forbidden.test(part.id), false, `no brand or tail marking in ${part.id}`)
  }

  const materialEntries = Object.entries(SPOTTER_MATERIALS)
  assert.ok(materialEntries.length <= 8, 'few shared materials for low draw overhead')
  for (const [name, spec] of materialEntries) {
    assert.match(spec.hex, /^#[0-9a-f]{6}$/i, `valid hex for ${name}`)
    assert.ok(spec.roughness >= 0.45 && spec.roughness <= 1, `matte roughness >= 0.45 for ${name}: ${spec.roughness}`)
    assert.ok(hsvSaturation(spec.hex) <= 0.7, `desaturated albedo <= 70% HSV saturation for ${name}`)
    assert.equal(forbidden.test(name), false, `no brand name in material ${name}`)
  }
})
