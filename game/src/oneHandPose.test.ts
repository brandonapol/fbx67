import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { sceneIds, sceneIndex } from '../../text-game/src/sceneIds.ts'
import { oneHanded, pov } from '../../text-game/src/story.ts'
import { ACT3_PATH, SLUNG_PATH } from '../smoke/act3Plan.ts'
import type { Left } from './oneHandPose.ts'
import { DRAG, DRAG_EVERY, armsOf, pushAt, stepLeft } from './oneHandPose.ts'
import { doors } from './downtown.ts'
import { poses, posed } from './probe.ts'
import type { Game } from './prologue.ts'
import { CIGARETTE, LIGHT_TIME, interact } from './prologue.ts'
import { startFrom } from './start.ts'
import { vec } from './world.ts'

const at = (path: string): Game => startFrom(`#path=${path}`, '')
const slung = at(SLUNG_PATH)

// Wade in the wreck's snow after the fall, or anywhere else a test puts him.
const inWreck: Game = { ...slung, space: 'wreck', pos: vec(3, 5), panel: undefined, vel: vec(0, 0) }

test('past the fall Wade plays the one-handed set, in the state the text build reaches on the same path', () => {
  assert.deepEqual(slung.story, replay(slung.path).at(-1))
  assert.ok(oneHanded(slung.story))
  assert.deepEqual(armsOf(inWreck), { left: 'free', cigarette: false })
})

test('the set follows oneHanded(state) on every scene Wade is the player, and is never Lucy’s or Owen’s', () => {
  const on = sceneIds.map((scene) => ({ ...slung, story: { ...slung.story, scene } }))
  on.forEach((g) => assert.equal(armsOf(g) !== undefined, oneHanded(g.story) && pov(g.story) === 'wade', g.story.scene))
  assert.equal(armsOf(on[sceneIndex('a3_arm') - 1]!), undefined, 'the scene before the fall')
  assert.ok(armsOf(on[sceneIndex('a3_arm')]!), 'the fall')
  assert.equal(armsOf(at(ACT3_PATH)), undefined, 'Lucy at the camp')
})

test('walking or standing, his left hand is free', () => {
  assert.equal(armsOf({ ...inWreck, vel: vec(0, 1.4) })?.left, 'free')
  assert.equal(armsOf(inWreck)?.left, 'free')
})

test('he lights and smokes a cigarette with his left hand, a drag at a time', () => {
  const lighting = interact(inWreck)
  assert.deepEqual(lighting.holding, { id: CIGARETTE, progress: 0, time: LIGHT_TIME })
  assert.deepEqual(armsOf(lighting), { left: 'smoke', cigarette: true })
  const lit: Game = { ...inWreck, lit: true }
  assert.deepEqual(armsOf({ ...lit, t: DRAG_EVERY }), { left: 'smoke', cigarette: true })
  assert.deepEqual(armsOf({ ...lit, t: DRAG + 0.1 }), { left: 'free', cigarette: true }, 'between drags it is in his hand')
})

test('stopped at a door, or trying a locked one, his left hand goes to the knob; walking past it does not', () => {
  const door = doors.find((d) => d.id === 'landOffice')!
  const there: Game = { ...inWreck, space: 'downtown', pos: door.at, facing: 0, view: 0 }
  assert.equal(armsOf(there)?.left, 'door')
  assert.equal(armsOf({ ...there, vel: vec(0, 1.4) })?.left, 'free')
  const tried = interact(there)
  assert.equal(tried.panel?.kind, 'locked')
  assert.equal(armsOf(tried)?.left, 'door')
  const dock = doors.find((d) => d.id === 'floatDock')!
  assert.equal(armsOf({ ...there, pos: dock.at })?.left, 'free', 'the dock has no knob')
})

const run = (left: Left | undefined, act: Left['act'], seconds: number): Left =>
  Array.from({ length: Math.round(seconds * 60) }).reduce<Left>((l) => stepLeft(l, act, 1 / 60), left ?? { act: 'free', age: 0, weight: 0 })

test('the left hand eases to what it does and back, and lets go of one thing before the next', () => {
  const up = run(undefined, 'smoke', 0.2)
  assert.ok(up.act === 'smoke' && up.weight > 0.3 && up.weight < 1)
  const smoking = run(up, 'smoke', 1)
  assert.equal(smoking.weight, 1)
  const letting = run(smoking, 'door', 0.2)
  assert.ok(letting.act === 'smoke' && letting.weight < 1, 'down from his mouth first')
  assert.deepEqual([run(letting, 'door', 1).act, run(letting, 'door', 1).weight], ['door', 1])
  const down = run(smoking, 'free', 1)
  assert.deepEqual([down.act, down.weight], ['free', 0])
})

test('a capture finds the hand already where it goes, and a door is pushed once', () => {
  assert.deepEqual(stepLeft(undefined, 'smoke', 0), { act: 'smoke', age: Infinity, weight: 1 })
  assert.equal(stepLeft(undefined, 'free', 0).weight, 0)
  assert.equal(pushAt(0), 0)
  assert.ok(pushAt(0.95) > 0.99)
  assert.equal(pushAt(3), 0)
  assert.equal(pushAt(Infinity), 0)
})

test('the smoke frames show the sling, and a cigarette in the second', () => {
  assert.deepEqual(armsOf(posed(inWreck, poses.sling!)), { left: 'free', cigarette: false })
  assert.deepEqual(armsOf(posed(inWreck, poses.sling_smoke!)), { left: 'smoke', cigarette: true })
})
