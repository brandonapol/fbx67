import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { clock, menu, place } from '../../text-game/src/story.ts'
import { seasonOn } from '../../text-game/src/queries.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, press, skipActiveCutscene } from './prologue.ts'
import { startFrom } from './start.ts'
import { wait, walk } from './drive.ts'
import { propsIn, solids, spaces } from './levels.ts'
import { lighting } from './lighting.ts'
import { soundscapes } from './soundscape.ts'
import { FLAP_AT, JOAN_AT, OWEN_COT_AT, SPAWN, bodyIn, dressing, pieces, winterPieces } from './hospital.ts'
import type { Vec } from './world.ts'
import { RADIUS, angleTo, blocked, hits, vec } from './world.ts'

// St. Joseph's after the water (#115): Barnette's ruling and Joan's clue at the help tent, where the hospital's
// patients went, played in the engine build's logic headless and checked against the text build on the same
// `--choices` path, through to the land office.

// `node src/cli.ts --choices <TO_RULING>` ends on a1_ruling, An Accident.
const TO_RULING = Array.from({ length: 16 }, () => 1)
const hash = (path: readonly number[]): string => `#path=${path.join(',')}`
const textBuild = (g: Game) => replay(g.path).at(-1)!

const ruling = startFrom(hash(TO_RULING), '')
const tent = spaces.helpTent

// Walks up to a spot, short of it on Wade's side, and uses it.
const use = (g: Game, at: { x: number; z: number }): Game => interact(walk(g, [[at.x, at.z + 0.9]]))

const toJoan = (g: Game): Game => use(g, JOAN_AT)

test('the path to the ruling puts Wade at the help tent flap, with no menu open, in the text build state', () => {
  assert.equal(ruling.story.scene, 'a1_ruling')
  assert.equal(place(ruling.story), 'helpTent')
  assert.equal(ruling.space, 'helpTent')
  assert.equal(ruling.panel, undefined)
  assert.deepEqual(ruling.pos, SPAWN)
  assert.deepEqual(ruling.story, textBuild(ruling))
})

test("the tent's place id has a spawn point, clear of every solid and figure", () => {
  assert.equal(tent.place, 'helpTent')
  assert.equal(tent.act, 'Act 1: Flood')
  assert.equal(blocked(tent.spawn, solids(tent)), false)
})

const pickSpot = (g: Game, id: string): Game => {
  const spot = available(g).find((s) => s.id === id)!
  const yaw = angleTo(g.pos, spot)
  return interact({ ...g, facing: yaw, view: yaw })
}

test('the body comes in from the boat: sending the body mission walks Wade into the tent', () => {
  const body = skipActiveCutscene(interact(wait(startFrom(hash(TO_RULING.slice(0, -2)), ''), (g) => focus(g)?.id === 'knot')))
  assert.equal(body.space, 'cabin')
  assert.equal(body.panel, undefined)
  const inTent = pickSpot(body, 'cutKnot')
  assert.equal(inTent.story.scene, 'a1_ruling')
  assert.equal(inTent.space, 'helpTent')
  assert.equal(inTent.panel, undefined)
})

test('Joan at the tarp plays a1_ruling_tarp and hands off to the diegetic askJoan and makeLaugh spots', () => {
  assert.deepEqual(available(ruling).map((i) => i.id), ['joan'])
  const cut = toJoan(ruling)
  assert.equal(cut.panel, undefined)
  assert.equal(cut.cutscene?.id, 'a1_ruling_tarp')
  const staged = skipActiveCutscene(cut)
  assert.equal(staged.cutscene, undefined)
  assert.deepEqual(available(staged).map((i) => i.id), ['askJoan', 'makeLaugh'])
})

test('askJoan: she lowers her voice at the cot in a1_joan_ask_cot, and handoff reaches the land office on the text build path', () => {
  const staged = skipActiveCutscene(toJoan(ruling))
  const asked = pickSpot(staged, 'askJoan')
  assert.equal(asked.story.scene, 'a1_joan_ask')
  assert.equal(asked.space, 'helpTent')
  assert.equal(asked.panel, undefined)
  assert.equal(asked.cutscene?.id, 'a1_joan_ask_cot')
  assert.ok(asked.story.evidence.includes('bruising'))
  assert.deepEqual(asked.story, textBuild(asked))
  const lucy = skipActiveCutscene(asked)
  assert.equal(lucy.story.scene, 'a1_lucy')
  assert.deepEqual(lucy.path, [...TO_RULING, 1, 1], 'the same --choices path as the text build')
  assert.deepEqual(lucy.story, textBuild(lucy))
})

