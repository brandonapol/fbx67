import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place, pov, send } from '../../text-game/src/story.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, inWorld, playerBody, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { route } from './router.ts'
import type { SpaceId } from './levels.ts'
import { present, solids, spaces } from './levels.ts'
import { bodies } from './cast.ts'
import { sendersAt, walk } from './notesRatchet.ts'
import { blocked, distance, sub, vec } from './world.ts'
import { nextStep } from '../smoke/act1Plan.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { starts } from '../smoke/starts.ts'

// The six beats between Act 2 and Act 3's missions (actTransitions.ts, eielson.ts, kitchen.ts): at each the player walks
// to one spot, the story's own menu comes up there, and its one note goes. Played headless and checked against the text
// build on each `--choices` path.

const DT = 1 / 30

type Beat = Readonly<{ scene: SceneId; note: string; space: SpaceId; spot: string; next: SceneId; path: readonly number[] }>

const pathOf = (text: string): readonly number[] => text.split(',').map(Number)

// Every choice the first from the Act 2 start on to the scene asked for.
const firsts = (scene: SceneId): readonly number[] => {
  const go = (path: readonly number[]): readonly number[] => {
    if (path.length > 80) throw new Error(`no first-choice path to ${scene}`)
    return replay(path).at(-1)!.scene === scene ? path : go([...path, 1])
  }
  return go(pathOf(ACT2_PATH))
}

const startOf = (scene: SceneId): readonly number[] => pathOf(starts.find((s) => s.scene === scene)!.path)

const beats: readonly Beat[] = [
  { scene: 'a2_major', note: 'yesSir', space: 'eielson', spot: 'major', next: 'a2_photos', path: firsts('a2_major') },
  { scene: 'a2_minto', note: 'leave', space: 'kitchen', spot: 'table', next: 'a2_records', path: firsts('a2_minto') },
  { scene: 'a2_let_go', note: 'carryHome', space: 'letGo', spot: 'herDesk', next: 'a2_jake', path: startOf('a2_let_go') },
  { scene: 'a2_flight', note: 'writeMama', space: 'kitchen', spot: 'table', next: 'a2_letter_work', path: firsts('a2_flight') },
  // Walking out on Lucy is the choice before turning on her, at the same menu.
  { scene: 'a3_walk', note: 'continue', space: 'barracks', spot: 'bunk', next: 'a3_joan', path: [...startOf('a3_turn').slice(0, -1), 2] },
  { scene: 'a3_turn', note: 'continue', space: 'post', spot: 'barnette', next: 'a3_joan', path: startOf('a3_turn') },
]

const from = (path: readonly number[]): Game => startFrom(`#path=${path.join(',')}`, '')

