import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chilledBody, breathAt, coldOf, overlayOf, shiverAt } from './coldView.ts'
import { SPAWN, SPAWN_FACING } from './owensCamp.ts'
import type { Game, Input } from './prologue.ts'
import { start, tick } from './prologue.ts'
import { setOff } from './skiing.ts'
import { startFrom } from './start.ts'
import type { Body } from './survival.ts'
import { BARE_LIMIT, FREEZE_LIMIT, NUMB_PACE, begin, fresh } from './survival.ts'
import type { Access } from './survivalPlay.ts'
import { noAccess, tells } from './survivalPlay.ts'
import { length, vec } from './world.ts'
import { ACT3_PATH } from '../smoke/act3Plan.ts'

// The cold you can see (#185): every state of the body shows, and reduced motion and high contrast change how.

const STILL: Access = { reduced: true, contrast: false }
const SHARP: Access = { reduced: false, contrast: true }

const at = (warmth: number, more: Partial<Body> = {}): Body => ({ ...fresh, warmth, ...more })
const steps = [at(3.5), at(2.5), at(1.5), at(0.5)]

const onSkis = (body: Body, sweat = 0): Game => ({ ...start(), space: 'search', ski: { ...setOff('ridge', body).ski, sweat } })

const atCamp = (body: Body): Game => ({ ...startFrom(`#path=${ACT3_PATH}`, ''), panel: undefined, dig: begin({ at: SPAWN, facing: SPAWN_FACING, dug: [] }, '1967-12-12T11:00', body) })

const rising = (ns: readonly number[]): boolean => ns.every((n, i) => i === 0 || n > ns[i - 1]!)

test('each step down in warmth shows: thicker and quicker breath, and more frost', () => {
  const looks = steps.map((b) => tells(b, false))
  assert.ok(rising(looks.map((l) => l.breath)))
  assert.ok(rising(looks.map((l) => -l.every)))
  assert.ok(rising(looks.map((l) => l.frost)))
  assert.deepEqual(looks.map((l) => l.shiver > 0), [false, false, true, true])
})

test('time spent freezing closes the frost to a whiteout at the limit', () => {
  const frost = [0, 0.5, 1].map((k) => tells(at(0.5, { freezing: k * FREEZE_LIMIT }), false).frost)
  assert.ok(rising(frost))
  assert.equal(frost[2], 1)
})

test('the breath puffs from nothing, spreads, and is gone before the next', () => {
  const l = tells(at(1.5), false)
  assert.deepEqual(breathAt(0, l), [], 'a capture held at t = 0 has no fog in it')
  const [early, late] = [breathAt(l.every * 0.1, l)[0]!, breathAt(l.every * 0.5, l)[0]!]
  assert.ok(late.size > early.size && late.ahead > early.ahead)
  assert.deepEqual(breathAt(l.every * 0.8, l), [])
  const thick = (b: Body): number => Math.max(...Array.from({ length: 100 }, (_, i) => breathAt(i / 20, tells(b, false))[0]?.alpha ?? 0))
  assert.ok(rising(steps.map(thick)))
})

test('hands and wet clothes show on the screen', () => {
  assert.equal(overlayOf(onSkis(at(3.5)), noAccess).fingers, 'fine')
  assert.equal(overlayOf(onSkis(at(3.5, { bare: BARE_LIMIT / 2 })), noAccess).fingers, 'pale')
  assert.equal(overlayOf(onSkis(at(3.5, { hands: 'white' })), noAccess).fingers, 'white')
  assert.equal(overlayOf(onSkis(at(3.5)), noAccess).rime, false)
  assert.equal(overlayOf(onSkis(at(3.5), 1), noAccess).rime, true)
})

test('numb feet slow the walk at Owen’s camp as they do the night’s walks', () => {
  const input: Input = { dir: vec(-1, 0) } as Input
  const speed = (b: Body): number => {
    const go = (g: Game, n: number): Game => (n <= 0 ? g : go(tick(g, input, 1 / 30), n - 1))
    const g = atCamp(b)
    assert.equal(g.space, 'owensCamp')
    return length(go(g, 30).vel)
  }
  const [fine, numb] = [speed(at(3.5)), speed(at(3.5, { feet: 'numb' }))]
  assert.ok(fine > 0)
  assert.ok(Math.abs(numb / fine - NUMB_PACE) < 0.01, `${numb} / ${fine}`)
})

test('reduced motion: the breath hangs still and thinner, no shiver, the frost stays', () => {
  const l = tells(at(0.5), false, STILL)
  assert.ok(breathAt(0, l).length > 0)
  assert.deepEqual(breathAt(0, l), breathAt(1.234, l))
  const peak = Math.max(...Array.from({ length: 60 }, (_, i) => breathAt(i / 30, tells(at(0.5), false))[0]?.alpha ?? 0))
  assert.ok(breathAt(0, l)[0]!.alpha < peak)
  const ts = Array.from({ length: 50 }, (_, i) => i / 17)
  assert.ok(ts.some((t) => shiverAt(t, tells(at(0.5), false)) !== 0))
  assert.ok(ts.every((t) => shiverAt(t, l) === 0))
  assert.equal(l.frost, tells(at(0.5), false).frost)
})

test('high contrast: words for the frost and rime, a thicker breath, the hand outlined', () => {
  const g = onSkis(at(0.5, { hands: 'white', feet: 'numb', freezing: 30 }), 1)
  const o = overlayOf(g, SHARP)
  assert.equal(o.frost, 0)
  assert.equal(o.rime, false)
  assert.equal(o.fingers, 'white')
  assert.equal(o.contrast, true)
  ;[/shaking/, /white/, /feet/, /sweat/].forEach((r) => assert.match(o.line ?? '', r))
  assert.equal(overlayOf(g, noAccess).line, undefined)
  assert.ok(tells(at(2.5), false, SHARP).breath > tells(at(2.5), false).breath)
  const both = coldOf(g, { reduced: true, contrast: true })!
  assert.equal(both.shiver, 0)
  assert.equal(both.puffs, false)
  assert.equal(both.frost, 0)
})

test('the cold is drawn in the dig and on skis, and nowhere outside a survival run', () => {
  assert.equal(chilledBody(atCamp(at(1.5)))?.body.warmth, 1.5)
  assert.equal(chilledBody(onSkis(at(2.5)))?.body.warmth, 2.5)
  assert.equal(chilledBody(start()), undefined)
  const none = overlayOf(start(), SHARP)
  assert.deepEqual([none.frost, none.rime, none.fingers, none.line], [0, false, 'fine', undefined])
  assert.equal(shiverAt(1.1, undefined), 0)
})
