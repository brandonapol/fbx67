import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMBERS, EMBER_DRIFT, EMBER_FROM, EMBER_LIFE, EMBER_RISE, GLOW, KELVIN, SWING, WAVES, emberAt, firelight, kelvin } from './fireGlow.ts'

const channels = (hex: string): readonly number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const times = Array.from({ length: 6000 }, (_, i) => i / 60)
const embers = Array.from({ length: EMBERS }, (_, i) => i)

test('the firelight stays between 2200 and 2600 K, never out and never past its bound', () => {
  const [lo, hi] = KELVIN.map((k) => channels(kelvin(k)))
  const seen = times.map((t) => firelight(t, false))
  seen.forEach((l, i) => {
    assert.match(l.color, /^#[0-9a-f]{6}$/)
    channels(l.color).forEach((c, n) => assert.ok(c >= lo![n]! && c <= hi![n]!, `${l.color} at ${times[i]}`))
    assert.ok(l.intensity >= GLOW - SWING && l.intensity <= GLOW + SWING, `${l.intensity} at ${times[i]}`)
  })
  const strengths = seen.map((l) => l.intensity)
  assert.ok(Math.max(...strengths) - Math.min(...strengths) > SWING, 'it visibly flickers')
  const [r, g, b] = channels(kelvin(2400))
  assert.ok(r! > g! && g! > b!, 'warm')
})

test('the flicker is under three waves a second, and smooth from frame to frame', () => {
  WAVES.forEach(([hz]) => assert.ok(hz < 3))
  assert.ok(Math.abs(WAVES.reduce((n, [, share]) => n + share, 0) - 1) < 1e-9)
  times.slice(1).forEach((t, i) => assert.ok(Math.abs(firelight(t, false).intensity - firelight(times[i]!, false).intensity) < 0.03, `at ${t}`))
})

test('embers rise slowly from the flame, stay by the fire, and are the same at the same second', () => {
  embers.forEach((i) =>
    times.forEach((t) => {
      const e = emberAt(i, t, false)
      assert.ok(e.y >= EMBER_FROM && e.y <= EMBER_FROM + EMBER_RISE[1], `ember ${i} at ${t}: y ${e.y}`)
      assert.ok(Math.hypot(e.x, e.z) <= 0.08 + EMBER_DRIFT, `ember ${i} at ${t}`)
      assert.ok(e.alpha >= 0 && e.alpha <= 1)
      assert.deepEqual(emberAt(i, t, false), e)
    }),
  )
})

test('an ember climbs its whole life, and is out when it starts again', () => {
  embers.forEach((i) => {
    const track = times.map((t) => emberAt(i, t, false))
    const restarts = track.slice(1).flatMap((e, n) => (e.y < track[n]!.y ? [n] : []))
    assert.ok(restarts.length >= Math.floor(100 / EMBER_LIFE[1]) - 1 && restarts.length <= 100 / EMBER_LIFE[0] + 1, `ember ${i}: ${restarts.length} lives`)
    restarts.forEach((n) => {
      assert.ok(track[n]!.alpha < 0.05, 'burned out before it goes')
      assert.ok(track[n + 1]!.alpha < 0.05, 'and catches from nothing')
    })
    track.slice(1).forEach((e, n) => {
      const speed = (e.y - track[n]!.y) * 60
      assert.ok(speed < 1, `ember ${i} climbs at ${speed} m/s`)
    })
  })
})

test('reduced motion holds the light and every ember still', () => {
  const light = firelight(0, true)
  assert.equal(light.intensity, GLOW, 'at the middle of the flicker')
  times.forEach((t) => {
    assert.deepEqual(firelight(t, true), light)
    embers.forEach((i) => assert.deepEqual(emberAt(i, t, true), emberAt(i, 0, true)))
  })
})
