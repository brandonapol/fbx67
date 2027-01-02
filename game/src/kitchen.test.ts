import { existsSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, mission, place, sendMission } from '../../text-game/src/story.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, label, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { route } from './router.ts'
import { GO, SPAWN, TABLE_AT, TABLE_SPOT, kitchen } from './kitchen.ts'
import { winterKitchen } from './confession.ts'
import { solids } from './levels.ts'
import { DIAL_SPOT, LAB_SPOT, spawnAt } from './eielson.ts'
import type { MissionEnding } from '../../text-game/src/missions.ts'
import { SET, engineSenders, walk } from './notesRatchet.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { angleTo, blocked, distance, sub, vec } from './world.ts'

// Lucy's kitchen (kitchen.ts): the hotel bar (a2_hotel) and the Major's cabinet (a2_co_ask) start at her table.
// Wade comes in at the door, walks to the table, and the scene's own menu asks what he does; the mission plays on
// through its scenes' menus. Played headless and checked against the text build on each `--choices` path.

const DT = 1 / 30
const hash = (path: readonly number[]): string => `#path=${path.join(',')}`
const textBuild = (g: Game) => replay(g.path).at(-1)!

// The Act 2 start's path, every choice the first, on to the scene asked for.
const pathTo = (scene: SceneId): readonly number[] => {
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 40) throw new Error(`no first-choice path to ${scene}`)
    path.push(1)
  }
  return path
}

const walkTo = (g: Game, to: { x: number; z: number }): Game => {
  let cur = g
  for (let n = 0; distance(cur.pos, to) >= 0.15; n++) {
    if (n > 30 * 60) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)}`)
    cur = tick(cur, { dir: sub(vec(to.x, to.z), cur.pos), hold: false, limit: distance(to, cur.pos) }, DT)
  }
  return cur
}

// Walks from the door to within reach of Lucy's table and turns to it, as a player does.
const atTable = (arrived: Game): Game => {
  const near = walkTo(arrived, vec(-0.5, 0))
  return tick(near, { ...still, view: angleTo(near.pos, TABLE_SPOT) }, DT)
}

// Plays a mission from the table by skipping the table setup cutscene and sending the mission's notes in order.
const play = (arrived: Game, notes: readonly string[]): Game =>
  notes.reduce((g, note) => {
    const cur = g.cutscene ? skipActiveCutscene(g) : g
    assert.ok(menu(cur.story).options.some((o) => o.note === note), `${cur.story.scene} offers ${note}`)
    const next = press(cur, `note:${note}`)
    assert.deepEqual(next.story, textBuild(next), `parity with the text build at ${next.story.scene}`)
    return next
  }, interact(atTable(arrived)))

const starts = { theHotelBar: 'a2_hotel', theMajorsCabinet: 'a2_co_ask' } as const

// The endings played through menus at the table: all but the cabinet searched, which is the base's run, and the hotel
// bar heard, which is played in the bar (hotelBar.ts).
const atTheTable = (id: string) => (e: MissionEnding): boolean => e.applies[0] !== 'search' && (id !== 'theHotelBar' || e.note === 'skipped')

Object.entries(starts).forEach(([id, scene]) => {
  const arrived = startFrom(hash(pathTo(scene)), '')

  test(`${scene} routes to Lucy's kitchen: Wade comes in at the door, with her table to walk to`, () => {
    assert.equal(arrived.story.scene, scene)
    assert.equal(place(arrived.story), 'lucysKitchen')
    assert.deepEqual(route(arrived.story, 'story'), { to: 'space', space: 'kitchen' })
    assert.equal(arrived.space, 'kitchen')
    assert.deepEqual(arrived.pos, SPAWN)
    assert.equal(arrived.panel, undefined, 'no menu until he walks to the table')
    assert.deepEqual(available(arrived), [TABLE_SPOT])
    const there = atTable(arrived)
    assert.equal(focus(there)?.id, TABLE_SPOT.id)
    assert.equal(label(there, TABLE_SPOT), TABLE_SPOT.prompt)
  })

  test(`at ${scene} the table starts the setup cutscene and hands off to diegetic choices without sending anything`, () => {
    const asked = interact(atTable(arrived))
    assert.equal(asked.panel, undefined)
    assert.ok(asked.cutscene, `${scene} starts a cutscene`)
    assert.deepEqual(asked.story, arrived.story)
    const staged = skipActiveCutscene(asked)
    assert.deepEqual(staged.story, arrived.story)
    assert.deepEqual(
      available(staged).map((s) => s.note).filter(Boolean),
      menu(arrived.story).options.map((o) => o.note),
    )
  })

  // Each of the mission's notes played at the table, as the scene notes it applies, one per menu: the text build's path
  // for it. Searching the Major's cabinet tonight takes Wade to the base, where the run sends its notes
  // (majorsCabinet.test.ts), and bringing the guitar takes him to the hotel bar, where the set does (hotelBar.test.ts).
  test(`every way through ${id} from the table lands where its mission note does, on the text build's path`, () => {
    const m = mission(arrived.story)
    assert.equal(m?.id, id)
    m!.endings.filter(atTheTable(id)).forEach((e) => {
      const g = play(arrived, e.applies)
      assert.deepEqual(g.story, sendMission(arrived.story, e.note), e.note)
      const r = route(g.story, 'story')
      assert.equal(g.space, r.to === 'space' ? r.space : 'story', `out of the kitchen, ${g.story.scene} plays where it routes`)
      if (r.to !== 'space') assert.equal(g.panel?.title, menu(g.story).title)
    })
  })
})

