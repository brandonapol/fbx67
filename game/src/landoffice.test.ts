import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { CIGARETTE, available, canLight, focus, interact, press, shows, skipActiveCutscene, start } from './prologue.ts'
import { startFrom } from './start.ts'
import { hold, officeReach, officeStands, walk } from './drive.ts'
import { solids, spaces } from './levels.ts'
import { spaceFor } from './router.ts'
import { DOOR, LUCY_AT, LUCY_REACH, NORTH, PILE_AT, RISE, SPAWN, STAIR_FOOT_Z, STAIR_X, STEPS, TREAD, WATER, handrail, holdsLedger, pieces, railPosts, takesIt } from './landoffice.ts'
import type { Vec } from './world.ts'
import { RADIUS, angleTo, blocked, distance, hits, vec } from './world.ts'
import { engineSenders, walk as walkStory } from './notesRatchet.ts'
import { lighting } from './lighting.ts'

// The land office (#116): Wade comes in behind Eli, carries wet ledgers for Lucy, maybe lights a cigarette she puts
// out, and answers her ask about Owen's aerial photographs. Played headless in the engine build's logic and checked
// against the text build on the same `--choices` path.

// `node src/cli.ts --choices <TO_LUCY>` ends on the land office, with Lucy's ask.
const TO_LUCY = Array.from({ length: 18 }, () => 1)
const hash = (path: readonly number[]): string => `#path=${path.join(',')}`

const textBuild = (g: Game) => replay(g.path).at(-1)!

const office = startFrom(hash(TO_LUCY), '')

const notes = menu(office.story).options.map((o) => o.note)

const ids = (g: Game): readonly string[] => available(g).map((i) => i.id).sort()

const lit = hold(office)

test('the path to the land office puts Wade inside its door, in the water, with no menu open', () => {
  assert.equal(place(office.story), 'landOffice')
  assert.equal(office.space, 'office')
  assert.equal(office.panel, undefined)
  assert.deepEqual(office.pos, SPAWN)
  assert.deepEqual(office.story, textBuild(office))
})

test("the land office's place id has a spawn point clear of every solid, and opens from the story's place, not a scene id", () => {
  assert.equal(spaces.office.place, 'landOffice')
  assert.equal(spaceFor('Act 1: Flood', 'landOffice'), 'office')
  assert.equal(spaceFor('Prologue', 'landOffice'), undefined, 'locked to Owen in the prologue')
  assert.equal(blocked(spaces.office.spawn, solids(spaces.office)), false)
  const laughed = startFrom(hash([...TO_LUCY.slice(0, 16), 2, 1]), '')
  assert.equal(laughed.space, 'office', 'the other way in, past Joan laughing, lands in the same room')
})

test('Lucy at the foot of the stair plays a1_lucy_office and hands off to offerPhotos and noIdea diegetically', () => {
  assert.deepEqual(ids(office), ['ledgers', 'lucy'])
  const cut = officeReach(office, 'lucy')
  assert.equal(cut.panel, undefined)
  assert.equal(cut.cutscene?.id, 'a1_lucy_office')
  assert.deepEqual(cut.story, office.story)
  const staged = skipActiveCutscene(cut)
  assert.deepEqual(ids(staged), ['noIdea', 'offerPhotos'])
})

test('carrying ledgers: one off the pile, handed up to Lucy, and she talks again once his hands are empty', () => {
  const carrying = officeReach(office, 'ledgers')
  assert.equal(carrying.carrying, 'ledger')
  assert.deepEqual(ids(carrying), ['handLedger'], 'nothing else while his hands are full')
  const handed = officeReach(carrying, 'lucy')
  assert.equal(handed.carrying, undefined)
  assert.equal(handed.panel, undefined)
  assert.deepEqual(ids(handed), ['ledgers', 'lucy'])
  const again = officeReach(officeReach(handed, 'ledgers'), 'lucy')
  assert.equal(again.carrying, undefined)
  assert.deepEqual(again.story, office.story, 'the ledgers change nothing the story keeps')
  assert.deepEqual(again.path, office.path)
  assert.equal(interact(again).cutscene?.id, 'a1_lucy_office')
})

