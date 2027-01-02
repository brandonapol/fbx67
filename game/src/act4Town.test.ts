import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { initialState } from '../../text-game/src/state.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { replay } from '../../text-game/src/engine.ts'
import { menu } from '../../text-game/src/story.ts'
import { councilmanFlips, curlyTalks, doubleAgentWorks } from '../../text-game/src/logic.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import {
  ACT4_TOWN_SCENES,
  ASHBY_BOOTH_SPOT,
  BREAKUP_TOWN_SCENES,
  COURTHOUSE_SCENES,
  COURTHOUSE_SPAWN,
  COURTHOUSE_STEPS_SPOT,
  CURLY_VISIT_SPOT,
  FAKE_OFFER_SPOT,
  HOTEL_LUNCH_SCENES,
  HOTEL_SPAWN,
  JAKE_VISIT_SPOT,
  NEWS_SPOT,
  REFUSE_OFFER_SPOT,
  SILENT_WALK_SPOT,
  TAKE_OFFER_SPOT,
  TESTIFY_DOORS_SPOT,
  TOWN_SPAWN,
  ASHBY_BOOTH_AT,
  BARNETTE_AT,
  act4TownBack,
  act4TownSpaces,
  act4TownSpot,
  breakupTown,
  courthouse,
  courthouseDressing,
  hotelDressing,
  hotelLunch,
  matte,
  sheen,
  townDressing,
} from './act4Town.ts'
import type { Prop } from './levels.ts'
import { solids, standAt } from './levels.ts'
import { route } from './router.ts'
import { lighting } from './lighting.ts'
import { soundscapes } from './soundscape.ts'
import type { Game } from './prologue.ts'
import { available, focus, footY, inWorld, interact, resume, shows, skipActiveCutscene, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { engineSenders, walk } from './notesRatchet.ts'
import { ACT4_PATH } from '../smoke/act4Plan.ts'
import type { Interactable, Vec } from './world.ts'
import { RADIUS, angleTo, distance, hits, sub, vec } from './world.ts'

const at = (scene: SceneId, over: Partial<State> = {}): State => ({ ...initialState, scene, ...over })

const DT = 1 / 30

const textBuild = (g: Game): State => replay(g.path).at(-1)!

const walkTo = (g: Game, to: Vec): Game => {
  let cur = g
  for (let n = 0; distance(cur.pos, to) >= 0.15 && !cur.panel && cur.space === g.space; n++) {
    if (n > 30 * 120) throw new Error(`stuck at ${cur.pos.x.toFixed(2)},${cur.pos.z.toFixed(2)} walking to ${to.x},${to.z} in ${cur.space}`)
    cur = tick(cur, { dir: sub(to, cur.pos), hold: false, limit: distance(to, cur.pos) }, DT)
  }
  return cur
}

// Walks straight toward a spot, stopping inside its interaction radius, then turns to look at it.
const approach = (g: Game, spot: Interactable): Game => {
  const d = distance(g.pos, spot)
  const k = d === 0 ? 0 : Math.min(1, (spot.r * 0.75) / d)
  const target = vec(spot.x + (g.pos.x - spot.x) * k, spot.z + (g.pos.z - spot.z) * k)
  const near = walkTo(g, target)
  const aimed = tick(near, { ...still, view: angleTo(near.pos, spot) }, DT)
  assert.equal(focus(aimed)?.id, spot.id, `focused on ${spot.id} in ${g.space} at ${g.story.scene}`)
  return aimed
}

// --- Routing & scene separation ---

test('the three Act 4 town spaces route only their 6 scenes, leaving the ice-jam scenes untouched', () => {
  for (const id of sceneIds) {
    const r = route(at(id), 'story')
    const want = BREAKUP_TOWN_SCENES.includes(id)
      ? 'breakupTown'
      : HOTEL_LUNCH_SCENES.includes(id)
        ? 'hotelLunch'
        : COURTHOUSE_SCENES.includes(id)
          ? 'courthouse'
          : undefined
    if (want) assert.deepEqual(r, { to: 'space', space: want }, id)
    else assert.ok(!(r.to === 'space' && r.space in act4TownSpaces), `${id} should not route to an Act 4 town space`)
  }
  // Ice-jam scenes remain separate for the sibling PR.
  for (const id of ['a4_icejam', 'a4_chase', 'a4_struggle', 'a4_defuse', 'a4_aftermath'] as const) {
    const r = route(at(id), 'story')
    assert.ok(!(r.to === 'space' && r.space in act4TownSpaces), `${id} stays out of act4TownSpaces`)
  }
})

test('each Act 4 town space enables only the active scene’s spot', () => {
  assert.equal(act4TownSpot(at('a4_news'), 'breakupTown', NEWS_SPOT.id), true)
  assert.equal(act4TownSpot(at('a4_news'), 'breakupTown', CURLY_VISIT_SPOT.id), false)
  assert.equal(act4TownSpot(at('a4_curly'), 'breakupTown', CURLY_VISIT_SPOT.id), true)
  assert.equal(act4TownSpot(at('a4_jake'), 'breakupTown', JAKE_VISIT_SPOT.id), true)
  assert.equal(act4TownSpot(at('a4_offer'), 'hotelLunch', ASHBY_BOOTH_SPOT.id), true)
  assert.equal(act4TownSpot(at('a4_wire'), 'hotelLunch', ASHBY_BOOTH_SPOT.id), true)
  assert.equal(act4TownSpot(at('a4_testify'), 'courthouse', COURTHOUSE_STEPS_SPOT.id), true)
  assert.equal(act4TownBack(at('a4_offer')), 'Step back.')
  assert.equal(act4TownBack(at('a4_wire')), 'Step back.')
  assert.equal(act4TownBack(at('a4_testify')), undefined, 'final testimony choice has no step-back')
})

// --- Geometry, bounds, lighting, and soundscapes ---

test('all props sit inside space bounds and spawns are clear of solids', () => {
  for (const sp of [breakupTown, hotelLunch, courthouse]) {
    const solid = sp.props.filter((p) => p.solid).map((p) => p.box)
    assert.deepEqual(solid.filter((b) => hits(sp.spawn, b)), [], `${sp.id} spawn clear`)
    for (const p of sp.props) {
      assert.ok(Math.abs(p.box.x) <= sp.size.w / 2 + 0.1 && Math.abs(p.box.z) <= sp.size.d / 2 + 0.1, `${sp.id} prop in bounds at ${p.box.x},${p.box.z}`)
    }
    assert.ok(soundscapes[sp.id], `${sp.id} has a soundscape`)
  }
})

test('spring breakup daylight lights breakupTown and courthouse outdoors, and hotelLunch uses its warm indoor lamp', () => {
  for (const id of ['breakupTown', 'courthouse'] as const) {
    const clear = lighting(id, 'breakup', 'clear')
    assert.equal(clear.sunUp, true, `${id} has spring breakup sun`)
    assert.ok(clear.sunElevation >= 15 && clear.sunElevation <= 40, `${id} sun elevation ${clear.sunElevation}`)
    assert.deepEqual([clear.fogStart, clear.fogEnd], [80, 240])
    assert.equal(lighting(id, 'breakup', 'dusk').lamp?.color, '#ffd9a0')
    assert.equal(lighting(id, 'breakup', 'night').lamp?.color, '#ff9a3c')
  }
  const lunch = lighting('hotelLunch', 'breakup', 'clear')
  assert.equal(lunch.lamp?.color, '#ffd29a')
  assert.deepEqual([lunch.fogStart, lunch.fogEnd], [2, 60])
})

// --- Dressing: materials, and nothing that changes where Wade walks ---

const dressed = [
  { space: breakupTown, dressing: townDressing, solidCount: 7 },
  { space: hotelLunch, dressing: hotelDressing, solidCount: 12 },
  { space: courthouse, dressing: courthouseDressing, solidCount: 9 },
] as const

const saturation = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const max = Math.max(...c)
  return max === 0 ? 0 : (max - Math.min(...c)) / max
}

