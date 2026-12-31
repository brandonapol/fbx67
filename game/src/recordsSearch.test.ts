import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place, pov } from '../../text-game/src/story.ts'
import { N } from '../../text-game/src/names.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, label, playerBody, press, shows, still, tick } from './prologue.ts'
import { route, sceneSpace } from './router.ts'
import { startFrom } from './start.ts'
import { act } from './photoLabBot.ts'
import { stealthOf } from './stealthView.ts'
import { spaces, solids } from './levels.ts'
import { engineSenders, walk as storyWalk } from './notesRatchet.ts'
import { lucy } from './lucy.ts'
import { angleTo, blocked, distance, sub, vec } from './world.ts'
import type { Vec } from './world.ts'
import {
  COUNTER_SHOT,
  COUNTER_SPOT,
  CUSTODIAN,
  DESK_AT,
  DRAWER_LOOK,
  LOCK_SPOT,
  MAP_SHOT,
  MAP_SPOT,
  PATROL,
  PULL_SPOT,
  PUSH_SPOT,
  RETURN_SPOT,
  ROUND_TIME,
  TAKE_SPOT,
  UPSTAIRS_TIME,
  custodianAt,
  inMapRoom,
  pageShot,
  spotlightAt,
  spotter,
} from './recordsSearch.ts'
import type { Way } from './recordsSearch.ts'
import { pathTo, playRecords, recordsNext } from './recordsBot.ts'

// Lucy's after-hours search of the land office (docs/acts/act2-missions.md, section 4; #228), played headless from her
// desk to the back door. Each way through is checked against the text build on the same `--choices` path; busted retries
// never reach the story.

const DT = 1 / 30
const WAYS: readonly Way[] = ['streetlight', 'mapRoom']

