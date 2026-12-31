import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { SceneId } from '../../text-game/src/types.ts'
import { replay } from '../../text-game/src/engine.ts'
import { menu } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { canLight, focus, interact, press } from './prologue.ts'
import { startFrom } from './start.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { ROUTE_NOTES, setOff } from './skiing.ts'
import { seatOf, sit } from './hotelBar.ts'
import { lightingFor } from './lighting.ts'
import { spaces } from './levels.ts'
import { vec } from './world.ts'

// Regression tests for #552: canLight(g) suppresses the cigarette prompt in implausible or active-minigame contexts
// (outdoors in rain, flood/line, helpTent, jail, hotelBar mid-song, highway, skiing) while keeping it working in
// story-relevant and plausible dry spaces (land office for Lucy's douse beat, bars, cafes, dry streets).

const hash = (path: readonly number[]): string => `#path=${path.join(',')}`

const pathTo = (scene: SceneId, start: readonly number[] = ACT2_PATH.split(',').map(Number)): readonly number[] => {
  const path = [...start]
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    assert.ok(n < 80, `did not reach ${scene}`)
    path.push(1)
  }
  return path
}

// Clear any nearby interactable focus so we test canLight's own context gates, not focus(g).
const clearFocus = (g: Game): Game => ({ ...g, pos: vec(99, 99), panel: undefined, holding: undefined })

test('canLight is suppressed in floodwater (line / flood) and outdoors in rain', () => {
  // Act 1 flood search on Cushman Street (line): pouring rain and deep water.
  const atLine = startFrom(hash(Array.from({ length: 7 }, () => 1)), '')
  assert.equal(atLine.space, 'line')
  assert.equal(lightingFor(spaces.line, atLine.story, atLine.path).rain, true)
  assert.equal(focus(clearFocus(atLine)), undefined)
  assert.equal(canLight(clearFocus(atLine)), false, 'cannot light a cigarette wading in floodwater / rain')

  // Even if Wade somehow stood in the flood space, NO_SMOKE + rain block it.
  const inFlood: Game = { ...clearFocus(atLine), space: 'flood' }
  assert.equal(canLight(inFlood), false, 'cannot light a cigarette in flood space')
})

test('canLight is suppressed inside helpTent and jail', () => {
  // St. Joseph's hospital triage tent (a1_ruling).
  const atTent = startFrom(hash(Array.from({ length: 16 }, () => 1)), '')
  assert.equal(atTent.space, 'helpTent')
  assert.equal(canLight(clearFocus(atTent)), false, 'cannot light a cigarette in the hospital help tent')

  // City jail drunk tank (a1_tank).
  const atJail = startFrom(hash(Array.from({ length: 22 }, () => 1)), '')
  assert.equal(atJail.space, 'jail')
  assert.equal(canLight(clearFocus(atJail)), false, 'cannot light a cigarette in the jail cell')
})

test('canLight is suppressed while playing guitar in hotelBar, but allowed before sitting down', () => {
  const atHotel = startFrom(hash([...pathTo('a2_hotel'), 1]), '')
  assert.equal(atHotel.space, 'hotelBar')
  assert.ok(atHotel.bar !== undefined)
  assert.equal(atHotel.bar.song, undefined)
  assert.equal(canLight(clearFocus(atHotel)), true, 'dry hotel bar before playing guitar allows lighting up')

  const s = seatOf('barStool')
  const playing: Game = { ...clearFocus(atHotel), pos: s.at, facing: s.facing, view: s.facing, bar: sit(atHotel.bar, 'barStool') }
  assert.ok(playing.bar?.song !== undefined)
  assert.equal(canLight(playing), false, 'cannot light a cigarette mid-guitar-song')
})

test('canLight is suppressed while driving on the highway and while skiing', () => {
  // Richardson Highway roadside stop (a2_heat).
  const atHighway = startFrom(hash(pathTo('a2_heat')), '')
  assert.equal(atHighway.space, 'highway')
  assert.equal(canLight(clearFocus(atHighway)), false, 'cannot light a cigarette while driving on the highway')

  // Act 3 ski search (a3_ski_down): active g.ski.
  const atSearchPrompt = startFrom(hash(pathTo('a3_search')), '')
  const option = menu(atSearchPrompt.story).options.find((o) => o.note === ROUTE_NOTES.ridge)
  assert.ok(option)
  const skiing = press(atSearchPrompt, `note:${option.note}`)
  assert.equal(skiing.space, 'search')
  assert.ok(skiing.ski !== undefined)
  assert.equal(canLight(skiing), false, 'cannot light a cigarette while skiing')

  // Also verify g.ski alone blocks canLight even if placed in a dry space.
  const office = startFrom(hash(Array.from({ length: 18 }, () => 1)), '')
  assert.equal(canLight({ ...office, ski: setOff('ridge').ski }), false)
})

test('canLight stays enabled in story-relevant and plausible dry spaces (office, Silver Pan, cafe, dry street)', () => {
  // Land office: preserves Lucy taking a lit cigarette from Wade's mouth and dropping it in the water.
  const office = startFrom(hash(Array.from({ length: 18 }, () => 1)), '')
  assert.equal(office.space, 'office')
  assert.equal(focus(office), undefined)
  assert.equal(canLight(office), true, 'land office preserves smoking for Lucy douse beat')
  assert.equal(interact(office).holding?.id, 'cigarette')

  // Silver Pan before the barfight starts.
  const pan = startFrom(hash(Array.from({ length: 19 }, () => 1)), '')
  assert.equal(pan.space, 'pan')
  assert.equal(pan.brawl, undefined)
  assert.equal(canLight(clearFocus(pan)), true, 'dry Silver Pan bar allows lighting up before brawl')

  // Dottie's Cafe in Act 2 (taking the cafe note from a2_heat).
  const atHeat = startFrom(hash(pathTo('a2_heat')), '')
  const cafeOpt = menu(atHeat.story).options.find((o) => o.note === 'cafe' || o.note === 'gossip')
  assert.ok(cafeOpt)
  const cafe = press(atHeat, `note:${cafeOpt.note}`)
  assert.equal(cafe.space, 'cafe')
  assert.equal(canLight(clearFocus(cafe)), true, 'dry cafe allows lighting up')

  // Second Avenue dry outdoor street in Act 2 (freeze-up, no rain).
  const dryStreet: Game = { ...clearFocus(atHeat), space: 'street', stop: undefined }
  assert.equal(lightingFor(spaces.street, dryStreet.story, dryStreet.path).rain, false)
  assert.equal(canLight(dryStreet), true, 'dry outdoor street in freeze-up allows lighting up')
})