test('Act 4 finishes hold the art rules: damp and polished from 0.35, mud and wood from 0.65, under 70% saturation', () => {
  for (const [name, f] of Object.entries(sheen)) assert.ok(f.rough >= 0.35 && f.rough < 0.65, `${name} ${f.rough}`)
  for (const [name, f] of Object.entries(matte)) assert.ok(f.rough >= 0.65 && f.rough <= 1, `${name} ${f.rough}`)
  const finishes = new Set([...Object.values(sheen), ...Object.values(matte)].map((f) => `${f.color} ${f.rough}`))
  for (const { space, dressing } of dressed) {
    for (const p of space.props) assert.ok(saturation(p.color) < 0.7, `${space.id} ${p.color} is ${saturation(p.color).toFixed(2)} saturated`)
    for (const p of dressing) assert.ok(p.glow || finishes.has(`${p.color} ${p.rough}`), `${space.id} ${p.color} at ${p.rough} is a named finish`)
  }
})

test('the dressing is drawn, and is neither solid, nor an occluder, nor a deck', () => {
  for (const { space, dressing, solidCount } of dressed) {
    for (const p of dressing) {
      assert.ok(space.props.includes(p), `${space.id} draws its dressing`)
      assert.ok(!p.solid && !p.occludes && !p.deck && !p.unseen, `${space.id} dressing at ${p.box.x},${p.box.z}`)
      assert.ok(p.h >= 0.02, `${space.id} ${p.color} at ${p.box.x},${p.box.z} is thick enough to be drawn (render.ts, addProp)`)
    }
    assert.equal(space.props.filter((p) => p.solid).length, solidCount, `${space.id} stops Wade with the same boxes as before`)
  }
})