const pathToScene = (scene: SceneId, prefix: readonly number[] = []): readonly number[] => {
  const path = [...prefix]
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no first-choice path to ${scene}`)
    path.push(1)
  }
  return path
}

const PATH = pathToScene('a2_records')
const link = (path: readonly number[]): Game => startFrom(`#path=${path.join(',')}`, '')
const arrived = link(PATH)
const atDesk = press(arrived, 'close')
const choiceOf = (way: Way): number => menu(arrived.story).options.find((o) => o.note === way)!.n

// Plays on with the scripted player until `done`.
const until = (g: Game, way: Way, done: (g: Game) => boolean): Game => {
  let cur = g
  for (let n = 0; !done(cur); n++) {
    if (n > 1000 || !cur.records) throw new Error('never got there')
    cur = act(cur, recordsNext(cur, way))
  }
  return cur
}

const walkTo = (g: Game, to: Vec): Game => {
  let cur = g
  for (let n = 0; distance(cur.pos, to) >= 0.15 && !cur.panel && !cur.records?.caught; n++) {
    if (n > 30 * 60) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)}`)
    cur = tick(cur, { dir: sub(to, cur.pos), hold: false, limit: distance(to, cur.pos) }, DT)
  }
  return cur
}

// Stands still until the retry comes up.
const waitBusted = (g: Game): Game => {
  let cur = g
  for (let n = 0; !cur.panel; n++) {
    if (n > 30 * 200) throw new Error('nobody came')
    cur = tick(cur, still, DT)
  }
  return cur
}

test('the search plays where the story puts it: Lucy at her desk in the dark land office, the scene read first', () => {
  assert.equal(place(arrived.story), 'landOffice')
  assert.equal(pov(arrived.story), 'lucy')
  assert.equal(playerBody(arrived), lucy)
  assert.equal(arrived.space, 'records')
  assert.deepEqual(arrived.pos, DESK_AT)
  assert.equal(arrived.panel?.text, menu(arrived.story).text)
  assert.deepEqual(arrived.panel?.buttons.map((b) => b.id), ['close'], 'where she reads is played, not picked')
  assert.deepEqual(available(atDesk).map((i) => i.id), [PULL_SPOT.id])
  assert.deepEqual(atDesk.story, arrived.story)
})

test('the search runs only while she has the job: let go, there is no search and no space for one', () => {
  // The Major's cabinet refused, Lucy goes in herself and is seen (#211).
  const ask = pathToScene('a2_co_ask')
  const refuse = menu(replay(ask).at(-1)!).options.find((o) => o.note === 'refuse')!.n
  const path = pathToScene('a2_let_go', [...ask, refuse])
  const states = replay(path)
  assert.ok(states.at(-1)!.lucyHeat >= 2)
  assert.ok(states.every((s) => !s.scene.startsWith('a2_records')))
  const g = link(path)
  assert.equal(g.records, undefined)
  assert.notEqual(g.space, 'records')
  assert.equal(sceneSpace(g.story), undefined)
  assert.ok(arrived.story.lucyHeat < 2)
})

WAYS.forEach((way) => {
  test(`${way}: played from her desk to the back door, it lands on the text build's state for the same choices`, () => {
    const g = playRecords(arrived, way)
    const path = [...PATH, choiceOf(way), 1]
    assert.deepEqual(g.path, path)
    assert.deepEqual(g.story, replay(path).at(-1), 'parity with --choices')
    assert.equal(g.story.recordsLog, 1)
    assert.equal(g.story.scene, 'a2_jake')
    assert.equal(g.busts, 0)
    assert.equal(g.records, undefined, 'the search is over')
    const r = route(g.story, 'story')
    assert.equal(g.space, r.to === 'space' ? r.space : 'story')
  })

  test(`${way}: the spot to read at carries the story's own label, and nothing is sent until she locks up`, () => {
    const spot = way === 'mapRoom' ? MAP_SPOT : COUNTER_SPOT
    assert.equal(label(atDesk, spot), menu(arrived.story).options.find((o) => o.note === way)!.label)
    const locking = until(arrived, way, (g) => g.records?.phase === 'back')
    assert.deepEqual(locking.story, arrived.story)
    assert.deepEqual(locking.path, PATH)
    assert.deepEqual(available(locking).map((i) => i.id), [LOCK_SPOT.id])
  })

  test(`${way}: the page reads in a close-up, in the story's own words, a line at a time to its end`, () => {
    const page = until(arrived, way, (g) => g.records?.page !== undefined)
    const text = menu(replay([...PATH, choiceOf(way)]).at(-1)!).text
    assert.deepEqual(pageShot(page.records, page.pos), way === 'mapRoom' ? MAP_SHOT : COUNTER_SHOT)
    assert.equal(shows(page, way === 'mapRoom' ? 'bookMap' : 'bookCounter'), true)
    assert.equal(shows(page, 'bookHome'), false, 'the book is off its shelf')
    assert.ok(text.trim().startsWith(page.panel!.text) && page.panel!.text.length < text.trim().length)
    let g = page
    for (let n = 0; g.panel!.buttons[0]!.id === 'page:on'; n++) {
      assert.ok(n < 20)
      g = press(g, 'page:on')
    }
    assert.equal(g.panel?.text, text.trim())
    assert.doesNotMatch(g.panel!.text, new RegExp(N.ashby.split(' ').join('|')), 'the signature is a dead end')
    const closed = press(g, 'page:close')
    assert.equal(closed.panel, undefined)
    assert.equal(pageShot(closed.records, closed.pos), undefined)
    assert.deepEqual(available(closed).map((i) => i.id), [RETURN_SPOT.id], 'the book goes back before the door')
    assert.deepEqual(closed.story, arrived.story)
  })
})

test('the drawer comes first: the folder is empty, and it goes back before the book comes off the shelf', () => {
  const pulled = until(arrived, 'streetlight', (g) => g.records?.drawerOut === true)
  assert.equal(pulled.panel?.text, DRAWER_LOOK.text)
  assert.equal(shows(pulled, 'drawerOut'), true)
  assert.deepEqual(available(press(pulled, 'close')).map((i) => i.id), [PUSH_SPOT.id])
  const shut = until(pulled, 'streetlight', (g) => g.records?.drawerOut === false)
  assert.equal(shows(shut, 'drawerOut'), false)
  assert.deepEqual(available(shut).map((i) => i.id), [TAKE_SPOT.id])
})

