import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import type { State } from '../../text-game/src/types.ts'
import { initialState } from '../../text-game/src/state.ts'
import { slots } from './ambient.ts'
import { BOOTH_AT, PAN_SPAWN } from './bushStrip.ts'
import { walk } from './drive.ts'
import { JUKEBOX_SPOT } from './jukebox.ts'
import { office } from './landoffice.ts'
import { solids, spaces } from './levels.ts'
import { press, start } from './prologue.ts'
import { CARD_TABLE, JUKEBOX, ORDER_STOOL, dressing, doingAt, patrons, pieces } from './silverPan.ts'
import { poses } from './ambient.ts'
import { blocked, distance, hits, vec } from './world.ts'

const at = (scene: string): State => ({ ...initialState, scene: scene as State['scene'] })
const barNight = at('p_bar')
const seeds = Array.from({ length: 24 }, (_, i) => i + 1)
const solid = spaces.bar.props.filter((p) => p.solid).map((p) => p.box)

test('the bar is dressed with everything on the list', () => {
  const list = [
    'bar', 'brassRail', 'backBar', 'mirror', 'bottles', 'till', 'goldPans', 'mooseRack', 'photos', 'neon', 'tinSigns',
    'jukebox', 'poolTable', 'hangingLamp', 'cardTable', 'dartboard', 'oilStove', 'coatHooks', 'payPhone', 'floor', 'windows',
  ]
  for (const id of list) assert.ok(pieces[id]?.length, `${id} is in the room`)
  assert.ok(pieces.neon.every((p) => p.glow) && pieces.windows.some((p) => p.glow), 'the neon and the windows give light')
  for (const p of dressing) {
    const { w, d } = spaces.bar.size
    assert.ok(Math.abs(p.box.x) <= w / 2 && Math.abs(p.box.z) <= d / 2, `inside the room at ${p.box.x}, ${p.box.z}`)
    assert.ok(p.h >= 0.02, 'tall enough to be drawn')
  }
})

test('the dressing leaves every standing place clear: the door, Hank, Wade, Curly, the stool, the jukebox, the cards', () => {
  // Where the drive and the bar's interactions stand Owen: the spawn, Hank, the talk at Wade's table, the stool, the
  // jukebox, the card table, the door.
  const clear = [spaces.bar.spawn, vec(-1.5, -2.2), vec(1.6, 3.2), ORDER_STOOL, vec(4.6, -1.4), vec(-3.2, 3.0), vec(0, 4.2)]
  for (const p of clear) assert.deepEqual(solid.filter((b) => hits(p, b)), [], `${p.x}, ${p.z}`)
})

test('every slot in the bar is clear of the dressing', () => {
  for (const s of slots.filter((sl) => sl.space === 'bar')) assert.deepEqual(solid.filter((b) => hits(s.at, b, 0.3)), [], s.id)
})

test('at 11 pm the bar holds 10 to 15 people, each doing something, for any seed', () => {
  for (const seed of seeds) {
    const placed = patrons(barNight, seed)
    const all = placed.length + spaces.bar.figures.length
    assert.ok(all >= 10 && all <= 15, `${all} people with seed ${seed}`)
    const doing = poses(barNight, seed, 0).filter((p) => p.space === 'bar').map((p) => [p.who, doingAt(p.slot)] as const)
    const count = (d: string) => doing.filter(([, x]) => x === d).length
    assert.equal(count('pool'), 2, 'two playing pool')
    assert.equal(count('booth'), 2, 'two in the booth')
    assert.equal(count('jukebox'), 1, 'an airman at the jukebox')
    assert.equal(count('tending'), 1, 'the second bartender at the taps')
    assert.ok(count('cards') >= 2, 'a card game')
    assert.deepEqual(doing.filter(([, x]) => x === 'asleep').map(([w]) => w), ['miner'], 'the old-timer asleep at the end of the bar')
  }
})

test('the card game is at the card table, and the patrons look like themselves', () => {
  const players = poses(barNight, 1, 0).filter((p) => doingAt(p.slot) === 'cards')
  for (const p of players) assert.ok(Math.hypot(p.at.x - CARD_TABLE.x, p.at.z - CARD_TABLE.z) < 1.2, p.who)
  const figs = patrons(barNight, 1)
  assert.equal(new Set(figs.map((f) => `${f.coat}${f.hair}`)).size, figs.length, 'no two patrons dressed alike')
  assert.deepEqual(patrons(at('p_camp'), 1), [], 'nobody from the bar at the camp')
})

const hsvSaturation = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max
}

test('every textured prop in the Silver Pan and land office points to an existing asset in game/public/', () => {
  const textured = [...dressing, ...office.props].filter((p) => p.texture !== undefined)
  assert.ok(textured.length >= 12, `expected textured photos, tin signs, wood & linoleum floors, and plats; got ${textured.length}`)
  const barTextures = new Set(dressing.map((p) => p.texture).filter((t): t is string => t !== undefined))
  for (const expected of [
    'textures/silver-pan-dredge.webp',
    'textures/silver-pan-riverboat.webp',
    'textures/silver-pan-tin-sign.webp',
    'textures/wood-floor-albedo.webp',
    'textures/flooded-linoleum-albedo.webp',
  ]) {
    assert.ok(barTextures.has(expected), `Silver Pan references ${expected}`)
  }
  for (const p of textured) {
    const file = new URL(`../public/${p.texture}`, import.meta.url)
    assert.ok(existsSync(file), `missing texture ${p.texture}`)
  }
})