// Dressing is not solid, so whatever stands in the open must be low enough to step over or high enough to pass under;
// the rest has to be where a solid already keeps Wade out.
test('Wade never walks through dressing between his shin and his hat', () => {
  const [SHIN, HAT] = [0.36, 2.1]
  for (const { space, dressing } of dressed) {
    const stops = solids(space, initialState)
    const reach = (p: Prop): boolean =>
      [-0.5, 0, 0.5].some((i) =>
        [-0.5, 0, 0.5].some((j) => {
          const at = vec(p.box.x + i * p.box.w, p.box.z + j * p.box.d)
          const floor = standAt(space, at)
          return (p.y ?? 0) + p.h > floor + SHIN && (p.y ?? 0) < floor + HAT && !stops.some((b) => hits(at, b, RADIUS + 0.01))
        }),
      )
    assert.deepEqual(dressing.filter(reach).map((p) => [p.color, p.box, p.y, p.h]), [], space.id)
  }
})

test('the decks under the scenes stand where they did: the boardwalk, five steps and the landing', () => {
  assert.deepEqual(breakupTown.props.filter((p) => p.deck).map((p) => [p.box, p.h]), [[{ x: 0, z: -3.4, w: 20, d: 2.4 }, 0.14]])
  assert.deepEqual([1.5, 0.6, -0.3, -1.2, -2.1, -3.7].map((z) => Number(standAt(courthouse, vec(0, z)).toFixed(2))), [0.18, 0.36, 0.54, 0.72, 0.9, 0.9])
  assert.equal(standAt(courthouse, BARNETTE_AT), 0.9, 'Barnette stands on the landing')
})

test('the hotel lamp hangs over Ashby’s booth', () => {
  const lamp = lighting('hotelLunch', 'breakup', 'clear').lamp
  assert.ok(lamp && distance(vec(lamp.at[0], lamp.at[2]), ASHBY_BOOTH_AT) < 0.01 && lamp.at[1] > 1.6 && lamp.at[1] < 2.2)
})

// --- Headless walk + interact + --choices parity across every branch ---