test("Lucy's other kitchen scenes are at her table too: no cutscene until Wade walks to it", () => {
  ;(['a2_minto', 'a2_flight'] as const).forEach((scene) => {
    const g = startFrom(hash(pathTo(scene)), '')
    assert.equal(g.space, 'kitchen')
    assert.deepEqual(available(g), [TABLE_SPOT])
    assert.equal(g.panel, undefined)
    const cut = interact(atTable(g))
    assert.equal(cut.panel, undefined)
    assert.ok(cut.cutscene, `${scene} starts a cutscene`)
  })
})

test("the ratchet counts Lucy's table as the sender of the hotel bar skipped and the cabinet refused, the runs the rest", () => {
  const ids = Object.keys(starts)
  const at = engineSenders(walk()).filter((s) => ids.some((id) => s.key.startsWith(`${id}:`)))
  const all = walk().flatMap((s) => s.offers.map((o) => o.key)).filter((k) => ids.some((id) => k.startsWith(`${id}:`)))
  assert.deepEqual([...new Set(at.map((s) => s.key))].sort(), [...new Set(all)].sort())
  const searched = (key: string): boolean => key.startsWith('theMajorsCabinet:') && key !== 'theMajorsCabinet:refused'
  const heard = (key: string): boolean => key.startsWith('theHotelBar:') && key !== 'theHotelBar:skipped'
  at.forEach((s) =>
    assert.deepEqual([s.space, s.spot], searched(s.key) ? ['eielson', DIAL_SPOT.id] : heard(s.key) ? ['hotelBar', SET] : ['kitchen', TABLE_SPOT.id], s.key),
  )
})

// The photo lab (a2_photos) is Lucy's ask before it is the base's: Wade comes into her kitchen, and at her table
// refusing is a conversation with her (docs/acts/act2-missions.md: a deliberate prompt, asked before the mission
// starts). Agreeing sends nothing and takes him to the lab's front door, where the counter asks when he goes in.
test("at a2_photos Wade comes into Lucy's kitchen first, with her table to walk to", () => {
  const arrived = startFrom(hash(pathTo('a2_photos')), '')
  assert.equal(arrived.story.scene, 'a2_photos')
  assert.equal(arrived.space, 'kitchen')
  assert.deepEqual(arrived.pos, SPAWN)
  assert.equal(arrived.panel, undefined, 'no menu until he walks to the table')
  assert.deepEqual(available(arrived), [TABLE_SPOT])
})

test("at a2_photos Lucy's table starts the cutscene and exposes refusing and going, and asking sends nothing", () => {
  const arrived = startFrom(hash(pathTo('a2_photos')), '')
  const asked = interact(atTable(arrived))
  assert.equal(asked.panel, undefined)
  assert.equal(asked.cutscene?.id, 'a2_photos_ask')
  assert.deepEqual(asked.story, arrived.story)
  const staged = skipActiveCutscene(asked)
  assert.deepEqual(available(staged).map((s) => s.id), ['takeGrid', 'refusePhotos'])
  assert.deepEqual(staged.story, arrived.story)
})

test('refusing Lucy lands where the photo lab\'s refused note does, on the text build\'s path', () => {
  const arrived = startFrom(hash(pathTo('a2_photos')), '')
  const g = press(skipActiveCutscene(interact(atTable(arrived))), 'note:refuse')
  assert.deepEqual(g.story, sendMission(arrived.story, 'refused'))
  assert.deepEqual(g.story, textBuild(g), 'parity with the text build')
  assert.equal(g.story.scene, 'a2_hotel')
  assert.equal(g.space, 'kitchen', 'he is still in her kitchen, for the hotel bar')
})

test('going sends nothing and takes Wade to the photo lab\'s front door, the counter to walk to', () => {
  const arrived = startFrom(hash(pathTo('a2_photos')), '')
  const g = press(skipActiveCutscene(interact(atTable(arrived))), GO.id)
  assert.deepEqual(g.story, arrived.story)
  assert.deepEqual(g.path, arrived.path)
  assert.equal(g.space, 'eielson')
  const door = spawnAt('photoLab')
  assert.deepEqual(g.pos, vec(door.x, door.z))
  assert.equal(g.panel, undefined)
  assert.deepEqual(available(g), [LAB_SPOT])
})

test("the ratchet counts Lucy's table as the sender of the photo lab's refusal", () => {
  const at = engineSenders(walk()).filter((s) => s.key === 'thePhotoLab:refused')
  assert.ok(at.length > 0)
  at.forEach((s) => assert.deepEqual([s.space, s.spot], ['kitchen', TABLE_SPOT.id]))
})