// Regression (#544): Prologue bar, Act 1 pan, and Act 2 steak all share the Silver Pan's dressing, with the jukebox
// sitting cleanly against the east wall (no emissive window slab clipping behind it) and clear spawn/walk paths.
test('bar, pan, and steak all share the Silver Pan dressing without duplicating it or clipping an east window slab', () => {
  const jukeboxCabinet = pieces.jukebox.find((p) => p.solid)!
  assert.ok(distance(jukeboxCabinet.box, JUKEBOX_SPOT) < 0.1, 'solid jukebox cabinet sits at JUKEBOX_SPOT')

  for (const id of ['bar', 'pan', 'steak'] as const) {
    const space = spaces[id]
    for (const key of ['stools', 'backBar', 'mirror', 'bottles', 'goldPans', 'booth', 'poolTable', 'jukebox'] as const) {
      for (const prop of pieces[key]) {
        assert.equal(space.props.filter((p) => p === prop).length, 1, `${id} includes ${key} once`)
      }
    }
    for (const prop of dressing) {
      assert.ok(space.props.includes(prop), `${id} includes every Silver Pan dressing prop`)
    }
    const eastWindow = space.props.filter((p) => p.glow && p.box.x > 5.5 && Math.abs(p.box.z - JUKEBOX.z) < 1.5)
    assert.deepEqual(eastWindow, [], `${id} has no glowing east window slab clipping behind the jukebox`)
    assert.equal(blocked(space.spawn, solids(space)), false, `${id} spawn is clear of solids`)
  }

  // The card table stands under pieces.cardTable in steak too so the cards do not float.
  assert.ok(
    spaces.steak.props.some((p) => p.solid && p.box.x === CARD_TABLE.x && p.box.z === CARD_TABLE.z && p.h === 0.8),
    'steak has the card table under the playing cards',
  )
})

test('walk paths stay clear in bar (Wade/Curly, Hank, jukebox, door) and steak (Curly booth)', () => {
  const inBar = press(start(), 'close')
  assert.doesNotThrow(() => walk(inBar, [[1.6, 3.2]]), 'bar spawn to Wade/Curly')
  assert.doesNotThrow(() => walk(inBar, [[-1.5, -2.2]]), 'bar spawn to Hank')
  assert.doesNotThrow(() => walk(inBar, [[4.6, -2.2], [4.6, -1.4]]), 'bar spawn to jukebox')
  assert.doesNotThrow(() => walk(inBar, [[3.6, 4.2], [0, 3.9]]), 'bar spawn to southeast corner beside booth and back')
  assert.doesNotThrow(() => walk(inBar, [[0, 4.2]]), 'bar spawn to front door')

  const steakSolids = solids(spaces.steak)
  assert.equal(blocked(PAN_SPAWN, steakSolids), false, 'steak spawn clear')
  assert.equal(blocked(vec(1.6, 0.8), steakSolids), false, 'standing spot by Curly booth clear')
  // Curly's Act 2 booth does not collide with any solid dressing prop.
  const dressingSolids = dressing.filter((p) => p.solid).map((p) => p.box)
  assert.deepEqual(dressingSolids.filter((b) => hits(BOOTH_AT, b, 0.8)), [], 'Curly booth clear of dressing solids')
})

test('practical lamps and smoke shafts are present, non-solid, and within art-direction bounds', () => {
  const lit = dressing.filter((p) => p.light !== undefined)
  assert.ok(lit.length >= 5, `expected pool/bar/table pendants and jukebox glow; got ${lit.length}`)
  for (const p of lit) {
    assert.ok(!p.solid, 'practical lamp emitters are non-solid')
    assert.ok(p.light!.intensity > 0 && p.light!.intensity <= 1.5, `moderate lamp intensity (${p.light!.intensity})`)
    assert.ok(p.light!.range >= 3 && p.light!.range <= 8, `localized lamp range (${p.light!.range})`)
  }
  assert.ok(pieces.pendantLamps?.length, 'pendant lamps over bar and tables')
  assert.ok(pieces.smokeShafts?.length && pieces.smokeShafts.length >= 4, 'smoke shafts descend from pendants')
  for (const s of pieces.smokeShafts) {
    assert.ok(!s.solid, 'smoke shafts are non-solid')
    assert.equal(s.additive, true, 'smoke shafts use additive blending')
    assert.ok(s.opacity !== undefined && s.opacity > 0 && s.opacity <= 0.15, `subtle shaft opacity (${s.opacity})`)
  }
})

test('Silver Pan PBR surfaces hold the >= 0.35 roughness floor and < 70% HSV saturation', () => {
  assert.ok(pieces.wainscoting?.length, 'wainscoting lines the lower walls')
  assert.ok(pieces.wainscoting.every((p) => !p.solid), 'wainscoting is non-solid')
  for (const id of ['bar', 'wainscoting', 'booth', 'floor', 'tinSigns'] as const) {
    for (const p of pieces[id]) {
      assert.ok(p.roughness !== undefined && p.roughness >= 0.35, `${id} roughness >= 0.35 (got ${p.roughness})`)
    }
  }
  for (const p of dressing) {
    if (p.roughness !== undefined) assert.ok(p.roughness >= 0.35 && p.roughness <= 1, `roughness in [0.35, 1]: ${p.roughness}`)
    const sat = hsvSaturation(p.color)
    assert.ok(sat < 0.7, `color ${p.color} saturation ${(sat * 100).toFixed(1)}% must be < 70%`)
  }
})
