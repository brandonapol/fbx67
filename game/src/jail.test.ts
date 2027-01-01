import { existsSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { available, focus, handedOff, interact, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { jailTalk, walk } from './drive.ts'
import { present, solids, spaces } from './levels.ts'
import { BARS_X, CELL_SPAWN, LET_OUT_AT, inCell } from './jail.ts'
import { angleTo, blocked } from './world.ts'

// The drunk tank and Ashby at the desk (#118): from the first choice of every Act 1 menu up to the cell, played in the
// engine build's logic headless, and checked against the text build on the same `--choices` path.

// `node src/cli.ts --choices <TO_TANK>` ends on the cell, with Barnette at the bars.
const TO_TANK = Array.from({ length: 22 }, () => 1)
const hash = (path: readonly number[]): string => `#path=${path.join(',')}`

const textBuild = (g: Game) => replay(g.path).at(-1)!

const cell = startFrom(hash(TO_TANK), '')

const answers = menu(cell.story).options.map((o) => o.note)

const cellStand: Readonly<Record<string, readonly [number, number]>> = {
  coverEli: [-2.1, 0.2],
  blameEli: [-2.6, -2.0],
  sideCurly: [-3.4, -1.4],
}

const answer = (note: string): Game => {
  const staged = skipActiveCutscene(jailTalk(cell, 'barnette'))
  const spot = available(staged).find((s) => s.id === note)!
  const there = walk(staged, [cellStand[note]!])
  const yaw = angleTo(there.pos, spot)
  return interact({ ...there, facing: yaw, view: yaw })
}

const shown = (g: Game): readonly string[] =>
  spaces.jail.figures
    .filter((f) => present(f, g.story))
    .map((f) => f.id)
    .sort()

test('the path to the cell puts Wade in the jail, in the cell, with no menu open', () => {
  assert.equal(place(cell.story), 'cityJail')
  assert.equal(cell.space, 'jail')
  assert.equal(cell.panel, undefined)
  assert.deepEqual(cell.pos, CELL_SPAWN)
  assert.ok(inCell(cell.pos))
  assert.deepEqual(cell.story, textBuild(cell))
})

test("the jail's place id has a spawn point, clear of every solid and figure", () => {
  assert.equal(spaces.jail.place, 'cityJail')
  assert.equal(blocked(spaces.jail.spawn, solids(spaces.jail, cell.story)), false)
})

test('the cell holds Wade: he cannot walk through the bars to the desk', () => {
  const g = Array.from({ length: 300 }).reduce<Game>((acc) => tick(acc, { dir: { x: 1, z: 0 }, hold: false }, 1 / 30), cell)
  assert.ok(inCell(g.pos), `at ${g.pos.x},${g.pos.z}`)
})

test('Barnette at the bars plays a1_tank_barnette and hands off to three untimed diegetic Decision 1 cell spots', () => {
  assert.deepEqual(available(cell).map((i) => i.id), ['barnette'])
  const asked = jailTalk(cell, 'barnette')
  assert.equal(asked.panel, undefined)
  assert.equal(asked.cutscene?.id, 'a1_tank_barnette')
  const staged = skipActiveCutscene(asked)
  assert.deepEqual(available(staged).map((i) => i.id), answers, 'every decision 1 note as a physical cell spot')
})

test('decision 1 is held and not timed: ten minutes in the cell after Barnette speaks sends no note', () => {
  const staged = skipActiveCutscene(jailTalk(cell, 'barnette'))
  const waited = Array.from({ length: 30 * 600 }).reduce<Game>((acc) => tick(acc, still, 1 / 30), staged)
  assert.deepEqual(waited.path, staged.path)
  assert.deepEqual(waited.story, staged.story)
  assert.equal(waited.panel, undefined)
  assert.deepEqual(waited.pos, staged.pos)
})

answers.forEach((note) =>
  test(`${note}: Wade is let out to the desk, and the state is the text build's`, () => {
    const out = answer(note)
    assert.deepEqual(out.story, textBuild(out))
    assert.equal(out.story.barfight, note)
    assert.equal(out.space, 'jail')
    assert.equal(out.panel, undefined)
    assert.ok(!inCell(out.pos))
    assert.deepEqual(available(out).map((i) => i.id), ['ashby'])
  }),
)

test('before the answer: Barnette at the bars, Eli and Curly in the cell, no one at the desk', () => {
  assert.deepEqual(shown(cell), ['barnette', 'curly', 'eli'])
})

test("the text's variants play out from state: Eli stays when blamed, Curly claps your back when you side with him", () => {
  assert.deepEqual(shown(answer('coverEli')), ['ashby', 'barnetteDesk', 'curly', 'eliOut'])
  assert.deepEqual(shown(answer('blameEli')), ['ashby', 'barnetteDesk', 'curly', 'eli'])
  assert.deepEqual(shown(answer('sideCurly')), ['ashby', 'barnetteDesk', 'curlyOut', 'eliOut'])
  const eli = spaces.jail.figures.find((f) => f.id === 'eli')!
  assert.ok(inCell(eli.at), 'the Eli who stays is behind the bars')
  const clap = spaces.jail.figures.find((f) => f.id === 'curlyOut')!
  const out = answer('sideCurly')
  assert.ok(Math.hypot(clap.at.x - out.pos.x, clap.at.z - out.pos.z) < 1.2, "Curly is at Wade's shoulder")
})

answers.forEach((note, i) =>
  test(`${note}: Ashby at the desk plays a1_ashby_bail, then parity at the letter home`, () => {
    const desk = jailTalk(answer(note), 'ashby')
    assert.equal(desk.panel, undefined)
    assert.equal(desk.cutscene?.id, 'a1_ashby_bail')
    const letter = skipActiveCutscene(desk)
    assert.equal(place(letter.story), 'eielsonBarracks')
    assert.deepEqual(letter.path, [...TO_TANK, i + 1, 1], 'the same --choices path as the text build')
    assert.deepEqual(letter.story, textBuild(letter))
    assert.deepEqual(letter.story, startFrom(hash(letter.path), '').story)
    assert.equal(handedOff(letter), false)
    assert.equal(letter.panel?.title, menu(letter.story).title, 'the letter plays as its tactile sheet')
  }),
)

// #621: Act 1 city jail interior art pass — PBR textures on disk, roughness floors, practical lights, and dressing.
test('every jail PBR texture exists under game/public/ and meets the roughness floor', () => {
  const textures = new Set(spaces.jail.props.flatMap((p) => (p.texture ? [p.texture] : [])))
  for (const expected of [
    'textures/flood-concrete-albedo.webp',
    'textures/courthouse-granite-albedo.webp',
    'textures/wood-floor-albedo.webp',
    'textures/plank-siding-albedo.webp',
  ]) {
    assert.ok(textures.has(expected), `missing expected texture ${expected}`)
  }
  for (const tex of textures) {
    const fileUrl = new URL(`../public/${tex}`, import.meta.url)
    assert.ok(existsSync(fileUrl), `texture missing on disk: ${tex}`)
  }
  for (const p of spaces.jail.props) {
    const r = p.roughness ?? p.rough
    if (r !== undefined) assert.ok(r >= 0.35 && r <= 1, `roughness ${r} violates >= 0.35 floor`)
    if (p.metalness !== undefined) assert.ok(p.metalness >= 0 && p.metalness <= 1, `invalid metalness ${p.metalness}`)
    assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0].every(Number.isFinite), 'prop geometry must be finite')
  }
})