test('smoking is a held action: holding interact with nothing in front of Wade lights one', () => {
  assert.equal(focus(office), undefined)
  assert.ok(canLight(office))
  assert.equal(interact(office).holding?.id, CIGARETTE)
  assert.equal(lit.lit, true)
  assert.deepEqual(lit.story, office.story)
  assert.equal(canLight(lit), false, 'one at a time')
  assert.equal(canLight(press(start(), 'close')), false, 'Owen does not smoke')
})

test('if Wade lit one, Lucy takes it out of his mouth and drops it in the water as he comes up to her', () => {
  const near = walk(lit, [[2.6, -2.4]])
  assert.ok(!takesIt(near.pos))
  assert.equal(near.lit, true, 'not until he is near her')
  const there = walk(near, [[3.4, -2.4]])
  assert.equal(there.lit, undefined)
  assert.equal(there.doused, true)
  assert.ok(shows(there, 'doused'), 'the cigarette in the puddle is drawn')
  assert.deepEqual(there.story, office.story)
})

test('if he did not, there is no cigarette in the water', () => {
  const there = officeReach(office, 'lucy')
  assert.equal(there.doused, undefined)
  assert.ok(!shows(there, 'doused'))
})

const smoked = officeReach(lit, 'lucy')

notes.forEach((note, i) =>
  [
    ['without a cigarette', skipActiveCutscene(officeReach(office, 'lucy'))],
    ['with one', skipActiveCutscene(smoked)],
  ].forEach(([how, asked]) =>
    test(`${note}, ${how}: parity with the text build at Saturday at the Silver Pan`, () => {
      const g = asked as Game
      assert.ok(distance(g.pos, spaces.office.figures.find((f) => f.id === 'lucy')!.at) < 1.6)
      const spot = available(g).find((s) => s.id === note)!
      const yaw = angleTo(g.pos, spot)
      const next = interact({ ...g, facing: yaw, view: yaw })
      assert.deepEqual(next.path, [...TO_LUCY, i + 1], 'the same --choices path as the text build')
      assert.deepEqual(next.story, textBuild(next))
      assert.deepEqual(next.story, startFrom(hash(next.path), '').story)
      assert.equal(next.space, 'pan', 'on to the Silver Pan')
      assert.equal(next.panel, undefined, 'on his stool, with Hank across the bar to listen to')
    }),
  ),
)

test("the engine sends both of Lucy's notes from Lucy", () => {
  const sent = engineSenders(walkStory()).filter((s) => s.space === 'office')
  assert.deepEqual([...new Set(sent.map((s) => `${s.key}@${s.spot}`))].sort(), ['a1_lucy:noIdea@lucy', 'a1_lucy:offerPhotos@lucy'])
})

test('no rain falls inside the land office in the flood: it is lit as an interior', () => {
  ;(['clear', 'dusk', 'night'] as const).forEach((w) => assert.equal(lighting('office', 'flood', w).rain, false, w))
  assert.ok(lighting('office', 'flood', 'clear').lamp, 'the window light off Second')
})

// The dressing (#174): wet ledgers, a 1967 government office after the water, at the art guide's interior density.
const room = spaces.office