const luma709 = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16)
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
}

// #626: Eli & Lucy's kitchen (Act 2 autumn + Act 3 winter) art pass — PBR textures, roughness/luma floors, lighting, and dressing.
test('kitchen and winterKitchen PBR textures exist on disk and meet roughness and Rec.709 luma floors', () => {
  for (const space of [kitchen, winterKitchen]) {
    const textures = new Set(space.props.flatMap((p) => (p.texture ? [p.texture] : [])))
    for (const expected of ['textures/wood-floor-albedo.webp', 'textures/plank-siding-albedo.webp']) {
      assert.ok(textures.has(expected), `${space.id} missing expected texture ${expected}`)
    }
    for (const tex of textures) {
      assert.ok(existsSync(new URL(`../public/${tex}`, import.meta.url)), `texture missing on disk: ${tex}`)
    }
    for (const p of space.props) {
      const r = p.roughness ?? p.rough
      if (r !== undefined) assert.ok(r >= 0.35 && r <= 1, `${space.id}: roughness ${r} violates >= 0.35 floor`)
      if (p.metalness !== undefined) assert.ok(p.metalness >= 0 && p.metalness <= 1, `${space.id}: invalid metalness ${p.metalness}`)
      assert.ok(luma709(p.color) >= 16, `${space.id}: color ${p.color} violates Rec.709 luma >= 16`)
      assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0].every(Number.isFinite), `${space.id}: prop geometry must be finite`)
    }
  }
})

test('kitchen and winterKitchen carry hanging pendant lights, domestic dressing, and frosted winter panes clear of paths', () => {
  for (const space of [kitchen, winterKitchen]) {
    const props = space.props
    const lights = props.filter((p) => p.light !== undefined)
    assert.ok(lights.length >= 2, `${space.id}: expected pendant and window practical lights`)
    assert.ok(
      lights.some((p) => Math.abs(p.box.x - TABLE_AT.x) < 0.1 && Math.abs(p.box.z - TABLE_AT.z) < 0.1 && (p.y ?? 0) > 2.0),
      `${space.id}: warm hanging kitchen pendant lamp over table`,
    )
    assert.ok(props.some((p) => p.flat && p.texture === 'textures/wood-floor-albedo.webp' && p.roughness === 0.8), `${space.id}: PBR wood floor`)
    assert.ok(props.some((p) => p.texture === 'textures/plank-siding-albedo.webp' && p.roughness === 0.86), `${space.id}: timber wainscot`)
    assert.ok(props.some((p) => p.shape === 'cylinder' && p.h >= 2.0 && p.box.x < -2.0 && p.box.z > 1.5), `${space.id}: vertical stovepipe`)
    assert.ok(props.some((p) => p.shape === 'cylinder' && p.box.x < -2.0 && p.box.z > 1.5 && (p.y ?? 0) > 0.85 && p.h < 0.3), `${space.id}: enamel kettle`)
    assert.ok(props.some((p) => p.solid && Math.abs((p.y ?? 0) + p.h - 0.75) < 1e-6 && p.box.x === TABLE_AT.x && p.box.z === TABLE_AT.z), `${space.id}: pine table top at y=0.75`)
    assert.ok(props.some((p) => p.flat && Math.abs((p.y ?? 0) - 0.75) < 0.01 && p.box.z === TABLE_AT.z), `${space.id}: woven table runner`)
    assert.ok(props.some((p) => p.flat && (p.y ?? 0) < 0.05 && p.box.w > 1.4 && p.box.w < 2.0), `${space.id}: braided kitchen rug`)
    assert.ok(props.filter((p) => p.shape === 'cylinder' && Math.abs((p.y ?? 0) - 0.75) < 0.01).length >= 2, `${space.id}: enamel coffee mugs`)
    assert.ok(props.filter((p) => p.shape === 'cylinder' && Math.abs((p.y ?? 0) - 0.9) < 0.01 && p.box.x > 2.2).length >= 3, `${space.id}: tin canisters`)
    assert.ok(props.filter((p) => p.shape === 'cylinder' && (p.y ?? 0) > 1.4 && (p.y ?? 0) < 2.0).length >= 8, `${space.id}: dry-goods jars on wall shelves`)
    assert.ok(props.filter((p) => p.shape === 'cylinder' && p.box.z < -2.2 && (p.y ?? 0) > 1.5).length >= 4, `${space.id}: wooden coat hooks by door`)

    const roomSolids = solids(space)
    assert.equal(blocked(SPAWN, roomSolids), false, `${space.id}: SPAWN clear`)
    assert.equal(blocked(vec(-0.5, 0), roomSolids), false, `${space.id}: walking lane to table clear`)
  }
  // winterKitchen swaps the autumn glow window for frosted winter panes + frost rime + curtains.
  assert.ok(
    winterKitchen.props.some((p) => p.box.x > 2.8 && p.box.z === 0 && !p.glow && p.color === '#8ca2b8'),
    'winterKitchen frosted winter windowpane',
  )
})
