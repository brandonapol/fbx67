import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { CABIN_SPOT } from './huntingCabin.ts'
import { clampPace, stepAtPace } from './pace.ts'
import { interact, press, skipActiveCutscene, start, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { angleTo, distance, sub } from './world.ts'

const pathTo = (scene: SceneId, picks: Readonly<Record<string, number>> = {}): readonly number[] => {
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no path to ${scene}`)
    path.push(picks[replay(path).at(-1)!.scene] ?? 1)
  }
  return path
}

// Regression for #576: pace(0) suspends timed progression so a3_hangar cannot finish writing Mama's letter and move
// from story to curlysHangar between lighting-band captures.
test('clampPace allows 0 to freeze game ticking without clamping back to 1 (#576)', () => {
  assert.equal(clampPace(0), 0)
  assert.equal(clampPace(-3), 0)
  assert.equal(clampPace(0.4), 0)
  assert.equal(clampPace(1), 1)
  assert.equal(clampPace(4), 4)
})

test('stepAtPace at 0 freezes Mama’s letter at a3_hangar in its space while non-zero pace finishes it (#576)', () => {
  let curly = startFrom(`#path=${pathTo('a3_curly', { a2_jake: 1 }).join(',')}`, '')
  assert.equal(curly.story.scene, 'a3_curly')
  assert.equal(curly.space, 'huntingCabin')
  for (let n = 0; distance(curly.pos, CABIN_SPOT) > CABIN_SPOT.r * 0.75 && n < 30 * 30; n++) {
    curly = tick(curly, { dir: sub(CABIN_SPOT, curly.pos), hold: false }, 1 / 30)
  }
  curly = tick(curly, { ...still, view: angleTo(curly.pos, CABIN_SPOT) }, 1 / 30)
  const writing = press(skipActiveCutscene(interact(curly)), 'note:continue')
  assert.equal(writing.story.scene, 'a3_hangar')
  assert.equal(writing.space, 'huntingCabin')
  assert.ok(writing.home?.writing, 'Mama’s letter is still writing its closing line')

  let frozen = writing
  for (let f = 0; f < 10; f++) {
    frozen = stepAtPace(frozen, 0, (g) => tick(g, still, 0.1))
  }
  assert.equal(frozen.space, 'huntingCabin', 'pace(0) keeps a3_hangar in huntingCabin space')
  assert.equal(frozen.home?.writing?.shown, 0, 'the pen does not advance while pace is 0')

  let running = frozen
  for (let f = 0; f < 10; f++) {
    running = stepAtPace(running, 4, (g) => tick(g, still, 0.1))
  }
  assert.equal(running.space, 'curlysHangar', 'restoring pace finishes the letter and enters Curly’s hangar')
  assert.equal(running.home, undefined)
})

test('stepAtPace runs only one tick per frame while a cutscene is active (#587)', () => {
  const intro = start()
  assert.equal(intro.cutscene?.id, 'p_bar_intro')
  let calls = 0
  const stepped = stepAtPace(intro, 4, (g) => {
    calls += 1
    return tick(g, still, 0.1)
  })
  assert.equal(calls, 1, 'cutscenes do not fast-forward at FAST pace')
  assert.equal(stepped.cutscene?.id, 'p_bar_intro')
  assert.ok(Math.abs((stepped.cutscene?.t ?? 0) - 0.1) < 1e-9)
})