test('the office is dressed with everything on the list, inside its walls, at 1.5 props a square meter', () => {
  const list = [
    'sandbags', 'bench', 'rug', 'ashStand', 'chairs', 'coatTree', 'mapCase', 'radiator', 'bulletin', 'clock', 'plats', 'cooler',
    'flags', 'extinguisher', 'mop', 'floating', 'waterline', 'wainscoting', 'counterRail', 'counter', 'shelfLedgers', 'silt',
    'clerkDesk', 'secondDesk', 'platTable', 'cabinets', 'safe', 'dryingLine', 'southWall', 'boxes', 'lights', 'fan', 'carried', 'boots',
  ]
  assert.deepEqual(Object.keys(pieces).sort(), [...list].sort())
  for (const id of list) assert.ok(pieces[id]?.length, `${id} is in the office`)
  const dressing = Object.values(pieces).flat()
  for (const p of dressing) assert.ok(room.props.includes(p), 'every piece is drawn')
  const { w, d } = room.size
  for (const p of dressing) {
    assert.ok(Math.abs(p.box.x) + p.box.w / 2 <= w / 2 - 0.15 && Math.abs(p.box.z) + p.box.d / 2 <= d / 2 - 0.15, `inside the walls at ${p.box.x}, ${p.box.z}`)
    assert.ok([p.box.w, p.box.d, p.h].every((n) => Number.isFinite(n) && n > 0), 'a size to draw')
  }
  // docs/art/README.md#density: a prop is its own mesh at least about 15 cm in its largest dimension; flat decals
  // (the water, the papers on it, the high-water line) do not count.
  const counted = room.props.filter((p) => !p.flat && !p.while && Math.max(p.box.w, p.box.d, p.h) >= 0.15).length
  assert.ok(counted >= 1.5 * w * d, `${counted} props on ${w * d} square meters`)
})

// Every way Wade walks in the office: in at the door; to the ledger pile and to Lucy at the stair, as officeReach
// walks them; the smoke run's straight walk at Lucy, stopping inside her reach (game/smoke/act1Plan.ts); the
// cigarette walk; and the ways levels.test.ts walks into the pile and the side of the stair.
const smokeStop = vec(LUCY_AT.x + (SPAWN.x - LUCY_AT.x) * ((LUCY_REACH * 0.8) / distance(SPAWN, LUCY_AT)), LUCY_AT.z + (SPAWN.z - LUCY_AT.z) * ((LUCY_REACH * 0.8) / distance(SPAWN, LUCY_AT)))
const DOOR_AT = vec(0, -4.6)
const lanes: readonly (readonly [Vec, Vec])[] = [
  [DOOR_AT, SPAWN],
  [SPAWN, officeStands.ledgers],
  [SPAWN, officeStands.lucy],
  [officeStands.ledgers, officeStands.lucy],
  [officeStands.lucy, DOOR_AT],
  [SPAWN, smokeStop],
  [SPAWN, vec(2.6, -2.4)],
  [officeStands.ledgers, vec(-3.5, -3.0)],
  [SPAWN, vec(3.0, -1.0)],
  [vec(3.0, -1.0), vec(3.0, 0.5)],
  [vec(3.0, 0.5), vec(STAIR_X - 1.05, 0.5)],
]
const along = ([a, b]: readonly [Vec, Vec]): readonly Vec[] =>
  Array.from({ length: 41 }, (_, i) => vec(a.x + ((b.x - a.x) * i) / 40, a.z + ((b.z - a.z) * i) / 40))

