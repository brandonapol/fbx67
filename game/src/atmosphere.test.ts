import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BREATH_DURATION_S, BREATH_PERIOD_S, SMOKE_PUFFS_PER_CHIMNEY, breathPuff, chimneysFor, smokePuffAt } from './atmosphere.ts'

test('breathPuff emits a rising forward-drifting puff during exhale and rests between breaths', () => {
  const start = breathPuff(0.2, { x: 10, z: 20 }, 0, 1.8)
  const late = breathPuff(1.2, { x: 10, z: 20 }, 0, 1.8)
  assert.ok(start && late)
  assert.ok(late.y > start.y, 'breath rises')
  assert.ok(late.z > start.z, 'breath drifts forward along facing=0 (+z)')
  assert.ok(late.scale > start.scale, 'breath expands')
  const peak = breathPuff(BREATH_DURATION_S / 2, { x: 10, z: 20 }, 0, 1.8)
  assert.ok(peak && peak.opacity > 0 && peak.opacity <= 0.2, 'breath stays a faint translucent puff')
  assert.equal(breathPuff(BREATH_DURATION_S + 0.5, { x: 10, z: 20 }, 0, 1.8), undefined)
  assert.ok(breathPuff(BREATH_PERIOD_S + 0.4, { x: 10, z: 20 }, 0, 1.8) !== undefined)
})

test('chimneysFor activates only in downtown during freezeup and winter', () => {
  assert.equal(chimneysFor('downtown', 'summer').length, 0)
  assert.equal(chimneysFor('downtown', 'flood').length, 0)
  assert.equal(chimneysFor('bar', 'winter').length, 0)
  assert.ok(chimneysFor('downtown', 'freezeup').length >= 5)
  assert.ok(chimneysFor('downtown', 'winter').length >= 5)
})

test('smokePuffAt rises smoothly from roof height and fades out near the top of its cycle', () => {
  const [c] = chimneysFor('downtown', 'winter')
  const low = smokePuffAt(c, 0, 0.5)
  const high = smokePuffAt(c, 0, 5.2)
  assert.ok(low.y > c.y && high.y > low.y)
  assert.ok(high.scale > low.scale)
  assert.ok(low.opacity > high.opacity)
  assert.equal(SMOKE_PUFFS_PER_CHIMNEY, 5)
})