test('the jail carries warm practical ceiling and desk lights plus cool clerestory light', () => {
  const lights = spaces.jail.props.filter((p) => p.light !== undefined)
  assert.ok(lights.length >= 4, `expected at least 4 practical lights, got ${lights.length}`)
  for (const p of lights) {
    assert.ok(p.light!.intensity > 0 && Number.isFinite(p.light!.intensity))
    assert.ok(p.light!.range > 0 && Number.isFinite(p.light!.range))
  }
  assert.ok(lights.some((p) => p.box.x < BARS_X && (p.y ?? 0) > 2.5), 'cell ceiling practical light')
  assert.ok(lights.some((p) => p.box.x > BARS_X && (p.y ?? 0) > 2.5), 'booking ceiling practical light')
  assert.ok(lights.some((p) => p.box.x > 3.5 && (p.y ?? 0) > 1.0 && (p.y ?? 0) < 1.6), 'booking desk lamp light')
  assert.ok(lights.some((p) => p.box.x < -4.5 && (p.y ?? 0) > 2.0), 'west clerestory window light')
})

test('cell and booking dressing props are present without blocking spawns or spots', () => {
  const props = spaces.jail.props
  // Concrete floor slab, metallic iron bars, cell radiator riser, booking desk, filing cabinet, bulletin board, key rack, corridor door.
  assert.ok(props.some((p) => p.flat && p.texture === 'textures/flood-concrete-albedo.webp'), 'concrete floor slab')
  assert.ok(props.some((p) => p.box.x === BARS_X && p.metalness === 0.55 && p.roughness === 0.42), 'metallic iron bars')
  assert.ok(props.some((p) => p.box.x < BARS_X && p.shape === 'cylinder' && p.h > 2.5), 'radiator vertical riser pipe')
  assert.ok(props.some((p) => p.box.x > 4 && p.box.z < -3 && p.solid && (p.metalness ?? 0) > 0), 'steel filing cabinet')
  assert.ok(props.some((p) => p.box.x > BARS_X && p.box.z < -3.7 && p.texture === 'textures/wood-floor-albedo.webp'), 'wall-mounted wooden key rack')
  assert.ok(props.some((p) => Math.abs(p.box.x - 0.6) < 0.05 && p.box.z > 3.7 && (p.y ?? 0) > 2.1), 'corridor door transom')

  const roomSolids = solids(spaces.jail)
  assert.equal(blocked(CELL_SPAWN, roomSolids), false, 'CELL_SPAWN must remain clear')
  assert.equal(blocked(LET_OUT_AT, roomSolids), false, 'LET_OUT_AT must remain clear')
  for (const [id, [x, z]] of Object.entries(cellStand)) {
    assert.equal(blocked({ x, z }, roomSolids), false, `cell stand point for ${id} must remain clear`)
  }
})