test('the dressing leaves every way Wade walks clear: nothing standing in his path', () => {
  const standing = Object.values(pieces).flat().filter((p) => !p.flat && (p.y ?? 0) < 1.9 && p.h > 0.03)
  for (const lane of lanes)
    for (const at of along(lane)) assert.deepEqual(standing.filter((p) => hits(at, p.box)).map((p) => p.box), [], `${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
})

test('collision: the furniture is solid, and Wade still walks to the ledgers, the door and the stair', () => {
  const solid = solids(room)
  assert.ok(Object.values(pieces).flat().filter((p) => p.solid).length >= 10, 'the bench, cabinets, desks, safe and table stop him')
  for (const lane of lanes) for (const at of along(lane)) assert.equal(blocked(at, solid), false, `${at.x.toFixed(2)}, ${at.z.toFixed(2)}`)
  const atPile = walk(office, [[officeStands.ledgers.x, officeStands.ledgers.z]])
  assert.ok(distance(atPile.pos, officeStands.ledgers) < 0.2, 'reaches the ledgers')
  assert.ok(distance(atPile.pos, PILE_AT) < 1.5)
  const atDoor = walk(atPile, [[DOOR_AT.x, DOOR_AT.z]])
  assert.ok(distance(atDoor.pos, DOOR_AT) < 0.2, 'back to the door')
  const atStair = walk(atDoor, [[officeStands.lucy.x, officeStands.lucy.z]])
  assert.ok(distance(atStair.pos, officeStands.lucy) < 0.2, 'and to the foot of the stair')
  assert.equal(officeReach(officeReach(office, 'ledgers'), 'lucy').carrying, undefined, 'the ledger still goes up to Lucy')
  // Nothing solid stands on Lucy or Eli.
  for (const f of room.figures) assert.deepEqual(room.props.filter((p) => p.solid && hits(f.at, p.box, RADIUS / 2)).map((p) => p.box), [], f.id)
})

const luma = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
}

test('every texture referenced by the land office exists under game/public/ and covers plats, survey photos, floors, wainscot siding, and silt trim', () => {
  const textured = room.props.filter((p) => p.texture !== undefined)
  const paths = new Set(textured.map((p) => p.texture!))
  for (const expected of [
    'textures/land-office-plat.webp',
    'textures/land-office-survey-photo.webp',
    'textures/flooded-linoleum-albedo.webp',
    'textures/wood-floor-albedo.webp',
    'textures/plank-siding-albedo.webp',
    'textures/flood-concrete-albedo.webp',
  ]) {
    assert.ok(paths.has(expected), `expected ${expected} to be wired in landoffice.ts`)
  }
  for (const p of textured) {
    const file = new URL(`../public/${p.texture}`, import.meta.url)
    assert.ok(existsSync(file), `missing texture ${p.texture}`)
  }
  for (const p of room.props) {
    if (p.roughness !== undefined) assert.ok(p.roughness >= 0.35, `roughness floor violated (${p.roughness}) at ${p.box.x}, ${p.box.z}`)
    if (p.rough !== undefined) assert.ok(p.rough >= 0.35, `rough floor violated (${p.rough}) at ${p.box.x}, ${p.box.z}`)
    assert.ok(luma(p.color) >= 16, `Rec.709 luma floor violated (${p.color}) at ${p.box.x}, ${p.box.z}`)
  }
})

test('land office art pass (#469): wainscoting, counter railing, brass-pull filing cabinets, drafting table, plat map, and survey photos are present', () => {
  assert.ok(pieces.wainscoting.some((p) => p.texture === 'textures/plank-siding-albedo.webp'), 'wainscot paneling uses plank-siding albedo')
  assert.ok(pieces.counterRail.length >= 9, 'wooden counter railing posts, rail, and kickplate are present')
  assert.ok(pieces.cabinets.some((p) => p.solid), 'heavy olive/steel filing cabinets are solid')
  assert.ok(pieces.cabinets.filter((p) => (p.metalness ?? 0) >= 0.7).length >= 12, 'filing cabinets have brass label holders and pulls')
  assert.ok(pieces.platTable.some((p) => p.solid && p.texture === 'textures/wood-floor-albedo.webp'), 'wide wooden drafting/plat table is textured and solid')
  assert.ok(pieces.platTable.some((p) => p.texture === 'textures/land-office-plat.webp'), 'plat map is pinned flat on the drafting table')
  assert.ok(pieces.southWall.some((p) => p.texture === 'textures/land-office-survey-photo.webp'), 'framed survey photos hang on the south wall')
})

test('practical warm desk lamps illuminate Lucy\'s desk, the plat table, and the counter without adding solid collision', () => {
  const lamps = room.props.filter((p) => p.light !== undefined)
  assert.ok(lamps.length >= 3, `expected at least 3 practical lamps (counter, Lucy's desk, plat table); got ${lamps.length}`)
  for (const l of lamps) {
    assert.equal(l.solid, undefined, 'practical lamps are non-solid')
    assert.equal(l.glow, true, 'practical lamps have visible emissive sources')
    assert.ok(l.light!.intensity > 0 && l.light!.range > 0, 'practical lamp light has positive intensity and range')
  }
  assert.ok(pieces.clerkDesk.some((p) => p.light !== undefined), "Lucy's desk has a warm practical lamp")
  assert.ok(pieces.platTable.some((p) => p.light !== undefined), 'the plat table has a warm practical lamp')
  assert.ok(pieces.counter.some((p) => p.light !== undefined), 'the counter kerosene lamp casts a warm pool')
})

// #550: the rail was a flat beam hanging in the air over the middle of the stair.
test('the handrail slopes from the bottom tread to the landing, on posts that stand on the stair', () => {
  const run = Math.tan(handrail.pitch!)
  assert.ok(Math.abs(run - RISE / TREAD) < 1e-9, 'the stair\u2019s own slope')
  const railY = (z: number): number => handrail.y! + handrail.h / 2 + (z - handrail.box.z) * run
  const [foot, head] = [handrail.box.z - handrail.box.d / 2, handrail.box.z + handrail.box.d / 2]
  const top = STAIR_FOOT_Z + TREAD * STEPS
  assert.ok(foot >= STAIR_FOOT_Z && foot < STAIR_FOOT_Z + TREAD, 'starts over the bottom tread')
  assert.ok(head >= top && head < top + 0.2, 'ends at the landing')
  assert.ok(railY(foot) - RISE > 0.7 && railY(foot) - RISE < 1.1, 'hand height at the foot')
  assert.ok(railY(head) - (RISE * STEPS + 0.15) > 0.7 && railY(head) - (RISE * STEPS + 0.15) < 1.1, 'and at the landing')
  assert.equal(railPosts.length, STEPS + 1, 'a post on every tread and one on the landing')
  for (const p of railPosts) {
    const tread = Math.floor((p.box.z - STAIR_FOOT_Z) / TREAD)
    assert.ok(Math.abs(p.y! - (tread < STEPS ? RISE * (tread + 1) : RISE * STEPS + 0.15)) < 1e-9, `stands on tread ${tread}`)
    assert.ok(Math.abs(p.y! + p.h - railY(p.box.z)) < 1e-9, 'and meets the rail')
  }
  assert.ok([handrail, ...railPosts].every((p) => room.props.includes(p)), 'all of it drawn')
})

test('the handrail keeps to the open edge and leaves the stair clear to walk', () => {
  const edge = STAIR_X - 0.6
  for (const p of [handrail, ...railPosts]) {
    assert.ok(p.box.x - p.box.w / 2 >= edge - 0.01 && p.box.x + p.box.w / 2 <= edge + 0.1, 'within 10 cm of the edge')
    assert.equal(p.solid, undefined)
    for (const lane of lanes) for (const at of along(lane)) assert.equal(hits(at, p.box), false)
  }
})

test('the ledger is in his hands from the pile until Lucy has it', () => {
  assert.equal(holdsLedger(office), false)
  const carrying = officeReach(office, 'ledgers')
  assert.equal(holdsLedger(carrying), true)
  assert.equal(holdsLedger(officeReach(carrying, 'lucy')), false)
  assert.equal(holdsLedger({ space: 'jail', carrying: 'ledger' }), false)
})

// #643: Mop buckets stand cleanly proud of WATER (0.30) without Z-fighting submerged, and the north waterline strip
// breaks cleanly across the front doorway (x = -DOOR/2..DOOR/2) in both office and records.
test('office mop buckets rise cleanly above WATER and north waterline breaks cleanly across the front doorway (#643)', () => {
  for (const p of pieces.mop) {
    const top = (p.y ?? 0) + p.h
    assert.ok(top > WATER + 0.05, `mop piece at (${p.box.x}, ${p.box.z}) top ${top} must sit cleanly proud of WATER (${WATER})`)
  }
  const northWaterline = pieces.waterline.filter((p) => Math.abs(p.box.z - NORTH) < 0.05)
  assert.ok(northWaterline.length >= 4, 'north waterline and silt strips are split on both sides of the doorway')
  const doorHalf = DOOR / 2
  for (const p of northWaterline) {
    const x0 = p.box.x - p.box.w / 2
    const x1 = p.box.x + p.box.w / 2
    assert.ok(x1 <= -doorHalf + 1e-6 || x0 >= doorHalf - 1e-6, `north waterline strip x=${x0}..${x1} bisects the front doorway (-${doorHalf}..${doorHalf})`)
  }
})