// Walks straight at the beat's spot as the smoke planner does, colliding on the way, and turns to it.
const walkUp = (g: Game): Game => {
  const s = nextStep(g)
  if (s.kind !== 'walk') throw new Error(`${g.story.scene}: ${s.kind}, not a walk`)
  const there = s.points.reduce((start, [x, z]) => {
    const to = vec(x, z)
    const go = (cur: Game, n: number): Game => {
      if (distance(cur.pos, to) < 0.15) return cur
      if (n > 30 * 30) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)} in ${cur.space}`)
      return go(tick(cur, { dir: sub(to, cur.pos), hold: false, limit: distance(to, cur.pos) }, DT), n + 1)
    }
    return go(start, 0)
  }, g)
  return tick(there, { ...still, view: s.yaw }, DT)
}

beats.forEach((b) => {
  test(`${b.scene} plays in ${b.space}: the player comes in on foot with one spot to walk to, and no menu yet`, () => {
    const g = from(b.path)
    assert.equal(g.story.scene, b.scene)
    assert.deepEqual(route(g.story, 'story'), { to: 'space', space: b.space })
    assert.equal(g.space, b.space)
    assert.equal(g.panel, undefined)
    assert.ok(inWorld(g))
    assert.equal(playerBody(g), bodies[pov(g.story)])
    assert.deepEqual(available(g).map((i) => i.id), [b.spot])
    assert.notEqual(focus(g)?.id, b.spot, 'there is a walk to it')
    assert.ok(!blocked(g.pos, solids(spaces[g.space], g.story, g.path)), 'clear of the furniture')
  })

  test(`${b.scene}: ${b.spot} plays the beat and ${b.note} lands where the text build does`, () => {
    const g = walkUp(from(b.path))
    assert.equal(focus(g)?.id, b.spot)
    const asked = interact(g)
    const m = menu(g.story)
    let on: Game
    if (b.scene.startsWith('a2_')) {
      assert.equal(asked.panel, undefined)
      assert.ok(asked.cutscene, `${b.scene} starts a cutscene`)
      assert.equal(asked.story, g.story, 'starting the cutscene sends nothing yet')
      on = skipActiveCutscene(asked)
    } else {
      assert.equal(asked.panel?.title, m.title)
      assert.equal(asked.panel?.text, m.text)
      assert.deepEqual(asked.panel?.buttons.map((x) => x.id), [`note:${b.note}`, 'close'])
      assert.equal(asked.panel?.buttons[0]?.label, m.options[0]?.label)
      assert.equal(asked.story, g.story, 'opening it sends nothing')
      assert.equal(press(asked, 'close').story, g.story, 'nor does stepping back')
      on = press(asked, `note:${b.note}`)
    }
    assert.deepEqual(on.path, [...b.path, 1])
    assert.deepEqual(on.story, replay(on.path).at(-1), 'parity with --choices')
    assert.deepEqual(on.story, send(g.story, b.note))
    assert.equal(on.story.scene, b.next)
    assert.equal(on.handoff, undefined, 'the engine plays on')
    const r = route(on.story, 'story')
    if (r.to === 'menu') assert.equal(on.space, 'story')
  })
})

// Regression: the Major's morning plays on the base, and going on from it to the photo lab skipped Lucy's ask.
test("from the Major's desk the photo lab is still Lucy's to ask for, in her kitchen", () => {
  const g = skipActiveCutscene(interact(walkUp(from(firsts('a2_major')))))
  assert.equal(place(g.story), 'photoLab')
  assert.equal(g.space, 'kitchen')
  assert.equal(g.panel, undefined)
})

test('every state the story reaches a beat in sends its note, from its own space and spot', () => {
  const stops = walk()
  beats.forEach((b) => {
    const at = stops.filter((s) => s.state.scene === b.scene)
    assert.ok(at.length > 0, b.scene)
    at.forEach((s) => {
      const senders = sendersAt(s)
      assert.ok(senders.length > 0, `${b.scene} sends nothing`)
      senders.forEach((x) => assert.deepEqual(x, { key: `${b.scene}:${b.note}`, space: b.space, spot: b.spot }))
    })
  })
})

test('the Major is at his desk in September and gone the night Wade is at his cabinet', () => {
  const major = spaces.eielson.figures.find((f) => f.id === 'major')!
  assert.ok(present(major, from(firsts('a2_major')).story))
  const heist = from(firsts('a2_co_heist'))
  assert.equal(place(heist.story), 'majorsOffice')
  assert.ok(!present(major, heist.story))
  assert.ok(heist.cabinet, 'the cabinet run still starts in the hall')
})

test("Eli is at Lucy's table back from Minto, and not at her other scenes there", () => {
  const eli = spaces.kitchen.figures.find((f) => f.id === 'eli')!
  const kitchens: readonly SceneId[] = ['a2_photos', 'a2_hotel', 'a2_co_ask', 'a2_minto', 'a2_flight']
  assert.deepEqual(kitchens.filter((s) => present(eli, from(firsts(s)).story)), ['a2_minto'])
})

test('the land office has dried out by November: nothing floats and no river stands in it', () => {
  const water = (id: 'office' | 'letGo') => spaces[id].props.filter((p) => p.color === '#4f5446')
  assert.equal(water('office').length, 1)
  assert.equal(water('letGo').length, 0)
})

test("Act 1's land office and the base's own places still route as they did", () => {
  assert.equal(from(pathOf(starts.find((s) => s.scene === 'a1_lucy')!.path)).space, 'office')
  const refused = from([...firsts('a2_co_ask'), 2])
  assert.equal(refused.story.scene, 'a2_co_lucy')
  assert.equal(refused.space, 'story', 'the barracks in Act 2 have no beat to walk to')
})