test('letting go of a spot loses only that hold', () => {
  const ready = until(arrived, 'streetlight', (g) => focus(g)?.id === PULL_SPOT.id && !g.holding)
  const held = tick(interact(ready), { ...still, hold: true }, DT)
  assert.equal(held.holding?.id, PULL_SPOT.id)
  const off = tick(held, still, DT)
  assert.equal(off.holding, undefined)
  assert.equal(off.records?.looked, false)
})

test('busted by the custodian: the retry starts the search over from her desk, and the story never hears of it', () => {
  // In the open by the drawers with the book in her hands, as he comes in behind the counter.
  const book = until(arrived, 'streetlight', (g) => g.records?.phase === 'book')
  const busted = waitBusted(walkTo(book, vec(-3.4, 3.65)))
  assert.equal(busted.panel?.kind, 'busted')
  assert.equal(busted.panel?.title, CUSTODIAN.who)
  assert.equal(busted.busts, 1)
  assert.deepEqual(busted.story, arrived.story)
  assert.deepEqual(busted.path, arrived.path)
  const retried = press(busted, 'retry')
  assert.equal(retried.panel, undefined)
  assert.deepEqual(retried.pos, DESK_AT)
  assert.deepEqual(retried.records, atDesk.records, 'from the start of the search')
  assert.deepEqual(retried.story, arrived.story)

  // Busted once and then through: the same story as never busted.
  WAYS.forEach((way) => {
    const clean = playRecords(arrived, way)
    const after = playRecords(retried, way)
    assert.equal(after.busts, 1)
    assert.deepEqual(after.story, clean.story)
    assert.deepEqual(after.path, clean.path)
  })
})

test('busted after she has read the page still sends nothing: she reads it again', () => {
  const read = until(arrived, 'streetlight', (g) => g.records?.phase === 'read' && !g.panel)
  const busted = waitBusted(read)
  assert.equal(busted.panel?.kind, 'busted')
  assert.deepEqual(busted.story, arrived.story)
  assert.deepEqual(busted.path, PATH)
  const retried = press(busted, 'retry')
  assert.equal(retried.records?.phase, 'files')
  assert.equal(retried.records?.way, undefined)
})

test('linked straight to the page, she has it open at the counter; putting it back is all there is to send', () => {
  WAYS.forEach((way) => {
    const path = [...PATH, choiceOf(way)]
    const g = link(path)
    assert.equal(g.story.scene, 'a2_records_log')
    assert.equal(g.space, 'records')
    assert.equal(g.records?.page, 0)
    assert.equal(blocked(g.pos, solids(spaces.records)), false)
    const done = playRecords(g, way)
    assert.deepEqual(done.path, [...path, 1])
    assert.deepEqual(done.story, replay([...path, 1]).at(-1))
    const retried = press(waitBusted(until(g, way, (x) => !x.panel)), 'retry')
    assert.deepEqual(retried.story, g.story)
    assert.equal(retried.records?.phase, 'read')
    assert.equal(retried.panel, undefined)
  })
})

const seconds = (to: number): readonly number[] => Array.from({ length: Math.floor(to * 4) }, (_, i) => i / 4)

test('the custodian comes down the stair on his round, and goes back up', () => {
  assert.equal(custodianAt(0), undefined)
  assert.equal(custodianAt(UPSTAIRS_TIME - 0.1), undefined)
  assert.ok(custodianAt(UPSTAIRS_TIME + 0.1)!.y > 2, 'from the floor above')
  assert.ok(seconds(ROUND_TIME).some((t) => custodianAt(t)?.y === 0 && custodianAt(t)!.at.z > 2.9), 'in among the drawers')
  assert.ok(custodianAt(ROUND_TIME - 0.1)!.y > 2)
  assert.equal(custodianAt(ROUND_TIME + 1), undefined)
})

