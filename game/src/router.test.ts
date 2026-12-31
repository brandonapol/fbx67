import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place } from '../../text-game/src/story.ts'
import { route, sceneSpace, spaceFor } from './router.ts'
import { initialState } from '../../text-game/src/state.ts'
import { spaces } from './levels.ts'

const best: readonly number[] = (
  JSON.parse(readFileSync(new URL('../../text-game/routes/golden.json', import.meta.url), 'utf8')) as readonly { ending: string; path: string }[]
)
  .find((r) => r.ending === 'best')!
  .path.split(',')
  .map(Number)

test('each space answers to the act and place the story names for it, or only to the scenes it names', () => {
  Object.values(spaces).forEach((s) => s.act && s.place && !s.scenes && assert.equal(spaceFor(s.act, s.place), s.id))
  assert.equal(spaces.downtown.place, undefined, 'downtown is walked through, never routed to')
  // The café plays the gossip visits only (dottiesCafe.ts): its place alone routes to Second Avenue outside it, where
  // the officer's stop plays (officerStop.ts).
  assert.equal(spaceFor(spaces.cafe.act!, spaces.cafe.place), 'street')
  spaces.cafe.scenes!.forEach((id) => assert.equal(sceneSpace({ ...initialState, scene: id }), 'cafe', id))
})

// a1_letter: Act 1's letter home, at no place with a space.
const letter = replay(Array.from({ length: 24 }, () => 1)).at(-1)!

// a1_barfight: Act 1 at the Silver Pan, which has a space in the prologue and its own in Act 1 (barfight.ts).
const barfight = replay(Array.from({ length: 19 }, () => 1)).at(-1)!

test('the story backdrop belongs to no act: a spaceless scene of any act shows its menu there', () => {
  assert.equal(spaces.story.act, undefined)
  assert.equal(letter.scene, 'a1_letter')
  assert.deepEqual(route(letter, 'story'), { to: 'menu' })
  assert.deepEqual(route(replay([1, 1, 1, 1]).at(-1)!, 'story'), { to: 'space', space: 'camp' })
})

test('a place the engine has no space for, or no place at all, has no space; a prologue one shows its menu', () => {
  assert.equal(spaceFor('Prologue', 'floatDock'), undefined)
  assert.equal(spaceFor('Prologue', undefined), undefined)
  const dock = replay([1, 1, 1]).at(-1)!
  assert.equal(place(dock), 'floatDock')
  assert.deepEqual(route(dock, 'room'), { to: 'menu' })
})

test('a scene with no space in an act the current space is not part of leaves for the text build', () => {
  assert.deepEqual(route(letter, 'flood'), { to: 'text' })
})

test('Act 1 opens on the sandbag line from the prologue flood, and its spaceless scenes show their menus there', () => {
  const flood = replay([1, 1, 1, 1, 1, 1]).at(-1)!
  assert.equal(flood.scene, 'a1_flood')
  assert.deepEqual(route(flood, 'flood'), { to: 'space', space: 'line' })
  assert.deepEqual(route(letter, 'line'), { to: 'menu' })
  assert.deepEqual(route(replay([1, 1, 1, 1, 1, 1, 2]).at(-1)!, 'line'), { to: 'space', space: 'cabin' }, 'the cabin, on the stay path')
})

test('the Silver Pan in Act 1 is its own space, not the prologue bar', () => {
  assert.equal(barfight.scene, 'a1_barfight')
  assert.deepEqual(route(barfight, 'story'), { to: 'space', space: 'pan' })
  assert.deepEqual(route(barfight, 'office'), { to: 'space', space: 'pan' })
  assert.equal(spaceFor('Prologue', 'silverPan'), 'bar')
})

test('a place with a space routes into it', () => {
  assert.deepEqual(route(replay([1, 1, 1, 1]).at(-1)!, 'room'), { to: 'space', space: 'camp' })
  assert.deepEqual(route(replay([1, 1, 1, 1, 1]).at(-1)!, 'camp'), { to: 'space', space: 'flood' })
})

test('a later act at a prologue place leaves for the text build, not the prologue space', () => {
  const later = replay(best).filter(
    (s) =>
      menu(s).act !== 'Prologue' &&
      sceneSpace(s) === undefined &&
      spaceFor(menu(s).act, place(s)) === undefined &&
      Object.values(spaces).some((sp) => sp.act === 'Prologue' && sp.place === place(s)),
  )
  assert.ok(later.length > 0, 'the best route revisits a prologue place')
  later.forEach((s) => assert.deepEqual(route(s, 'bar'), { to: 'text' }, s.scene))
})