// Plays from a4_news through a4_offer (taking `offerNote`), optional a4_wire, a4_curly, and a4_jake to a4_icejam,
// then skips through the ice-jam scenes (on `story`) to a4_testify in `courthouse` and takes `testifyNote` to `end`.
const playAct4Branch = (offerNote: 'take' | 'refuse' | 'fake', testifyNote: 'testify' | 'silent'): Game => {
  let g = startFrom(`#path=${ACT4_PATH}`, '')
  assert.equal(g.story.scene, 'a4_news')
  assert.equal(g.space, 'breakupTown')
  assert.deepEqual(g.pos, TOWN_SPAWN)
  assert.equal(g.panel, undefined)
  assert.equal(inWorld(g), true)
  assert.deepEqual(available(g).map((s) => s.id), [NEWS_SPOT.id])

  // a4_news -> a4_offer via staged radio cutscene
  g = interact(approach(g, NEWS_SPOT))
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, 'a4_news_lucy')
  g = skipActiveCutscene(g)
  assert.deepEqual(g.story, textBuild(g), 'a4_news parity')

  // a4_offer in hotelLunch -> setup cutscene unlocks three untimed diegetic spots
  assert.equal(g.story.scene, 'a4_offer')
  assert.equal(g.space, 'hotelLunch')
  assert.deepEqual(g.pos, HOTEL_SPAWN)
  assert.equal(g.panel, undefined)
  assert.deepEqual(available(g).map((s) => s.id), [ASHBY_BOOTH_SPOT.id])
  g = interact(approach(g, ASHBY_BOOTH_SPOT))
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, 'a4_offer_ashby')
  g = skipActiveCutscene(g)
  assert.deepEqual(available(g).map((s) => s.id), [TAKE_OFFER_SPOT.id, REFUSE_OFFER_SPOT.id, FAKE_OFFER_SPOT.id])
  const offerSpot = offerNote === 'take' ? TAKE_OFFER_SPOT : offerNote === 'refuse' ? REFUSE_OFFER_SPOT : FAKE_OFFER_SPOT
  g = interact(approach(g, offerSpot))
  assert.deepEqual(g.story, textBuild(g), `a4_offer:${offerNote} parity`)

  // a4_wire (only on fake) — freshly re-entered at hotelLunch door so Wade walks up to Ashby's booth again!
  if (offerNote === 'fake') {
    assert.equal(g.story.scene, 'a4_wire')
    assert.equal(g.space, 'hotelLunch')
    assert.deepEqual(g.pos, HOTEL_SPAWN, 'second lunch starts at the dining room door')
    assert.equal(g.panel, undefined)
    assert.equal(doubleAgentWorks(g.story), true)
    g = interact(approach(g, ASHBY_BOOTH_SPOT))
    assert.equal(g.panel, undefined)
    assert.equal(g.cutscene?.id, 'a4_wire_backed')
    g = skipActiveCutscene(g)
    assert.deepEqual(g.story, textBuild(g), 'a4_wire parity')
  }

  // a4_curly in breakupTown
  assert.equal(g.story.scene, 'a4_curly')
  assert.equal(g.space, 'breakupTown')
  assert.deepEqual(g.pos, TOWN_SPAWN)
  assert.equal(g.panel, undefined)
  assert.deepEqual(available(g).map((s) => s.id), [CURLY_VISIT_SPOT.id])
  g = interact(approach(g, CURLY_VISIT_SPOT))
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, 'a4_curly_talks')
  g = skipActiveCutscene(g)
  assert.deepEqual(g.story, textBuild(g), 'a4_curly parity')

  // a4_jake in breakupTown (fresh spawn, walking up to Jake)
  assert.equal(g.story.scene, 'a4_jake')
  assert.equal(g.space, 'breakupTown')
  assert.deepEqual(g.pos, TOWN_SPAWN)
  assert.equal(g.panel, undefined)
  assert.deepEqual(available(g).map((s) => s.id), [JAKE_VISIT_SPOT.id])
  g = interact(approach(g, JAKE_VISIT_SPOT))
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, 'a4_jake_flips')
  g = skipActiveCutscene(g)
  assert.deepEqual(g.story, textBuild(g), 'a4_jake parity')

  // Step through the ice-jam scenes in iceJam until a4_testify.
  for (let n = 0; g.story.scene !== 'a4_testify'; n++) {
    assert.ok(n < 30, `stuck before a4_testify at ${g.story.scene}`)
    assert.equal(g.space, 'iceJam')
    if (g.cutscene) {
      g = skipActiveCutscene(g)
    } else {
      const spot = available(g)[0]
      assert.ok(spot, `interactable available at ${g.story.scene}`)
      g = interact(approach(g, spot))
    }
  }

  // a4_testify on the courthouse steps
  assert.equal(g.story.scene, 'a4_testify')
  assert.equal(g.space, 'courthouse')
  assert.deepEqual(g.pos, COURTHOUSE_SPAWN)
  assert.equal(g.panel, undefined)
  assert.equal(inWorld(g), true)
  const atSteps = approach(g, COURTHOUSE_STEPS_SPOT)
  assert.ok(footY(atSteps) > 0, `Wade climbs the courthouse steps (footY=${footY(atSteps)})`)
  g = interact(atSteps)
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, offerNote === 'take' ? 'a4_testify_paid' : 'a4_testify_clean')
  g = skipActiveCutscene(g)
  assert.deepEqual(available(g).map((s) => s.id), [TESTIFY_DOORS_SPOT.id, SILENT_WALK_SPOT.id])
  const testifySpot = testifyNote === 'testify' ? TESTIFY_DOORS_SPOT : SILENT_WALK_SPOT
  g = interact(approach(g, testifySpot))
  assert.equal(g.story.scene, 'end')
  assert.deepEqual(g.story, textBuild(g), `a4_testify:${testifyNote} parity`)
  return g
}