test("the map room hides her from both, except for her flashlight under its door", () => {
  const at = vec(MAP_SPOT.x, MAP_SPOT.z)
  assert.ok(inMapRoom(at))
  const dark = { at, flashlight: false, drawerOut: false }
  seconds(ROUND_TIME * 2).forEach((t) => assert.equal(spotter(t, dark), undefined, `${t}`))
  const by = new Set(seconds(ROUND_TIME).map((t) => spotter(t, { ...dark, flashlight: true })))
  assert.deepEqual([...by].filter(Boolean), ['custodian'])
  assert.equal(shows({ ...atDesk, pos: at }, 'mapShut'), true)
  assert.equal(shows(atDesk, 'mapShut'), false)
})

test('a drawer left out gives her away wherever she hides', () => {
  const hidden = { at: vec(MAP_SPOT.x, MAP_SPOT.z), flashlight: false, drawerOut: true }
  assert.ok(seconds(ROUND_TIME).some((t) => spotter(t, hidden) === 'custodian'))
})

test("reading at the counter is in the patrol car's light when it passes; behind the counter is not", () => {
  const passing = seconds(PATROL.first + PATROL.time).filter((t) => spotlightAt(t) !== undefined)
  assert.ok(passing.length > 0)
  const signs = { flashlight: false, drawerOut: false }
  assert.ok(passing.some((t) => spotter(t, { ...signs, at: vec(COUNTER_SPOT.x, -0.15) }) === 'patrol'))
  passing.forEach((t) => assert.equal(spotter(t, { ...signs, at: vec(-0.5, 1.35) }), undefined))
})

test('the eye names who is coming, and nothing is caught while a panel is open', () => {
  const t = seconds(60).find((x) => spotter(x, { at: vec(COUNTER_SPOT.x, -0.15), flashlight: false, drawerOut: false }) === 'patrol')!
  const seen: Game = { ...atDesk, pos: vec(COUNTER_SPOT.x, -0.15), records: { ...atDesk.records!, clock: t } }
  assert.deepEqual([stealthOf(seen).eye, stealthOf(seen).who], ['open', PATROL.who])
  assert.equal(stealthOf({ ...seen, records: { ...seen.records!, clock: t - 1 } }).eye, 'turning')
  assert.equal(stealthOf(atDesk).eye, 'shut')
  const reading = tick(arrived, still, 60)
  assert.equal(reading.records?.clock, 0)
})

test('every spot is reached on foot from her desk, in the room', () => {
  const walls = solids(spaces.records)
  assert.equal(blocked(DESK_AT, walls), false)
  spaces.records.spots.forEach((i) => {
    const near = Array.from({ length: 16 }, (_, k) => vec(i.x + Math.sin((k * Math.PI) / 8) * i.r * 0.7, i.z + Math.cos((k * Math.PI) / 8) * i.r * 0.7)).filter((p) => !blocked(p, walls))
    assert.ok(near.length > 0, i.id)
    const quiet: Game = { ...atDesk, records: { ...atDesk.records!, clock: -1000 * ROUND_TIME } }
    const stand = near.find((p) => p.z > 0.95 || i.id === COUNTER_SPOT.id)!
    const there = pathTo(quiet.pos, stand).reduce((g, [x, z]) => walkTo({ ...g, records: quiet.records }, vec(x, z)), quiet)
    assert.ok(distance(there.pos, i) <= i.r, `${i.id}: ${there.pos.x.toFixed(2)},${there.pos.z.toFixed(2)}`)
    assert.ok(Number.isFinite(angleTo(there.pos, i)))
  })
})

test('the ratchet counts the search as the sender of its three notes, and only its back door', () => {
  const at = engineSenders(storyWalk()).filter((s) => s.key.startsWith('a2_records'))
  assert.deepEqual([...new Set(at.map((s) => s.key))].sort(), ['a2_records:mapRoom', 'a2_records:streetlight', 'a2_records_log:putBack'])
  at.forEach((s) => assert.deepEqual([s.space, s.spot], ['records', LOCK_SPOT.id]))
})
