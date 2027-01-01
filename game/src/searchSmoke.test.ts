import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, weather } from '../../text-game/src/story.ts'
import { bands } from '../smoke/act1Plan.ts'
import { alsoFor } from '../smoke/act3Plan.ts'
import { starts } from '../smoke/starts.ts'
import type { V3 } from './camera.ts'
import { ARM, EYE, entry } from './camera.ts'
import { spaces } from './levels.ts'
import { lighting } from './lighting.ts'
import { posed, poses } from './probe.ts'
import type { Game } from './prologue.ts'
import { press, shows, skipActiveCutscene, still, tick } from './prologue.ts'
import { COLUMN, SIGHT, SMELL, THREAD, plumes, ringAt, smells } from './searchSmoke.ts'
import { skiTarget } from './skiBot.ts'
import type { RouteId } from './skiing.ts'
import { ROUTE_NOTES, SLOPE_TOP, WRECK, arrived, heightAt, startOf } from './skiing.ts'
import { startFrom } from './start.ts'
import { distance, sub, vec } from './world.ts'

const DT = 1 / 30
const routes = Object.keys(ROUTE_NOTES) as RouteId[]

const SEARCH = starts.find((s) => s.scene === 'a3_ski_down')!.path.split(',').map(Number).slice(0, -1)

// The search's prompt with each of Lucy's signals, by the menu's numbers at the choice just before it.
const signals = ['smoke', 'stampX', 'saveFire'] as const
const atSearch = (signal: (typeof signals)[number]): Game => {
  const g = startFrom(`#path=${[...SEARCH.slice(0, -1), signals.indexOf(signal) + 1].join(',')}`, '')
  assert.equal(g.story.scene, 'a3_search')
  assert.equal(g.story.nightSignal, signal)
  return g
}

const steer = (g: Game): Game => tick(g, { dir: sub(skiTarget(g.ski!.route, g.pos), g.pos), hold: false }, DT)

const skiUntil = (g: Game, done: (g: Game) => boolean): Game => {
  let cur = g
  for (let k = 0; !done(cur); k++) {
    assert.ok(k < 30 * 600, `stuck at ${cur.pos.x.toFixed(1)},${cur.pos.z.toFixed(1)}`)
    cur = steer(cur)
  }
  return cur
}

for (const route of routes)
  for (const signal of signals)
    test(`the ${route}, signal ${signal}: he smells the fire, sees its thread, then the wreck; one note sent`, () => {
      const off = press(atSearch(signal), `note:${ROUTE_NOTES[route]}`)
      assert.equal(shows(off, 'thread'), false, 'no thread where the team split')
      assert.equal(shows(off, 'column'), signal === 'smoke', 'the column stands from the start only off her rags')

      const smelt = skiUntil(off, (g) => g.cutscene !== undefined)
      assert.ok(distance(smelt.pos, WRECK) <= SMELL && !arrived(smelt.pos))
      assert.equal(smelt.panel, undefined)
      assert.ok(smelt.cutscene!.id.startsWith('a3_ski_'), 'staged smoke-smell cutscene')
      assert.equal(smelt.story, off.story, 'the smell sends nothing')
      assert.deepEqual(tick(smelt, still, DT).pos, smelt.pos, 'he stands while the beat plays')
      assert.equal(shows(smelt, 'thread'), true)

      const on = skipActiveCutscene(smelt)
      assert.ok(on.ski)
      assert.deepEqual(on.pos, smelt.pos, 'handoff preserves live ski position')
      const there = skiUntil(on, (g) => !g.ski || g.cutscene !== undefined)
      assert.equal(there.story.scene, 'a3_arm', 'the smell stops him once')
      assert.equal(there.path.length, off.path.length + 1)
      assert.deepEqual(there.story, replay(there.path).at(-1), 'node src/cli.ts --choices <path> reaches the same state')
    })

