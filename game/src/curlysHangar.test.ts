import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place } from '../../text-game/src/story.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, label, press, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { route } from './router.ts'
import { spaces } from './levels.ts'
import { lighting } from './lighting.ts'
import { soundscapes } from './soundscape.ts'
import { engineSenders, walk } from './notesRatchet.ts'
import { poses } from './probe.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import {
  BENCH_SPOT,
  BRAID,
  CUT_LOOP_AT,
  CUT_LOOP_R,
  LINE_MATCH_SHOT,
  OFFICER_AT,
  SPAWN,
  TRACER,
  coilEnd,
  cutLoop,
  cutTail,
  lineMatchShot,
  matchProps,
} from './curlysHangar.ts'
import { OFFICER } from './officerStop.ts'
import type { Vec } from './world.ts'
import { angleTo, distance, sub, vec } from './world.ts'

// Curly's end at the hangar (curlysHangar.ts, #225): on the warn path, a3_curly routes to a3_hangar, where the officer
// lays Wade's cut piece of yellow tie-down line beside the coil in Curly's hangar (same yellow braid, same blue tracer
// thread, backward bowline still in it). On the confront and ignore paths a3_curly skips straight to a3_eli and never
// enters Curly's hangar. Played headless against the text build's `--choices` path.

const DT = 1 / 30
const hash = (path: readonly number[]): string => `#path=${path.join(',')}`
const textBuild = (g: Game) => replay(g.path).at(-1)!

const pathTo = (scene: SceneId, picks: Readonly<Record<string, number>> = {}): readonly number[] => {
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no path to ${scene}`)
    path.push(picks[replay(path).at(-1)!.scene] ?? 1)
  }
  return path
}

const walkTo = (g: Game, to: Vec): Game => {
  let cur = g
  for (let n = 0; distance(cur.pos, to) >= 0.15; n++) {
    if (n > 30 * 60) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)}`)
    cur = tick(cur, { dir: sub(to, cur.pos), hold: false, limit: distance(to, cur.pos) }, DT)
  }
  return cur
}

const atBench = (g: Game): Game => {
  const near = walkTo(g, vec(BENCH_SPOT.x, BENCH_SPOT.z + 1.2))
  return tick(near, { ...still, view: angleTo(near.pos, BENCH_SPOT) }, DT)
}

const warnHangar = startFrom(hash(pathTo('a3_hangar', { a2_jake: 1 })), '')

test('a3_hangar routes to Curly’s hangar on the warn path: Wade at the door, the officer by the workbench', () => {
  assert.equal(warnHangar.story.scene, 'a3_hangar')
  assert.equal(warnHangar.story.curlyPlan, 'warn')
  assert.equal(place(warnHangar.story), 'bushStrip')
  assert.deepEqual(route(warnHangar.story, 'story'), { to: 'space', space: 'curlysHangar' })
  assert.equal(warnHangar.space, 'curlysHangar')
  assert.deepEqual(warnHangar.pos, SPAWN)
  assert.equal(warnHangar.panel, undefined, 'no menu until Wade walks to the workbench')
  assert.deepEqual(available(warnHangar).map((i) => i.id), [BENCH_SPOT.id])
  assert.ok(spaces.curlysHangar.figures.some((f) => f.id === OFFICER && f.at === OFFICER_AT))
  const there = atBench(warnHangar)
  assert.equal(focus(there)?.id, BENCH_SPOT.id)
  assert.equal(label(there, BENCH_SPOT), BENCH_SPOT.prompt)
})

test('only the warn path enters Curly’s hangar: confront and ignore go straight from a3_curly to a3_eli', () => {
  ;([2, 3] as const).forEach((pick) => {
    const curly = startFrom(hash(pathTo('a3_curly', { a2_jake: pick })), '')
    assert.equal(curly.story.scene, 'a3_curly')
    assert.notEqual(curly.story.curlyPlan, 'warn')
    const after = press(curly, 'note:continue')
    assert.equal(after.story.scene, 'a3_eli')
    assert.notEqual(after.space, 'curlysHangar')
    assert.deepEqual(after.story, textBuild(after))
  })
})

test('handing over the line opens the close-up on the two braids and sends goInside on the text build’s path', () => {
  const there = atBench(warnHangar)
  assert.equal(lineMatchShot(there.look, there.space), undefined, 'follow camera until he hands over the line')
  const shown = interact(there)
  assert.equal(shown.look, 'lineMatch')
  assert.deepEqual(lineMatchShot(shown.look, shown.space), LINE_MATCH_SHOT)
  assert.equal(shown.panel?.title, menu(warnHangar.story).title)
  assert.equal(shown.panel?.text, menu(warnHangar.story).text)
  assert.deepEqual(shown.panel?.buttons.map((b) => b.id), ['note:goInside'])

  const after = press(shown, 'note:goInside')
  assert.equal(after.story.scene, 'a3_eli')
  assert.equal(after.space, 'hospitalLot')
  assert.equal(after.look, undefined)
  assert.deepEqual(after.story, textBuild(after), 'parity with node src/cli.ts --choices <path>')
})

test('the bench lays the coil’s free end beside Wade’s cut backward bowline, both with the yellow braid and blue tracer', () => {
  assert.ok(coilEnd.length > 5)
  assert.ok(cutLoop.length > 5)
  assert.ok(distance(cutTail.at(-1)!, CUT_LOOP_AT) > CUT_LOOP_R + 0.05, 'the tail leaves the loop outside it')
  assert.ok(matchProps.some((p) => p.color === BRAID), 'yellow braid')
  assert.ok(matchProps.some((p) => p.color === TRACER), 'blue tracer thread')
})

test('Curly’s hangar is lit as an interior by its overhead bulb, and its close-up poses cover every moral-weather band', () => {
  assert.ok(spaces.curlysHangar.interior)
  assert.ok(lighting('curlysHangar', 'winter', 'clear').lamp)
  assert.equal(soundscapes.curlysHangar.ground.surface, 'concrete')
  ;(['lineMatch', 'lineMatch_dusk', 'lineMatch_night'] as const).forEach((name) => {
    assert.equal(poses[name]?.space, 'curlysHangar', name)
    assert.deepEqual(poses[name]?.shot, LINE_MATCH_SHOT, name)
  })
})

test('the parity ratchet counts Curly’s hangar as the sender of a3_hangar:goInside', () => {
  const stops = walk()
  const hangarSenders = engineSenders(stops).filter((s) => s.key.startsWith('a3_hangar:'))
  assert.deepEqual([...new Set(hangarSenders.map((s) => s.key))], ['a3_hangar:goInside'])
  hangarSenders.forEach((s) => assert.deepEqual([s.space, s.spot], ['curlysHangar', BENCH_SPOT.id]))
})

test('Curly’s hangar wires corrugated-hangar-metal-albedo.webp onto hangar walls and doors with existing assets', () => {
  const textured = spaces.curlysHangar.props.filter((p) => p.texture !== undefined)
  assert.ok(textured.length >= 6, `expected 5 hangar wall segments + doors textured; got ${textured.length}`)
  const paths = new Set(textured.map((p) => p.texture))
  assert.ok(paths.has('textures/corrugated-hangar-metal-albedo.webp'), 'corrugated hangar metal albedo is wired')
  for (const p of textured) {
    assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `missing texture ${p.texture}`)
    assert.ok(p.tile && p.tile[0] >= 1 && p.tile[1] >= 1, 'valid UV tiling')
    assert.ok((p.roughness ?? p.rough ?? 0.85) >= 0.35, 'respects roughness floor')
  }
})