test('makeLaugh: she catches his sleeve at the flap in a1_joan_laugh_flap, and handoff reaches the land office on the text build path', () => {
  const staged = skipActiveCutscene(toJoan(ruling))
  const laughed = pickSpot(staged, 'makeLaugh')
  assert.equal(laughed.story.scene, 'a1_joan_laugh')
  assert.equal(laughed.panel, undefined, 'her line waits for Wade on his way out')
  assert.equal(laughed.cutscene, undefined)
  assert.deepEqual(available(laughed).map((i) => i.id), ['flap'])
  assert.ok(laughed.story.evidence.includes('bruising'))
  assert.deepEqual(laughed.story, textBuild(laughed))
  const caught = use(laughed, { x: FLAP_AT.x, z: FLAP_AT.z - 1.6 })
  assert.equal(caught.panel, undefined)
  assert.equal(caught.cutscene?.id, 'a1_joan_laugh_flap')
  const lucy = skipActiveCutscene(caught)
  assert.equal(lucy.story.scene, 'a1_lucy')
  assert.deepEqual(lucy.path, [...TO_RULING, 2, 1], 'the same --choices path as the text build')
  assert.deepEqual(lucy.story, textBuild(lucy))
})

test('both Joan paths land the bruising, with the joan counter the text build gives each', () => {
  const ask = startFrom(hash([...TO_RULING, 1, 1]), '').story
  const laugh = startFrom(hash([...TO_RULING, 2, 1]), '').story
  assert.ok(ask.evidence.includes('bruising') && laugh.evidence.includes('bruising'))
  assert.equal(laugh.joan - ask.joan, 1, 'making her laugh counts one more with Joan')
})

test('the morning errand plays at the same tent: Joan and the pills, with no body on the last cot yet', () => {
  const errand = startFrom(hash(TO_RULING.slice(0, 10)), '')
  assert.equal(errand.story.scene, 'a1_errand')
  assert.equal(errand.space, 'helpTent')
  assert.deepEqual(available(errand).map((i) => i.id), ['joan'])
  const pills = toJoan(errand)
  assert.equal(pills.panel, undefined)
  assert.equal(pills.cutscene?.id, 'a1_errand_joan')
  const back = skipActiveCutscene(pills)
  assert.deepEqual(back.story, textBuild(back))
  assert.notEqual(back.space, 'helpTent', 'back out on the flooded street')
  assert.equal(bodyIn('flood', clock(errand.story)), false)
  assert.equal(bodyIn('flood', clock(ruling.story)), true)
  assert.ok(propsIn(tent, 'flood', clock(ruling.story)).length > propsIn(tent, 'flood', clock(errand.story)).length)
})