test('frozen back to where the team split, he smells the fire afresh', () => {
  const smelt = skipActiveCutscene(skiUntil(press(atSearch('saveFire'), 'note:downhill'), (g) => g.cutscene !== undefined))
  const back = tick({ ...smelt, ski: { ...smelt.ski!, body: { ...smelt.ski!.body, warmth: 0.5, freezing: 59.99 } } }, still, DT)
  assert.deepEqual(back.pos, startOf('ridge').at)
  assert.equal(back.ski!.smelled, false)
  assert.equal(shows(back, 'thread'), false)
})

// --- The smoke frames ------------------------------------------------------------------------------------------------

// Whether something stands between the eye and a point: the space's drawn props, or the slope's own ground.
const hidden = (eye: V3, to: V3): boolean =>
  spaces.search.props.filter((p) => p.h > 0.05).some((p) => entry(eye, to, { box: p.box, y0: p.y ?? 0, y1: (p.y ?? 0) + p.h }, 0) < 1) ||
  Array.from({ length: 100 }, (_, i) => (i + 1) / 101).some((k) => heightAt(vec(eye[0] + (to[0] - eye[0]) * k, eye[2] + (to[2] - eye[2]) * k)) > eye[1] + (to[1] - eye[1]) * k)

// The least of the plume the haze may leave through: a third of its own color against the fog's.
const THROUGH = 1 / 3

for (const route of routes)
  for (const b of bands)
    test(`the thread is in sight from the ${route} frame, unblocked and through the haze${b.suffix}`, () => {
      const pose = poses[`search_smoke_${route}`]!
      const g = posed({ ...atSearch('saveFire'), ski: undefined }, { ...pose, heat: b.heat })
      assert.equal(shows(g, 'thread'), true)
      assert.equal(shows(g, 'column'), false)
      const l = lighting('search', 'winter', weather(g.story))
      const { eye } = pose.shot
      const seen = Array.from({ length: 21 }, (_, i) => ringAt(THREAD, i / 20)).filter((r) => {
        const d = Math.hypot(r.x - eye[0], r.y - eye[1], r.z - eye[2])
        return (l.fogEnd - d) / (l.fogEnd - l.fogStart) >= THROUGH && r.opacity > 0.3 && !hidden(eye, [r.x, r.y, r.z])
      })
      assert.ok(seen.length >= 5, `${seen.length} of 21 rings in sight`)
    })

test('the column is seen over the haze and inside the far clip from where the team split, on either route', () => {
  assert.equal(COLUMN.over, true)
  assert.equal(THREAD.over, false, 'the thread is found close, through the haze')
  routes.forEach((r) => {
    const { at } = startOf(r)
    const eye: V3 = [at.x, heightAt(at) + EYE, at.z]
    const seen = Array.from({ length: 21 }, (_, i) => ringAt(COLUMN, i / 20)).filter((k) => k.opacity > 0.3 && !hidden(eye, [k.x, k.y, k.z]))
    // Up the creek the climb hides its foot; a third of it is 25 m of smoke over the trees.
    assert.ok(seen.length >= 7, `${r}: ${seen.length} of 21 rings in sight`)
    assert.ok(seen.every((k) => Math.hypot(k.x - eye[0], k.y - eye[1], k.z - eye[2]) + k.r + ARM.exterior < SIGHT), r)
  })
})

test('the smoke frames are in the smoke run, one per route', () => {
  assert.deepEqual(alsoFor.search, routes.map((r) => `search_smoke_${r}`))
})

test('both plumes stand on the ground at the wreck, clear of the treetops, and thin away to nothing', () => {
  assert.equal(smells(SLOPE_TOP), true, 'the top of the slope is well inside the smell')
  const trees = Math.max(...spaces.search.props.filter((p) => p.shape === 'cone' && distance(vec(p.box.x, p.box.z), WRECK) < 20).map((p) => (p.y ?? 0) + p.h))
  plumes.forEach((p) => {
    assert.ok(distance(p.at, WRECK) < 10, p.mark)
    assert.equal(ringAt(p, 0).y, heightAt(p.at))
    assert.ok(ringAt(p, 0.5).y > trees, `${p.mark} is over the spruce`)
    assert.equal(ringAt(p, 1).opacity, 0)
  })
  assert.ok(COLUMN.tall > THREAD.tall * 2)
})
