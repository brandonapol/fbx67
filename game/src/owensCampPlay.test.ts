import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, sendMission } from '../../text-game/src/story.ts'
import type { CacheSpot, State } from '../../text-game/src/types.ts'
import { route } from './router.ts'
import type { Game } from './prologue.ts'
import { READ_LETTER, available, canRead, canWarmHands, inWorld, interact, press, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { starts } from '../smoke/starts.ts'
import { DIG_HOLD, DIG_SPOTS, DIG_TIME, DRIFTS, JAKE_SPOT, LETTER_TITLE, READ_HOLD, READ_TIME, SPAWN, WARM_HANDS, WARM_HOLD, WARM_PROMPT, WAYS, campFooting, groundAt, letterLine, spotProgress } from './owensCamp.ts'
import type { Ground } from './lucyFooting.ts'
import { footing } from './lucyFooting.ts'
import { JOG, WALK } from './prologue.ts'
import type { Vec } from './world.ts'
import { length, vec } from './world.ts'
import { HANDS_IN_PARKA } from './lucyAid.ts'
import { backToJake, digOut, goDig, walkTo } from './digBot.ts'
import { engineSenders, walk } from './notesRatchet.ts'

// Lucy's dig played in the engine (owensCamp.ts, #139), headless, against the text build's `--choices` paths: for each
// place Owen hid his notes in the prologue, each place Lucy digs first. The game sends the story's notes and reads its
// state; the right spot is owenCache's, never the game's own memory.

const SPOTS: readonly CacheSpot[] = ['stove', 'cache', 'marker']

// The a3_camp start's path, with the prologue's hiding choice changed to `hid`.
const base = starts.find((s) => s.scene === 'a3_camp')!.path.split(',').map(Number)
const states = replay(base)
const hideAt = states.findIndex((s) => menu(s).options.map((o) => o.note).join() === SPOTS.join())
const pathFor = (hid: CacheSpot): readonly number[] => base.map((n, i) => (i === hideAt ? SPOTS.indexOf(hid) + 1 : n))
const choice = (s: State, note: string): number => menu(s).options.find((o) => o.note === note)!.n

const DT = 1 / 30

test('the dig plays where the story puts it: Act 3 at the survey camp, in the winter camp', () => {
  assert.ok(hideAt >= 0, 'the prologue hides the notes on the a3_camp start')
  const s = states.at(-1)!
  assert.equal(s.scene, 'a3_camp')
  assert.deepEqual(route(s, 'story'), { to: 'space', space: 'owensCamp' })
  for (const n of [choice(s, 'stove'), choice(s, 'cache'), choice(s, 'marker')]) {
    const next = replay([...base, n]).at(-1)!
    assert.deepEqual(route(next, 'owensCamp'), { to: 'space', space: 'owensCamp' }, next.scene)
  }
})

SPOTS.forEach((hid) =>
  SPOTS.forEach((first) => {
    test(`hidden at the ${hid}, dug first at the ${first}: the same notes and state as the text build`, () => {
      const path = pathFor(hid)
      const text = replay(path).at(-1)!
      assert.equal(text.scene, 'a3_camp')
      assert.equal(text.owenCache, hid)

      const g = startFrom(`#path=${path.join(',')}`, '')
      assert.equal(g.space, 'owensCamp')
      assert.deepEqual(g.pos, SPAWN)
      assert.equal(g.panel, undefined, 'nothing comes up: she steps off the plane')
      assert.equal(inWorld(g), true)
      assert.deepEqual(available(g).map((i) => i.id), SPOTS)

      const wrong = first !== hid
      const dug = goDig(g, first)
      const afterFirst = [...path, choice(text, first)]
      assert.deepEqual(dug.story, replay(afterFirst).at(-1), 'the first dig is a3_camp’s note')
      assert.deepEqual(dug.path, afterFirst)
      assert.equal(dug.story.scene, wrong ? 'a3_wrong_spot' : 'a3_found')
      if (wrong) {
        // The wrong spot's beat: the scene's own text and the line from the letter, twenty minutes and her fingers.
        assert.equal(dug.panel?.title, menu(dug.story).title)
        assert.ok(dug.panel?.text.startsWith(menu(dug.story).text), 'the scene’s own text')
        assert.ok(dug.panel?.text.endsWith(letterLine(dug.story)), 'and the line from the letter')
        assert.equal(dug.dig?.body.hands, 'white')
        assert.deepEqual(available(press(dug, 'close')).map((i) => i.id), SPOTS.filter((s) => s !== first))
      } else {
        assert.equal(dug.panel, undefined, 'the bundle is in her parka; she walks back to Jake')
        assert.deepEqual(available(dug).map((i) => i.id), [JAKE_SPOT.id])
      }

      const home = digOut(g, first)
      const full = wrong ? [...afterFirst, 1, 1] : [...afterFirst, 1]
      assert.deepEqual(home.path, full, 'the same notes as the text build’s path')
      assert.deepEqual(home.story, replay(full).at(-1), 'the same state as the text build')
      assert.deepEqual(home.story, sendMission(text, first), 'and as the mission’s note')
      assert.equal(home.story.scene, 'a3_crash')
      assert.equal(home.story.owenCache, undefined)
      assert.notEqual(home.space, 'owensCamp')
    })
  }),
)

test('a second wrong dig costs light and fingers, never story', () => {
  const [hid, first, second] = ['stove', 'cache', 'marker'] as const
  const g = press(goDig(startFrom(`#path=${pathFor(hid).join(',')}`, ''), first), 'close')
  const again = goDig(g, second, first)
  assert.deepEqual(again.story, g.story)
  assert.deepEqual(again.path, g.path)
  assert.ok(again.dig!.played >= g.dig!.played + 2 * DIG_TIME, 'white hands dig at half speed')
  assert.deepEqual(available(again).map((i) => i.id), [hid])
})

test('her white fingers warmed inside her parka: a minute of light, mitts on, and the next dig at full speed; no story', () => {
  const [hid, first, second] = ['stove', 'cache', 'marker'] as const
  const dug = press(goDig(startFrom(`#path=${pathFor(hid).join(',')}`, ''), first), 'close')
  assert.equal(dug.dig?.body.hands, 'white')
  const g = { ...dug, pos: SPAWN }
  assert.equal(canWarmHands(g), true)
  let cur = interact(g)
  assert.equal(cur.holding?.id, WARM_HANDS, 'the held interact warms her hands before it reads the letter')
  assert.equal(cur.holding?.time, WARM_HOLD)
  for (let t = 0; t < WARM_HOLD + 0.1; t += DT) cur = tick(cur, { ...still, hold: true }, DT)
  assert.equal(cur.holding, undefined)
  assert.equal(cur.dig?.body.hands, 'fine')
  assert.equal(cur.dig?.body.bare, 0, 'mitts on: her hands inside her parka')
  assert.ok(cur.dig!.played >= g.dig!.played + HANDS_IN_PARKA - 2 * DT, 'it costs the light')
  assert.deepEqual(cur.story, g.story)
  assert.deepEqual(cur.path, g.path)
  assert.equal(canWarmHands(cur), false)
  assert.equal(canRead(cur), true, 'with her fingers back, the hold reads the letter again')
  const next = goDig(cur, second, first)
  assert.ok(next.dig!.played < cur.dig!.played + 2 * DIG_TIME, 'warm hands dig at full speed')
  assert.doesNotMatch(WARM_PROMPT, /Wade/)
})

// Lucy set down at `at` facing `facing`, running that way for `seconds`: the grounds she crossed and her speeds.
const run = (at: Vec, facing: number, seconds: number): Readonly<{ grounds: ReadonlySet<Ground>; top: number; last: number }> => {
  let g: Game = { ...startFrom(`#path=${base.join(',')}`, ''), pos: at, facing }
  const dir = vec(Math.sin(facing), Math.cos(facing))
  const grounds = new Set<Ground>()
  let top = 0
  for (let t = 0; t < seconds; t += DT) {
    g = tick(g, { dir, hold: false, run: true }, DT)
    grounds.add(groundAt(g.pos))
    top = Math.max(top, length(g.vel))
  }
  return { grounds, top, last: length(g.vel) }
}

test('sure-footed: she runs up the marker\'s rise through the snowed-over tussocks at her full run, as on the bar', () => {
  const r = run(vec(1.0, -4.2), Math.PI, 1.2)
  assert.ok(r.grounds.has('slope'), [...r.grounds].join() + ' top ' + r.top)
  assert.ok(r.grounds.has('rough'), [...r.grounds].join() + ' top ' + r.top)
  assert.ok(Math.abs(r.top - JOG) < 0.05, `top ${r.top}`)
  const flat = run(vec(-4, 5.4), Math.PI / 2, 1.2)
  assert.deepEqual([...flat.grounds], ['crust'])
  assert.ok(Math.abs(flat.top - r.top) < 0.05, 'the rise costs her nothing')
})

test('a drift in the lee of the tent takes her down to a wade, but a lighter one than his', () => {
  const d = DRIFTS[0]!
  const r = run(vec(d.x, d.z + d.d / 2 - 0.2), Math.PI, 1.5)
  assert.deepEqual([...r.grounds], ['drift'])
  assert.ok(Math.abs(r.last - WALK * footing(true, 'drift').pace) < 0.05, `last ${r.last}`)
  assert.ok(footing(false, 'drift').pace < footing(true, 'drift').pace)
})

test('on the same ground a stranger to snow would be slowed and kept from running where she is not', () => {
  const rise = vec(1.8, -6.6)
  assert.equal(groundAt(rise), 'slope')
  assert.deepEqual(campFooting('lucy', rise), { pace: 1, run: true })
  assert.equal(campFooting('wade', rise).run, false)
  assert.ok(campFooting('wade', rise).pace < 1)
  assert.equal(groundAt(vec(-4, 5.4)), 'crust')
  assert.equal(groundAt(vec(-8.6, 10.4)), 'ice')
})

test('reading the letter mitts off, before any dig, shows the line for the spot Owen chose and sends nothing', () => {
  SPOTS.forEach((hid) => {
    const g = startFrom(`#path=${pathFor(hid).join(',')}`, '')
    assert.equal(canRead(g), true)
    let cur = interact(g)
    assert.equal(cur.holding?.id, READ_LETTER)
    for (let t = 0; t < READ_TIME + 0.1; t += DT) cur = tick(cur, { ...still, hold: true }, DT)
    assert.equal(cur.panel?.title, LETTER_TITLE)
    assert.equal(cur.panel?.text, letterLine(cur.story))
    assert.deepEqual(cur.story, g.story)
    assert.ok(cur.dig!.body.bare > 0, 'mitts off')
  })
})

test('Jake has the engine warm only once the bundle is found, and his panel is the scene’s own', () => {
  const g = startFrom(`#path=${pathFor('marker').join(',')}`, '')
  const found = goDig(g, 'marker')
  const asked = interact(backToJake(found, 'marker'))
  assert.equal(asked.panel?.title, menu(found.story).title)
  assert.equal(asked.panel?.text, menu(found.story).text)
  assert.ok(asked.panel?.buttons.some((b) => b.id === 'note:home'))
})

test('standing about too long whites out and fades back to stepping off the plane, with the story untouched', () => {
  const g = startFrom(`#path=${pathFor('stove').join(',')}`, '')
  let cur: Game = g
  for (let n = 0; n < 30 * 60 * 15 && !cur.panel; n++) cur = tick(cur, still, DT)
  assert.equal(cur.panel?.kind, 'busted')
  assert.deepEqual(cur.pos, SPAWN)
  assert.deepEqual(cur.story, g.story)
  assert.equal(cur.dig?.played, 0)
  assert.equal(press(cur, 'close').panel, undefined)
})

test("the ratchet counts the camp's dig as the sender of all three lucysDig notes", () => {
  const senders = engineSenders(walk()).filter((s) => s.key.startsWith('lucysDig:'))
  assert.deepEqual([...new Set(senders.map((s) => s.key))].sort(), ['lucysDig:cache', 'lucysDig:marker', 'lucysDig:stove'])
  senders.forEach((s) => assert.equal(s.space, 'owensCamp'))
  assert.ok(DIG_SPOTS.length === 3)
})

test('winter camp holds are trimmed in wall-clock time while preserving full survival cost and partial dig progress across releases', () => {
  const g = startFrom(`#path=${pathFor('stove').join(',')}`, '')
  // Walk to the stove spot.
  const atStove = [vec(0.5, 4.0), ...WAYS.stove].reduce((cur, p) => walkTo(cur, p), g)
  const facing = tick(atStove, { ...still, view: Math.atan2(DIG_SPOTS[0]!.x - atStove.pos.x, DIG_SPOTS[0]!.z - atStove.pos.z) }, DT)
  const started = interact(facing)
  assert.equal(started.holding?.id, 'stove')
  assert.equal(started.holding?.time, DIG_HOLD, 'wall-clock hold is trimmed from 30 s to DIG_HOLD')
  // Hold for half of DIG_HOLD, then release E.
  let mid = started
  for (let t = 0; t < DIG_HOLD / 2; t += DT) mid = tick(mid, { ...still, hold: true }, DT)
  const released = tick(mid, still, DT)
  assert.equal(released.holding, undefined)
  assert.ok(spotProgress(released.dig!, 'stove') > 0.45 && spotProgress(released.dig!, 'stove') < 0.6, 'partial dig progress saved on release')
  // Resume digging: starts from saved progress and finishes in roughly the remaining half of DIG_HOLD.
  let resumed = interact(released)
  assert.ok(resumed.holding!.progress > DIG_HOLD * 0.45, 'resumes from saved progress')
  let ticks = 0
  while (resumed.holding && ticks < 200) {
    resumed = tick(resumed, { ...still, hold: true }, DT)
    ticks++
  }
  assert.equal(resumed.story.scene, 'a3_found')
  assert.ok(ticks * DT < DIG_HOLD * 0.65, `finished in ${(ticks * DT).toFixed(2)} s remaining`)
  assert.ok(resumed.dig!.played - facing.dig!.played >= DIG_TIME - 1, 'in-world survival clock still advances full DIG_TIME')
  // Reading the letter also uses trimmed READ_HOLD while advancing READ_TIME on the survival clock.
  const readStart = interact(g)
  assert.equal(readStart.holding?.time, READ_HOLD)
  let readCur = readStart
  for (let t = 0; t < READ_HOLD + 0.1; t += DT) readCur = tick(readCur, { ...still, hold: true }, DT)
  assert.equal(readCur.panel?.title, LETTER_TITLE)
  assert.ok(readCur.dig!.played >= READ_TIME - 1)
})
