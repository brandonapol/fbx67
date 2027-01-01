import { test } from 'node:test'
import assert from 'node:assert/strict'
import { menu } from '../../text-game/src/story.ts'
import { startFrom } from '../src/start.ts'
import { poses } from '../src/probe.ts'
import { prologuePlayed, starts, startsPlayed, startsVisited } from './starts.ts'
import { spaces } from '../src/levels.ts'

test('each smoke start reaches its scene, every act has one, in a space its pose is for', () => {
  starts.forEach((s) => {
    const g = startFrom(`#path=${s.path}`, '')
    assert.equal(g.story.scene, s.scene, s.path)
    assert.equal(g.panel?.kind === 'error', false, s.scene)
    assert.equal(poses[s.pose]?.space, g.space, `${s.scene} starts in ${g.space}, pose ${s.pose} is not for it`)
    if (g.space === 'story' || s.menu) assert.equal(g.panel?.kind, 'story', `${s.scene}: a menu only over the story backdrop, or where the start says so`)
    else if (g.panel) assert.deepEqual(g.panel.buttons.map((b) => b.id), ['close'], `${s.scene}: a panel in a space only shows its scene text`)
    ;(s.also ?? []).forEach((p) => assert.equal(poses[p]?.space, g.space, `${s.scene}: pose ${p} is not for ${g.space}`))
  })
  assert.deepEqual(
    [...new Set(starts.map((s) => menu(startFrom(`#path=${s.path}`, '').story).act))],
    ['Act 1: Flood', 'Act 2: Freeze-up', 'Act 3: Deep Winter', 'Act 4: Breakup'],
  )
})

// Regression: the prologue run budgets every space in levels.ts, so each Act 1 space needs a start that records frames
// in it. The Silver Pan (pan) had none and the run failed with "pan: no frames recorded".
test('every Act 1 space has a smoke start that opens in it', () => {
  const opened = new Set(starts.map((s) => startFrom(`#path=${s.path}`, '').space))
  Object.values(spaces)
    .filter((sp) => sp.act === 'Act 1: Flood')
    .forEach((sp) => assert.ok(opened.has(sp.id), `${sp.id} has no start`))
})

// Regression: the wreck (engineOut.ts) had no start, and the run failed with "wreck: no frames recorded". Each Act 3
// space needs a start that opens in it, except Cushman (rashNight.ts), which is reached mid-scene during the safe plan
// and visited by the probe in startsSmoke.test.ts.
test('every Act 3 space has a smoke start that opens in it', () => {
  const opened = new Set(starts.map((s) => startFrom(`#path=${s.path}`, '').space))
  Object.values(spaces)
    .filter((sp) => sp.act === 'Act 3: Deep Winter' && !startsVisited.includes(sp.id))
    .forEach((sp) => assert.ok(opened.has(sp.id), `${sp.id} has no start`))
})

// Regression: the ice jam (iceJam.ts) had no start, and the run failed with "iceJam: no frames recorded". Each Act 4
// space needs a start that opens in it.
test('every Act 4 space has a smoke start that opens in it', () => {
  const opened = new Set(starts.map((s) => startFrom(`#path=${s.path}`, '').space))
  Object.values(spaces)
    .filter((sp) => sp.act === 'Act 4: Breakup')
    .forEach((sp) => assert.ok(opened.has(sp.id), `${sp.id} has no start`))
})

// Regression: the same for Act 2. The starts run visits the Eielson blockout and the hotel bar on their own (by the
// probe); every other Act 2 space needs a start, and the Chiefs meeting's hall had none, so the run failed with "hall:
// no frames recorded".
test('every Act 2 space but those the run visits has a smoke start that opens in it', () => {
  const opened = new Set(starts.map((s) => startFrom(`#path=${s.path}`, '').space))
  Object.values(spaces)
    .filter((sp) => sp.act === 'Act 2: Freeze-up' && !startsVisited.includes(sp.id))
    .forEach((sp) => assert.ok(opened.has(sp.id), `${sp.id} has no start`))
})

// Regression (#579): splitting scene starts out of Prologue smoke must keep every non-story space budgeted by exactly
// one of the two jobs, and every space in startsPlayed must be opened by a start or visited by the probe.
test('prologuePlayed and startsPlayed partition every non-story space, and starts covers startsPlayed', () => {
  const all = Object.keys(spaces).filter((id) => id !== 'story')
  assert.deepEqual([...prologuePlayed, ...startsPlayed].sort(), [...all].sort())
  assert.equal(prologuePlayed.length + startsPlayed.length, new Set([...prologuePlayed, ...startsPlayed]).size)
  const covered = new Set([...starts.map((s) => startFrom(`#path=${s.path}`, '').space), ...startsVisited])
  startsPlayed.forEach((id) => assert.ok(covered.has(id), `${id} is in startsPlayed but neither opened by starts nor in startsVisited`))
})