for (const offerNote of ['take', 'refuse', 'fake'] as const) {
  for (const testifyNote of ['testify', 'silent'] as const) {
    test(`full Act 4 walk parity: offer=${offerNote}, testify=${testifyNote}`, () => {
      const end = playAct4Branch(offerNote, testifyNote)
      assert.equal(end.story.offer, offerNote)
      assert.equal(end.story.testified, testifyNote === 'testify')
    })
  }
}

test('unbacked wire (doubleAgentWorks === false) plays in hotelLunch with staged cutscene and parity', () => {
  const s = at('a4_wire', { afterConfession: 'walk', offer: 'fake' })
  assert.equal(doubleAgentWorks(s), false)
  const g = resume(s, [1])
  assert.equal(g.space, 'hotelLunch')
  const opened = interact(approach(g, ASHBY_BOOTH_SPOT))
  assert.equal(opened.panel, undefined)
  assert.equal(opened.cutscene?.id, 'a4_wire_alone')
  const next = skipActiveCutscene(opened)
  assert.equal(next.story.scene, 'a4_curly')
})

test('a4_curly and a4_jake reflect both story outcomes without duplicating gates', () => {
  for (const curlyPlan of ['warn', 'ignore'] as const) {
    const s = at('a4_curly', { curlyPlan })
    assert.equal(curlyTalks(s), curlyPlan === 'warn')
    const g = resume(s, [1])
    assert.equal(g.space, 'breakupTown')
    const opened = interact(approach(g, CURLY_VISIT_SPOT))
    assert.equal(opened.panel, undefined)
    assert.equal(opened.cutscene?.id, curlyPlan === 'warn' ? 'a4_curly_talks' : 'a4_curly_dead')
    const next = skipActiveCutscene(opened)
    assert.equal(next.story.scene, 'a4_jake')
    assert.equal(next.story.evidence.includes('curlyNamesAshby'), curlyPlan === 'warn')
  }
  for (const sharedWreck of [true, false] as const) {
    const s = at('a4_jake', { sharedWreck })
    assert.equal(councilmanFlips(s), sharedWreck)
    const g = resume(s, [1])
    assert.equal(g.space, 'breakupTown')
    const opened = interact(approach(g, JAKE_VISIT_SPOT))
    assert.equal(opened.panel, undefined)
    assert.equal(opened.cutscene?.id, sharedWreck ? 'a4_jake_flips' : 'a4_jake_silent')
    const next = skipActiveCutscene(opened)
    assert.equal(next.story.scene, 'a4_icejam')
    assert.equal(next.story.evidence.includes('councilmanFlips'), sharedWreck)
  }
})

// --- Parity ratchet verification ---

test('the notes ratchet sends all 9 Act 4 town/wire/courthouse notes from their exact spaces and spots', () => {
  const expected: Readonly<Record<string, readonly [string, string]>> = {
    'a4_news:continue': ['breakupTown', NEWS_SPOT.id],
    'a4_offer:take': ['hotelLunch', ASHBY_BOOTH_SPOT.id],
    'a4_offer:refuse': ['hotelLunch', ASHBY_BOOTH_SPOT.id],
    'a4_offer:fake': ['hotelLunch', ASHBY_BOOTH_SPOT.id],
    'a4_wire:continue': ['hotelLunch', ASHBY_BOOTH_SPOT.id],
    'a4_curly:continue': ['breakupTown', CURLY_VISIT_SPOT.id],
    'a4_jake:continue': ['breakupTown', JAKE_VISIT_SPOT.id],
    'a4_testify:silent': ['courthouse', COURTHOUSE_STEPS_SPOT.id],
    'a4_testify:testify': ['courthouse', COURTHOUSE_STEPS_SPOT.id],
  }
  const senders = engineSenders(walk()).filter((s) => ACT4_TOWN_SCENES.some((sc) => s.key.startsWith(`${sc}:`)))
  for (const [key, [space, spot]] of Object.entries(expected)) {
    const hitsForKey = senders.filter((s) => s.key === key)
    assert.ok(hitsForKey.length > 0, `ratchet sends ${key}`)
    hitsForKey.forEach((s) => assert.deepEqual([s.space, s.spot], [space, spot], key))
  }
})

