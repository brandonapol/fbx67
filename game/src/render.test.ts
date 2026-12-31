import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import type { Cast } from './characters.ts'
import type { Figure, Space } from './levels.ts'
import { spaces, standAt } from './levels.ts'
import { addFigure, figureY } from './render.ts'
import { vec } from './world.ts'

const stubCast: Cast = {
  spawn: (id) => new pc.Entity(id),
  play: () => {},
  reduceMotion: () => {},
  ready: () => Promise.resolve(),
}

const testSpace: Space = {
  id: 'story',
  name: 'Deck test',
  interior: false,
  size: { w: 40, d: 40 },
  ground: '#6c665a',
  spawn: vec(0, 0),
  props: [
    // Elevated landing deck: top at y = 0.9 m.
    { box: { x: 0, z: 0, w: 4, d: 4 }, h: 0.9, color: '#8a867e', deck: true },
    // Elevated boardwalk deck with non-zero base y: top at 0.04 + 0.10 = 0.14 m.
    { box: { x: 10, z: 0, w: 2, d: 2 }, y: 0.04, h: 0.1, color: '#7a6248', deck: true },
    // Non-deck solid prop: should not elevate a figure.
    { box: { x: 20, z: 0, w: 2, d: 2 }, h: 1.0, color: '#5a5a5a', solid: true },
  ],
  figures: [],
  spots: [],
}

const fig = (id: string, x: number, z: number): Figure => ({
  id,
  cast: 'wade',
  at: vec(x, z),
  facing: 0,
  height: 1.8,
})

// #525: static figures must stand on top of any deck under them, matching standAt, and stay at y = 0 on flat ground.
test('addFigure places static figures at deck top height and at y = 0 on flat ground', () => {
  const root = new pc.Entity('root')

  const onLanding = addFigure(root, testSpace, fig('landing', 0, 0), stubCast)
  assert.equal(onLanding.getLocalPosition().y, 0.9)

  const onBoardwalk = addFigure(root, testSpace, fig('boardwalk', 10, 0), stubCast)
  assert.ok(Math.abs(onBoardwalk.getLocalPosition().y - 0.14) < 1e-9)

  const onFlat = addFigure(root, testSpace, fig('flat', -10, -10), stubCast)
  assert.equal(onFlat.getLocalPosition().y, 0)

  const overSolid = addFigure(root, testSpace, fig('solid', 20, 0), stubCast)
  assert.equal(overSolid.getLocalPosition().y, 0)
})

test('addFigure matches standAt on real spaces with decks', () => {
  const root = new pc.Entity('root')

  const porch = addFigure(root, spaces.flood, fig('porch', spaces.flood.spawn.x, spaces.flood.spawn.z), stubCast)
  const wantPorch = standAt(spaces.flood, spaces.flood.spawn)
  assert.ok(wantPorch > 0)
  assert.equal(porch.getLocalPosition().y, wantPorch)

  const labFloor = addFigure(root, spaces.eielson, fig('lab', 160, 45), stubCast)
  assert.equal(labFloor.getLocalPosition().y, 0.3)

  const outside = addFigure(root, spaces.eielson, fig('outside', 0, 0), stubCast)
  assert.equal(outside.getLocalPosition().y, 0)
})

test('figureY returns deck top for elevated figures and 0 on flat ground', () => {
  const grayBox: Figure = { id: 'bystander', at: vec(0, 0), facing: 0, coat: '#444444', skin: '#d9a982', hair: '#3a2c22', height: 1.75 }
  assert.equal(figureY(testSpace, grayBox), 0.9)
  assert.equal(figureY(testSpace, { ...grayBox, at: vec(-10, -10) }), 0)
})
