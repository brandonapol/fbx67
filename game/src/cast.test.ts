import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { initialState } from '../../text-game/src/state.ts'
import { clock, pov, season } from '../../text-game/src/story.ts'
import { spaces } from './levels.ts'
import { timeOf } from './lighting.ts'
import { INDOOR_PACE, JOG_SPEED, RUN_SPEED, WALK_SPEED, bodies, castFor, castIds, clipFor, clipIds, clipUrl, extraRigs, playbackRate, rigFor, rigIds, winterRigs } from './cast.ts'

const still = { speed: 0, sneaking: false, activity: 'stand', talking: false } as const

test('castFor maps the core, Act 1, and Act 2-4 cast and nothing else', () => {
  assert.equal(castFor('curly'), 'curly')
  assert.equal(castFor('eli'), 'eli')
  assert.equal(castFor('joan'), 'joan')
  assert.equal(castFor('lucy'), 'lucy')
  assert.equal(castFor('barnette'), 'barnette')
  assert.equal(castFor('ashby'), 'ashby')
  assert.equal(castFor('jake'), 'jake')
  assert.equal(castFor('officer'), 'officer')
  assert.equal(castFor('dekker'), 'dekker')
  assert.equal(castFor('hooded'), undefined)
})

test('speed picks idle, walk, sneak, jog and run', () => {
  assert.equal(clipFor(still), 'idle')
  assert.equal(clipFor({ ...still, speed: 1.4 }), 'walk')
  assert.equal(clipFor({ ...still, speed: 1.4, sneaking: true }), 'sneak')
  assert.equal(clipFor({ ...still, speed: 2.2 }), 'walk')
  assert.equal(clipFor({ ...still, speed: 2.7 }), 'jog')
  assert.equal(clipFor({ ...still, speed: JOG_SPEED }), 'jog')
  assert.equal(clipFor({ ...still, speed: RUN_SPEED }), 'run')
})

test('the paces rise walk, indoor, jog, run, and the indoor pace still plays the walk', () => {
  assert.ok(WALK_SPEED < INDOOR_PACE && INDOOR_PACE < JOG_SPEED && JOG_SPEED < RUN_SPEED)
  assert.equal(clipFor({ ...still, speed: INDOOR_PACE }), 'walk')
})

test('each moving clip plays at its own speed, so the town jog is not a slowed sprint', () => {
  assert.equal(playbackRate('run', RUN_SPEED), 1)
  assert.ok(playbackRate('run', JOG_SPEED) < 0.7 + 1e-9, 'the sprint clip at the town pace would skate')
  assert.ok(playbackRate('jog', JOG_SPEED) > 0.8 && playbackRate('jog', JOG_SPEED) <= 1)
  assert.ok(playbackRate('jog', 2.7) < playbackRate('jog', JOG_SPEED))
})

const manifest = JSON.parse(readFileSync(new URL('../assets/characters.json', import.meta.url), 'utf8')) as {
  characters: Record<string, unknown>
  clips: Record<string, unknown>
}

test('the game loads every clip the library ships, and every rig the library ships', () => {
  assert.deepEqual([...clipIds].sort(), Object.keys(manifest.clips).sort())
  assert.deepEqual([...rigIds].sort(), Object.keys(manifest.characters).sort())
})

test('Wade, Curly, Lucy and Eli wear winter rigs in freeze-up and deep winter, and swap back the rest of the year', () => {
  ;(['freezeup', 'winter'] as const).forEach((s) => {
    assert.equal(rigFor('wade', s), 'wadeWinter', `wade ${s}`)
    assert.equal(rigFor('curly', s), 'curlyWinter', `curly ${s}`)
    assert.equal(rigFor('lucy', s), 'lucyWinter', `lucy ${s}`)
    assert.equal(rigFor('eli', s), 'eliWinter', `eli ${s}`)
  })
  ;(['summer', 'flood', 'breakup'] as const).forEach((s) => {
    assert.equal(rigFor('wade', s), 'wade', `wade ${s}`)
    assert.equal(rigFor('curly', s), 'curly', `curly ${s}`)
    assert.equal(rigFor('lucy', s), 'lucy', `lucy ${s}`)
    assert.equal(rigFor('eli', s), 'eli', `eli ${s}`)
  })
})

test('a cast member with no winter rig wears the one they have in every season', () => {
  const without = castIds.filter((who) => !(who in winterRigs))
  assert.ok(without.length > 0)
  without.forEach((who) => (['summer', 'flood', 'freezeup', 'winter', 'breakup'] as const).forEach((s) => assert.equal(rigFor(who, s), who, `${who} ${s}`)))
})

test('only the cold seasons load winter clothes: the prologue, Act 1 and breakup load the cast alone', () => {
  ;(['summer', 'flood', 'breakup'] as const).forEach((s) => assert.deepEqual(extraRigs(s), [], s))
  ;(['freezeup', 'winter'] as const).forEach((s) => assert.deepEqual(extraRigs(s), Object.values(winterRigs), s))
})

// Through season(state), as the renderer reads it (timeOf), on every dated scene Wade is the player in. Act 4 has no
// clocks yet, so breakup is covered by rigFor above.
test('season(state) dresses the winter cast: summer clothes in Act 1, winter rigs in Acts 2 and 3', () => {
  const wades = sceneIds.map((scene) => ({ ...initialState, scene })).filter((s) => clock(s) !== undefined && pov(s) === 'wade')
  assert.deepEqual([...new Set(wades.map((s) => season(s)))].sort(), ['flood', 'freezeup', 'winter'])
  wades.forEach((s) => {
    const lit = timeOf(spaces.downtown, s).season
    const cold = season(s) !== 'flood'
    assert.equal(rigFor('wade', lit), cold ? 'wadeWinter' : 'wade', `wade ${s.scene}`)
    assert.equal(rigFor('curly', lit), cold ? 'curlyWinter' : 'curly', `curly ${s.scene}`)
    assert.equal(rigFor('lucy', lit), cold ? 'lucyWinter' : 'lucy', `lucy ${s.scene}`)
    assert.equal(rigFor('eli', lit), cold ? 'eliWinter' : 'eli', `eli ${s.scene}`)
  })
})

test('seated people stay seated while talking; standing people gesture', () => {
  assert.equal(clipFor({ ...still, activity: 'sit', talking: true }), 'sit')
  assert.equal(clipFor({ ...still, activity: 'sitDrink' }), 'sitDrink')
  assert.equal(clipFor({ ...still, talking: true }), 'talk')
  assert.equal(clipFor({ ...still, activity: 'drink' }), 'drink')
})

test('walk playback follows speed within limits', () => {
  assert.equal(playbackRate('walk', 1.4), 1)
  assert.equal(playbackRate('walk', 10), 1.6)
  assert.equal(playbackRate('idle', 3), 1)
  assert.equal(playbackRate('sneak', 0.7), 0.5)
})

test('clip urls are per character', () => {
  assert.equal(clipUrl('/fbx67/play/', 'wade', 'sit'), '/fbx67/play/characters/anims/wade/sit.glb')
})

test('each point of view has its body: Owen, Wade and Lucy their own model and clips, Wade higher-eyed and lighter-footed', () => {
  assert.equal(bodies.owen.cast, 'owen')
  assert.equal(bodies.wade.cast, 'wade')
  assert.equal(bodies.lucy.cast, 'lucy')
  assert.ok(bodies.wade.eye > bodies.owen.eye)
  assert.ok(bodies.wade.tread.pitch > bodies.owen.tread.pitch)
  assert.ok(bodies.wade.tread.weight < bodies.owen.tread.weight)
})