test("the dressing is chosen by the story's season, as data, rendering both summer-flood and winter from the same hospital space", () => {
  assert.equal(seasonOn(clock(ruling.story)!), 'flood')
  const floodProps = propsIn(tent, 'flood', clock(ruling.story))
  const winterProps = propsIn(tent, 'winter', '1968-01-20T12:00')
  assert.ok(floodProps.length > tent.props.length, 'August dresses the tent with the flood')
  assert.ok(dressing.winter!.length > 0, 'winter hook is filled (#222)')
  assert.ok(winterProps.length > tent.props.length, 'winter dresses the same space with winter props')
  assert.deepEqual(winterProps.slice(0, tent.props.length), tent.props, 'base hospital geometry is shared')
  assert.equal(bodyIn('winter', '1968-01-20T12:00'), false, 'no body tarp in winter')
  assert.notDeepEqual(winterProps, floodProps, 'summer-flood and winter dressings differ')
  assert.ok(winterProps.every((p) => Number.isFinite(p.box.x + p.box.z + p.box.w + p.box.d + p.h)))
  assert.ok(lighting('helpTent', 'winter', 'clear').lamp, 'the tent is lit in winter too')
  assert.ok(soundscapes.helpTent)
  assert.ok(Object.values(dressing).flat().every((p) => !p.solid), 'season layers add nothing solid')
  const { w, d } = tent.size
  for (const p of dressing.winter!) {
    assert.ok(Math.abs(p.box.x) + p.box.w / 2 <= w / 2 && Math.abs(p.box.z) + p.box.d / 2 <= d / 2, `winter prop inside canvas at ${p.box.x}, ${p.box.z}`)
    assert.ok([p.box.w, p.box.d, p.h].every((n) => Number.isFinite(n) && n > 0), 'a size to draw')
  }
  for (const id of ['snowTracked', 'frostPanels', 'pillows', 'winterBlankets', 'heaters', 'winterGear', 'joansTable', 'records', 'crucifix']) {
    assert.ok(winterPieces[id]?.length, `winter ${id} is present`)
  }
  // Winter dressing leaves every walking lane and Owen's cot clear too.
  const standingWinter = winterProps.filter((p) => !p.flat && (p.y ?? 0) < 1.9 && p.h > 0.03)
  for (const lane of lanes)
    for (const at of along(lane)) assert.deepEqual(standingWinter.filter((p) => hits(at, p.box)).map((p) => p.box), [], `winter lane at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
  assert.deepEqual((dressing.winter ?? []).filter((p) => (p.y ?? 0) >= 0.42 && hits(OWEN_COT_AT, p.box, 0.9)), [])
})

// The dressing (#171): dripping, emptied, cots down the hall, at the art guide's interior density.
const flood = propsIn(tent, 'flood', clock(ruling.story))

test('the tent is dressed with everything on the list, inside the canvas, at 1.5 props a square meter', () => {
  const list = [
    'mud', 'duckboards', 'sandbags', 'drips', 'buckets', 'puddles', 'stains', 'pillows', 'blankets', 'bags', 'bedpans',
    'nightstands', 'basins', 'ivStands', 'boots', 'joansTable', 'chairs', 'mop', 'clothesline', 'hooks', 'crateTops', 'records',
    'crucifix', 'water', 'laundry',
  ]
  for (const id of list) assert.ok(pieces[id]?.length, `${id} is in the tent`)
  assert.equal(pieces.pillows.length, 10, 'every empty cot is made up')
  assert.ok(pieces.drips.length >= 4 && pieces.puddles.length === pieces.drips.length, 'the seam drips, and every drip pools')
  const { w, d } = tent.size
  for (const p of dressing.flood!) {
    assert.ok(Math.abs(p.box.x) + p.box.w / 2 <= w / 2 && Math.abs(p.box.z) + p.box.d / 2 <= d / 2, `inside the canvas at ${p.box.x}, ${p.box.z}`)
    assert.ok([p.box.w, p.box.d, p.h].every((n) => Number.isFinite(n) && n > 0), 'a size to draw')
  }
  // docs/art/README.md#density: a prop is at least about 15 cm in its largest dimension.
  const counted = flood.filter((p) => Math.max(p.box.w, p.box.d, p.h) >= 0.15).length
  assert.ok(counted >= 1.5 * w * d, `${counted} props on ${w * d} square meters`)
})

// Every way Wade walks in the tent: in at the flap, up to Joan by the last cot, back out, and the laugh path's way to
// the flap, as the drive and the smoke run walk them (straight lines), with the spot he stops at for each.
const lanes: readonly (readonly [Vec, Vec])[] = [
  [FLAP_AT, SPAWN],
  [SPAWN, vec(JOAN_AT.x, JOAN_AT.z + 0.9)],
  [vec(JOAN_AT.x, JOAN_AT.z + 0.9), vec(FLAP_AT.x, FLAP_AT.z - 1.6)],
  [vec(FLAP_AT.x, FLAP_AT.z - 1.6), vec(FLAP_AT.x, FLAP_AT.z - 0.9)],
]
const along = ([a, b]: readonly [Vec, Vec]): readonly Vec[] =>
  Array.from({ length: 41 }, (_, i) => vec(a.x + ((b.x - a.x) * i) / 40, a.z + ((b.z - a.z) * i) / 40))

test('the dressing leaves every way Wade walks clear: nothing standing in his path but the mud and the duckboards', () => {
  const standing = flood.filter((p) => !p.flat && (p.y ?? 0) < 1.9 && p.h > 0.03)
  for (const lane of lanes)
    for (const at of along(lane)) assert.deepEqual(standing.filter((p) => hits(at, p.box)).map((p) => p.box), [], `${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
})

test("collision: the hospital's furniture is solid against the canvas, and Wade still walks in, to Joan and out", () => {
  const solid = solids(tent)
  assert.ok(tent.props.filter((p) => p.solid).length > 25, 'the stacked crates, mattresses, stretcher, wheelchair and wash stand stop him')
  for (const lane of lanes) for (const at of along(lane)) assert.equal(blocked(at, solid), false, `${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
  for (const s of tent.spots) assert.ok(along([SPAWN, vec(s.x, s.z)]).some((p) => Math.hypot(p.x - s.x, p.z - s.z) < s.r), s.id)
  const there = walk(ruling, [[JOAN_AT.x, JOAN_AT.z + 0.9]])
  assert.ok(Math.hypot(there.pos.x - JOAN_AT.x, there.pos.z - JOAN_AT.z - 0.9) < 0.2, 'reaches Joan')
  const back = walk(there, [[FLAP_AT.x, FLAP_AT.z - 1.6]])
  assert.ok(Math.hypot(back.pos.x - FLAP_AT.x, back.pos.z - FLAP_AT.z + 1.6) < 0.2, 'and back to the flap')
  // Nothing solid stands on a figure: Joan, Eli and the patient on his cot stay where the story puts them.
  for (const f of tent.figures.filter((f) => f.activity !== 'sit'))
    assert.deepEqual(tent.props.filter((p) => p.solid && hits(f.at, p.box, RADIUS / 2)).map((p) => p.box), [], f.id)
})

test("Owen's cot stays bare of dressing, so the tarp is the only thing on it", () => {
  const onCot = (dressing.flood ?? []).filter((p) => (p.y ?? 0) >= 0.42 && hits(OWEN_COT_AT, p.box, 0.9))
  assert.deepEqual(onCot, [])
})

const luma = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
}

test('every texture referenced by the help tent exists under game/public/ and PBR roughness and luma floors hold', () => {
  const all = [...tent.props, ...Object.values(dressing).flat()]
  const textured = all.filter((p) => p.texture !== undefined)
  assert.ok(textured.length >= 20, `expected canvas shell, cots, crates, plank floor, ridge timber, and duckboards to be textured; got ${textured.length}`)
  const paths = new Set(textured.map((p) => p.texture))
  for (const expected of [
    'textures/help-tent-canvas-albedo.webp',
    'textures/wood-floor-albedo.webp',
    'textures/plank-siding-albedo.webp',
  ]) {
    assert.ok(paths.has(expected), `expected ${expected} to be wired in hospital.ts`)
  }
  for (const p of textured) {
    const file = new URL(`../public/${p.texture}`, import.meta.url)
    assert.ok(existsSync(file), `missing texture ${p.texture}`)
  }
  for (const p of all) {
    if (p.roughness !== undefined) assert.ok(p.roughness >= 0.35, `roughness floor violated (${p.roughness}) at ${p.box.x}, ${p.box.z}`)
    if (p.rough !== undefined) assert.ok(p.rough >= 0.35, `rough floor violated (${p.rough}) at ${p.box.x}, ${p.box.z}`)
    assert.ok(luma(p.color) >= 16, `Rec.709 luma floor violated (${p.color}) at ${p.box.x}, ${p.box.z}`)
  }
})

test('help tent art pass (#469): ridge poles, eaves framing, medicine table dressing, and warm/cool practical lights are present without blocking paths', () => {
  // Timber ridge pole and central uprights.
  assert.ok(tent.props.some((p) => (p.y ?? 0) >= 3.0 && p.box.w >= 10), 'ridge pole spans the tent')
  assert.ok(tent.props.filter((p) => p.shape === 'cylinder' && p.h >= 2.5 && p.box.w <= 0.14).length >= 10, 'central uprights and perimeter eaves posts are present')
  // Hanging 2700 K warm bare-bulb drop lamps + cool overcast flap daylight fill.
  const practicals = tent.props.filter((p) => p.light !== undefined)
  assert.ok(practicals.length >= 6, `expected drop lamps, upright lanterns, and cool flap fill; got ${practicals.length}`)
  assert.ok(practicals.some((p) => p.light!.color === '#ffb877' && (p.y ?? 0) >= 2.0), 'hanging 2700 K warm bare-bulb drop lamps are wired')
  assert.ok(practicals.some((p) => p.light!.color === '#b8ccdc'), 'cool overcast daylight fill at the open flap is wired')
  // Medicine table dressing: enamel washbasin, glass amber/clear bottles, folded towels, clipboard, and table lamp.
  assert.ok(pieces.joansTable.length >= 15, `expected full medicine table dressing (basin, bottles, towels, clipboard, lamp); got ${pieces.joansTable.length}`)
  assert.ok(pieces.joansTable.some((p) => p.shape === 'cylinder' && p.box.w >= 0.38), 'enamel washbasin on Joan\'s table')
  assert.ok(pieces.joansTable.filter((p) => p.shape === 'cylinder' && p.box.w <= 0.08 && (p.y ?? 0) >= 0.78).length >= 4, 'amber and clear glass medicine bottles on Joan\'s table')
  assert.ok(pieces.joansTable.some((p) => p.light !== undefined), 'practical table lamp on Joan\'s table')
  // Every practical light prop is non-solid.
  for (const l of [...practicals, ...pieces.joansTable.filter((p) => p.light !== undefined)]) {
    assert.equal(l.solid, undefined, 'practical light fixtures are non-solid')
  }
})

// #643: Aisle floor overlays (mud, puddles, duckboards, snowTracked) sit cleanly proud (>= +0.01 m) above the
// y = 0.02 plank floor top face and never share a coplanar top with each other where they overlap.
test('helpTent aisle overlays sit at least 0.01 m proud of the y = 0.02 plank floor with no coplanar Z-fighting (#643)', () => {
  const plankFloor = tent.props.find((p) => p.flat && p.texture === 'textures/wood-floor-albedo.webp' && p.box.w >= 10)!
  assert.ok(plankFloor, 'plank floor exists')
  const floorTop = (plankFloor.y ?? 0) + plankFloor.h
  assert.equal(floorTop, 0.02)

  for (const [name, list] of [
    ['mud', pieces.mud],
    ['puddles', pieces.puddles],
    ['duckboards', pieces.duckboards],
    ['snowTracked', winterPieces.snowTracked],
  ] as const) {
    assert.ok(list.length > 0, `${name} overlays exist`)
    for (const p of list) {
      const top = (p.y ?? 0) + p.h
      assert.ok(top >= floorTop + 0.01 - 1e-9, `${name} overlay top ${top.toFixed(4)} is not >= +0.01 m above floor (${floorTop})`)
    }
  }

  // Overlapping mud/puddles and mud/duckboards have distinct top heights so they never Z-fight each other.
  const mudTop = (pieces.mud[0]!.y ?? 0) + pieces.mud[0]!.h
  const puddleTop = (pieces.puddles[0]!.y ?? 0) + pieces.puddles[0]!.h
  const duckTop = (pieces.duckboards[0]!.y ?? 0) + pieces.duckboards[0]!.h
  assert.ok(Math.abs(puddleTop - mudTop) >= 0.003, 'puddles sit cleanly proud of mud')
  assert.ok(Math.abs(duckTop - mudTop) >= 0.01, 'duckboards sit cleanly proud of mud')
})

// #648: Guy-ropes anchor cleanly from the floor to eaves along the tent perimeter, and static drips read as subtle water drops.
test('helpTent guy-ropes anchor along the tent eaves/walls and drips read as subtle translucent water drops (#648)', () => {
  const guyRopes = tent.props.filter((p) => p.color === '#9b8b6c' && p.shape === 'cylinder' && p.rot !== undefined)
  assert.equal(guyRopes.length, 6, 'all 6 guy-ropes present')
  for (const r of guyRopes) {
    assert.equal(r.y ?? 0, 0, `guy-rope at (${r.box.x}, ${r.box.z}) anchors to floor (y=0), not midair`)
    assert.ok((r.y ?? 0) + r.h >= 2.5, `guy-rope reaches eaves height (${(r.y ?? 0) + r.h})`)
    assert.ok(
      Math.abs(r.box.x) >= 5.8 || Math.abs(r.box.z) >= 4.3,
      `guy-rope at (${r.box.x}, ${r.box.z}) hugs the tent perimeter wall/eaves`,
    )
  }
  for (const d of pieces.drips) {
    assert.ok(d.h <= 0.06 && d.box.w <= 0.02, `drip size (${d.box.w}x${d.h}) reads as a subtle droplet, not a solid bar`)
    assert.ok(d.opacity !== undefined && d.opacity <= 0.5, `drip opacity (${d.opacity}) is subtly translucent`)
    assert.equal(d.flat, true, 'drip casts no hard shadow')
  }
})
