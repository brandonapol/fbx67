import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { initialState } from '../../text-game/src/state.ts'
import { place } from '../../text-game/src/story.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import { CAFE_SCENES, COUNTER_SPOT, SPAWN, WADE_STOOL, cafe, counterSpot, pieces, props, visiting } from './dottiesCafe.ts'
import { angleTo, distance, hits, sub, vec } from './world.ts'
import { replay } from '../../text-game/src/engine.ts'
import { menu } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { available, inWorld, interact, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { route } from './router.ts'
import { engineSenders, walk } from './notesRatchet.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { TABLE_SPOT } from './kitchen.ts'

// Dottie's café (dottiesCafe.ts), the room itself: the three gossip visits are its scenes, and only they use the
// counter. How Wade gets there and what the counter sends is played headless below.

const at = (scene: SceneId): State => ({ ...initialState, scene })

test('the café plays the three gossip visits, each at the café in the story', () => {
  assert.deepEqual(CAFE_SCENES, ['a2_co_gossip', 'a2_heat_gossip', 'a3_rash_gossip'])
  for (const id of CAFE_SCENES) assert.equal(place(at(id)), 'nlCafe', id)
})

test('the counter is only there on a gossip visit', () => {
  for (const id of sceneIds) {
    const s = at(id)
    assert.equal(visiting(s), CAFE_SCENES.includes(id), id)
    assert.equal(counterSpot(s, COUNTER_SPOT.id), CAFE_SCENES.includes(id), id)
  }
  assert.equal(counterSpot(at('a2_heat_gossip'), 'door'), false)
})

test('the room is clear where Wade walks: the door, the aisle, his stool', () => {
  const solid = props.filter((p) => p.solid).map((p) => p.box)
  for (const p of [SPAWN, WADE_STOOL, { x: -1, z: 0 }, { x: 0, z: 0.8 }]) {
    assert.deepEqual(solid.filter((b) => hits(p, b)), [], `${p.x}, ${p.z}`)
  }
  for (const p of props) {
    assert.ok(Math.abs(p.box.x) <= cafe.size.w / 2 && Math.abs(p.box.z) <= cafe.size.d / 2, `inside at ${p.box.x}, ${p.box.z}`)
  }
})

// Played headless on the text build's `--choices` paths: at each gossip point the café note takes Wade in at the door,
// the counter brings up Dottie's read (the scene's own text) and the scene's menu, and each note from there lands where
// the text build's does.

const DT = 1 / 30
const textBuild = (g: Game) => replay(g.path).at(-1)!

// The Act 2 start's path, every choice the first, on to the scene asked for.
const pathTo = (scene: SceneId): readonly number[] => {
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no first-choice path to ${scene}`)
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

// From the door down the aisle to Wade's stool, turned to the counter.
const atCounter = (arrived: Game): Game => {
  const near = walkTo(walkTo(arrived, vec(SPAWN.x, 0.4)), vec(WADE_STOOL.x, 0.6))
  return tick(near, { ...still, view: angleTo(near.pos, COUNTER_SPOT) }, DT)
}

// The gossip note taken from where its point plays: Lucy's table, the highway (skipping the stage), or the backdrop.
const gossipFrom = (at: SceneId): Game => {
  const g = startFrom(`#path=${pathTo(at).join(',')}`, '')
  const atTable = (): Game => {
    const near = walkTo(g, vec(-0.5, 0))
    return tick(near, { ...still, view: angleTo(near.pos, TABLE_SPOT) }, DT)
  }
  const opened = g.panel ? g : interact(g.space === 'kitchen' ? atTable() : tick(g, still, DT))
  const ready = opened.cutscene ? skipActiveCutscene(opened) : opened
  const next = press(ready, 'note:gossip')
  assert.deepEqual(next.story, textBuild(next), 'parity with the text build')
  return next
}

const POINTS: Readonly<Record<string, SceneId>> = { a2_co_gossip: 'a2_co_ask', a2_heat_gossip: 'a2_heat', a3_rash_gossip: 'a3_rash' }

Object.entries(POINTS).forEach(([visit, from]) => {
  test(`from ${from} the café note takes Wade in at the café door, the counter to walk to`, () => {
    const g = gossipFrom(from)
    assert.equal(g.story.scene, visit)
    assert.equal(g.space, 'cafe')
    assert.deepEqual(g.pos, SPAWN)
    assert.equal(g.panel, undefined, 'no menu until he sits at the counter')
    assert.deepEqual(available(g), [COUNTER_SPOT])
    assert.equal(inWorld(g), true, 'Wade stands in the café, in Act 3 as in Act 2')
  })

  test(`at ${visit} the counter opens Dottie's beat and every note lands where the text build does`, () => {
    const arrived = gossipFrom(from)
    const asked = interact(atCounter(arrived))
    assert.deepEqual(asked.story, arrived.story, 'sitting down sends nothing')
    assert.equal(asked.panel, undefined)
    assert.ok(asked.cutscene, `${visit} starts a cutscene`)
    const ready = skipActiveCutscene(asked)
    assert.deepEqual(available(ready).map((s) => s.note), menu(arrived.story).options.map((o) => o.note))
    for (const o of menu(arrived.story).options) {
      const next = press(ready, `note:${o.note}`)
      assert.deepEqual(next.story, textBuild(next), `${o.note}: parity with the text build`)
      assert.notEqual(next.space, 'cafe', `${o.note}: out of the café`)
    }
  })
})

test("Dottie's Act 2 café visit plays as a cutscene across every heat without #panel", () => {
  const arrived = gossipFrom('a2_heat')
  for (let heat = 0; heat <= 6; heat++) {
    const g = { ...arrived, story: { ...arrived.story, heat } }
    const cut = interact(atCounter(g))
    assert.equal(cut.panel, undefined, `heat ${heat}`)
    assert.equal(cut.cutscene?.id, 'a2_cafe_heat', `heat ${heat}`)
  }
})

test('the café routes only its gossip visits: no other scene at the café walks in there', () => {
  for (const id of sceneIds) {
    const s = at(id)
    const r = route(s, 'story')
    assert.equal(r.to === 'space' && r.space === 'cafe', CAFE_SCENES.includes(id), id)
  }
})

test('the ratchet counts the counter as the sender of every a2_heat_gossip note', () => {
  const at = engineSenders(walk()).filter((s) => s.key.startsWith('a2_heat_gossip:'))
  const all = new Set(walk().flatMap((s) => s.offers.map((o) => o.key)).filter((k) => k.startsWith('a2_heat_gossip:')))
  assert.ok(all.size > 0)
  assert.deepEqual([...new Set(at.map((s) => s.key))].sort(), [...all].sort())
  at.forEach((s) => assert.deepEqual([s.space, s.spot], ['cafe', COUNTER_SPOT.id]))
})

const luma = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
}