test('courthouse wires courthouse-granite-albedo.webp onto masonry facade, steps, columns, and granite dressing', () => {
  const textured = courthouse.props.filter((p) => p.texture !== undefined)
  assert.ok(textured.length >= 15, `expected courthouse facade, landing, 5 steps, 4 columns, and granite dressing textured; got ${textured.length}`)
  const paths = new Set(textured.map((p) => p.texture))
  assert.ok(paths.has('textures/courthouse-granite-albedo.webp'), 'courthouse granite albedo is wired')
  assert.ok(paths.has('textures/flood-concrete-albedo.webp'), 'courthouse wet spring concrete sidewalk is wired')
  for (const p of textured) {
    assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `missing texture ${p.texture}`)
    assert.ok(p.tile && p.tile[0] >= 1 && p.tile[1] >= 1, 'valid UV tiling')
    assert.ok((p.roughness ?? p.rough ?? 0.85) >= 0.35, 'respects matte roughness floor')
  }
})

test('hotelLunch wires PBR wood floor, wainscot paneling, riverboat/dredge prints, practical lights, and preserves Decision 6 spots', () => {
  const textured = hotelLunch.props.filter((p) => p.texture !== undefined)
  const paths = new Set(textured.map((p) => p.texture))
  for (const want of [
    'textures/wood-floor-albedo.webp',
    'textures/plank-siding-albedo.webp',
    'textures/silver-pan-riverboat.webp',
    'textures/silver-pan-dredge.webp',
  ]) {
    assert.ok(paths.has(want), `hotelLunch wires ${want}`)
  }
  for (const p of textured) {
    assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `missing texture ${p.texture}`)
    assert.ok((p.roughness ?? p.rough ?? 0.85) >= 0.35, `hotelLunch ${p.texture} respects roughness >= 0.35`)
  }
  const floor = hotelLunch.props.find((p) => p.texture === 'textures/wood-floor-albedo.webp' && p.flat)
  assert.ok(floor, 'hotelLunch has flat PBR wood plank floor')
  assert.equal(floor.roughness, 0.78)
  const wainscotPanels = hotelLunch.props.filter((p) => p.texture === 'textures/plank-siding-albedo.webp')
  assert.ok(wainscotPanels.length >= 4, 'hotelLunch has wainscot paneling on perimeter walls')
  for (const panel of wainscotPanels) assert.equal(panel.roughness, 0.84)

  const lights = hotelLunch.props.filter((p) => p.light !== undefined)
  assert.ok(lights.length >= 6, `expected dining pendants, brass table lamps, and window lights; got ${lights.length}`)
  for (const p of hotelLunch.props) {
    assert.ok((p.roughness ?? p.rough ?? 0.85) >= 0.35, `hotelLunch prop respects roughness >= 0.35`)
  }

  // Decision 6 untimed diegetic spots remain preserved and enabled after the setup cutscene.
  assert.deepEqual(
    hotelLunch.spots.map((s) => s.id),
    [ASHBY_BOOTH_SPOT.id, TAKE_OFFER_SPOT.id, REFUSE_OFFER_SPOT.id, FAKE_OFFER_SPOT.id],
  )
  for (const spot of [TAKE_OFFER_SPOT, REFUSE_OFFER_SPOT, FAKE_OFFER_SPOT]) {
    assert.equal(act4TownSpot(at('a4_offer'), 'hotelLunch', spot.id, 'a4_offer_ashby'), true, `${spot.id} enabled`)
  }
})