test('Dottie\'s Cafe art pass (#624): PBR textures exist on disk and all materials respect roughness and Rec.709 luma floors', () => {
  const textured = props.filter((p) => p.texture !== undefined)
  const paths = new Set(textured.map((p) => p.texture!))
  assert.ok(paths.has('textures/flooded-linoleum-albedo.webp'), 'linoleum floor albedo is wired')
  assert.ok(paths.has('textures/plank-siding-albedo.webp'), 'wainscot plank-siding albedo is wired')
  for (const p of textured) {
    assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `missing texture ${p.texture}`)
  }
  for (const p of props) {
    if (p.roughness !== undefined) assert.ok(p.roughness >= 0.35, `roughness floor violated (${p.roughness})`)
    if (p.rough !== undefined) assert.ok(p.rough >= 0.35, `rough floor violated (${p.rough})`)
    assert.ok(luma(p.color) >= 16, `Rec.709 luma floor violated (${p.color})`)
  }
})

test('Dottie\'s Cafe art pass (#624): diner dressing, chrome trim, practical pendant lights, and clear aisle', () => {
  assert.ok(pieces.floor.some((p) => p.flat && p.texture === 'textures/flooded-linoleum-albedo.webp' && p.roughness === 0.72))
  assert.ok(pieces.wainscoting.some((p) => p.texture === 'textures/plank-siding-albedo.webp' && p.roughness === 0.84))
  assert.ok(pieces.counter.some((p) => (p.metalness ?? 0) >= 0.5 && p.roughness === 0.36), 'Formica counter has metallic chrome edge trim')
  assert.ok(pieces.stools.length >= 30, 'swivel stools have chrome bases, pedestals, footrings, bezels, and vinyl cushions')
  assert.ok(pieces.pieCase.some((p) => (p.opacity ?? 1) < 0.5 && p.shape === 'cylinder'), 'glass pie dome on cake stand')
  assert.ok(pieces.burner.filter((p) => (p.metalness ?? 0) >= 0.5 && p.shape === 'cylinder').length >= 3, 'stainless coffee pots and chrome urn')
  assert.ok(pieces.cup.filter((p) => p.shape === 'cylinder').length >= 6, 'Wade\'s cup plus stoneware mug stack')
  assert.ok(pieces.menuBoard.length >= 8, 'chalkboard wall menu with abstract chalk lines')
  assert.ok(pieces.booths.filter((p) => (p.metalness ?? 0) >= 0.5).length >= 6, 'booth chrome trim, napkin dispensers, and shaker caps')
  assert.ok(pieces.windows.some((p) => p.glow && (p.roughness ?? 0) >= 0.35), 'frosted front windows')

  const lights = props.filter((p) => p.light !== undefined)
  assert.ok(lights.length >= 5, `expected at least 5 warm pendant lamps; got ${lights.length}`)
  for (const l of lights) {
    assert.equal(l.solid, undefined, 'pendant lamps are non-solid')
    assert.equal(l.glow, true, 'pendant lamps carry emissive bulbs')
    assert.ok(l.light!.intensity > 0 && l.light!.range > 0)
  }
})

// #648: regular2 sits cleanly clear of the solid booth backrest at (4.25, -0.60) while remaining on the booth bench.
test('regular2 sits clear of the booth backrest at (4.25, -0.60) (#648)', () => {
  const reg2 = cafe.figures.find((f) => f.id === 'regular2')!
  assert.ok(reg2, 'regular2 figure present in cafe')
  const backrest = pieces.booths.find((p) => p.solid && Math.abs(p.box.x - 4.25) < 0.05 && Math.abs(p.box.z - -0.6) < 0.05)!
  assert.ok(backrest, 'solid booth backrest at (4.25, -0.60) exists')
  const backrestNorthFace = backrest.box.z - backrest.box.d / 2
  const clearance = backrestNorthFace - reg2.at.z
  assert.ok(clearance >= 0.3, `regular2 clearance from backrest north face is ${clearance.toFixed(3)} m (need >= 0.30 m)`)
  assert.ok(reg2.at.z >= -1.075 && reg2.at.z <= -0.625, `regular2 z=${reg2.at.z} remains seated on the booth bench`)
})