test('breakupTown and courthouse wire wet spring concrete sidewalks, practical streetlamps, brass trim, and preserve Decision 7 spots', () => {
  for (const sp of [breakupTown, courthouse]) {
    const concrete = sp.props.filter((p) => p.texture === 'textures/flood-concrete-albedo.webp')
    assert.ok(concrete.length >= 1, `${sp.id} wires wet spring concrete sidewalk`)
    for (const slab of concrete) {
      assert.equal(slab.flat, true, `${sp.id} concrete sidewalk is flat`)
      assert.ok((slab.roughness ?? slab.rough ?? 0.85) >= 0.35, `${sp.id} concrete respects roughness >= 0.35`)
    }
    const lights = sp.props.filter((p) => p.light !== undefined)
    assert.ok(lights.length >= 1, `${sp.id} has practical streetlamp light`)
    for (const p of sp.props) {
      assert.ok((p.roughness ?? p.rough ?? 0.85) >= 0.35, `${sp.id} prop respects roughness >= 0.35`)
      if (p.texture) assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `missing texture ${p.texture}`)
    }
  }
  const brass = courthouse.props.filter((p) => p.color === sheen.brass.color && (p.metalness ?? 0) > 0)
  assert.ok(brass.length >= 20, `expected courthouse brass handrail and doorway trim; got ${brass.length}`)
  const doorwayLights = courthouse.props.filter((p) => p.light !== undefined && p.box.z < -4.5)
  assert.equal(doorwayLights.length, 2, 'courthouse doorway has two warm wall lanterns')

  // Decision 7 untimed diegetic spots remain preserved and enabled after the setup cutscene.
  assert.deepEqual(
    courthouse.spots.map((s) => s.id),
    [COURTHOUSE_STEPS_SPOT.id, TESTIFY_DOORS_SPOT.id, SILENT_WALK_SPOT.id],
  )
  for (const spot of [TESTIFY_DOORS_SPOT, SILENT_WALK_SPOT]) {
    assert.equal(act4TownSpot(at('a4_testify'), 'courthouse', spot.id, 'a4_testify_clean'), true, `${spot.id} enabled`)
  }
})

// #648: Jake's crutches are gated on Jake being present and leaned cleanly against the storefront wall.
test("Jake's crutches only show during a4_jake and lean against the storefront wall with a non-zero tilt (#648)", () => {
  const crutches = breakupTown.props.filter((p) => p.while === 'jakePresent')
  assert.equal(crutches.length, 2, 'two crutches gated by jakePresent')
  for (const c of crutches) {
    assert.ok(c.box.z <= -4.4, `crutch at z=${c.box.z} leans near storefront wall`)
    assert.ok(c.rot !== undefined && c.rot.some((deg) => deg !== 0), 'crutch carries non-zero lean tilt')
  }
  const newsGame = resume(at('a4_news'), [1])
  const curlyGame = resume(at('a4_curly'), [1])
  const jakeGame = resume(at('a4_jake'), [1])
  assert.equal(shows(newsGame, 'jakePresent'), false, 'crutches hidden during a4_news')
  assert.equal(shows(curlyGame, 'jakePresent'), false, 'crutches hidden during a4_curly')
  assert.equal(shows(jakeGame, 'jakePresent'), true, 'crutches shown during a4_jake')
})

// #650: Courthouse step handrails use continuous sloped brass rails with vertical balusters instead of 24 horizontal cubes.
test('courthouse step handrails use continuous sloped brass rails and vertical balusters (#650)', () => {
  for (const rx of [-3.7, 3.7]) {
    const onRail = courthouseDressing.filter((p) => Math.abs(p.box.x - rx) < 0.01)
    const slopedBrass = onRail.filter((p) => p.color === sheen.brass.color && p.rot !== undefined && p.rot[0] > 0)
    assert.equal(slopedBrass.length, 1, `x=${rx} has one continuous sloped brass handrail`)
    assert.ok(slopedBrass[0]!.box.d >= 3.5, `x=${rx} handrail spans the steps continuously`)
    assert.ok(Math.abs(slopedBrass[0]!.rot![0] - (Math.atan(0.2) * 180) / Math.PI) < 0.2, `x=${rx} handrail pitch matches stair slope`)

    const stairSteppedBrassCubes = onRail.filter((p) => p.color === sheen.brass.color && p.shape !== 'cylinder' && p.rot === undefined)
    assert.equal(stairSteppedBrassCubes.length, 0, `x=${rx} has no stair-stepped horizontal brass cubes`)

    const balusters = onRail.filter((p) => p.color === matte.iron.color && p.rot === undefined && p.h >= 0.8)
    assert.ok(balusters.length >= 9, `x=${rx} has vertical newel posts and balusters (got ${balusters.length})`)
  }
})
