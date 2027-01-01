import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import type { Cast } from './characters.ts'
import type { Figure, Space } from './levels.ts'
import { spaces, standAt } from './levels.ts'
import {
  EXHAUST_PUFFS,
  RAIN_STYLE,
  addFigure,
  addProp,
  createRainMaterial,
  exhaustAt,
  exhaustSourcesFor,
  figureY,
  initRainDrops,
  stepRainDrop,
} from './render.ts'
import { CRUISER_EXHAUST, cruiser } from './officerStop.ts'
import { PLANE_EXHAUST, winter as winterProps } from './owensCamp.ts'
import { RISE, TREAD, handrail } from './landoffice.ts'
import { headless } from './headless.ts'
import { vec } from './world.ts'

const { app, device } = headless()
after(() => app.destroy())

const stubCast: Cast = {
  spawn: (id) => new pc.Entity(id),
  play: () => {},
  reduceMotion: () => {},
  evictUnusedRigs: () => {},
  ready: () => Promise.resolve(),
  worn: (id) => id,
  dress: () => {},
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

  const onLanding = addFigure(root, testSpace, fig('landing', 0, 0), stubCast, device)
  assert.equal(onLanding.getLocalPosition().y, 0.9)

  const onBoardwalk = addFigure(root, testSpace, fig('boardwalk', 10, 0), stubCast, device)
  assert.ok(Math.abs(onBoardwalk.getLocalPosition().y - 0.14) < 1e-9)

  const onFlat = addFigure(root, testSpace, fig('flat', -10, -10), stubCast, device)
  assert.equal(onFlat.getLocalPosition().y, 0)

  const overSolid = addFigure(root, testSpace, fig('solid', 20, 0), stubCast, device)
  assert.equal(overSolid.getLocalPosition().y, 0)
})

test('addFigure matches standAt on real spaces with decks', () => {
  const root = new pc.Entity('root')

  const porch = addFigure(root, spaces.flood, fig('porch', spaces.flood.spawn.x, spaces.flood.spawn.z), stubCast, device)
  const wantPorch = standAt(spaces.flood, spaces.flood.spawn)
  assert.ok(wantPorch > 0)
  assert.equal(porch.getLocalPosition().y, wantPorch)

  const labFloor = addFigure(root, spaces.eielson, fig('lab', 160, 45), stubCast, device)
  assert.equal(labFloor.getLocalPosition().y, 0.3)

  const outside = addFigure(root, spaces.eielson, fig('outside', 0, 0), stubCast, device)
  assert.equal(outside.getLocalPosition().y, 0)
})

test('figureY returns deck top for elevated figures and 0 on flat ground', () => {
  const grayBox: Figure = { id: 'bystander', at: vec(0, 0), facing: 0, coat: '#444444', skin: '#d9a982', hair: '#3a2c22', height: 1.75 }
  assert.equal(figureY(testSpace, grayBox), 0.9)
  assert.equal(figureY(testSpace, { ...grayBox, at: vec(-10, -10) }), 0)
})

// #547: flood rain renders as slender, low-opacity, wind-angled translucent streaks and respects reduced motion.
test('rain material is slender and translucent, and rain drops slant with wind while freezing under reduced motion', () => {
  const mat = createRainMaterial()
  assert.ok(mat.opacity > 0 && mat.opacity <= 0.35, `rain opacity ${mat.opacity} should be low-opacity translucent`)
  assert.equal(mat.blendType, pc.BLEND_NORMAL)
  assert.equal(mat.depthWrite, false)
  assert.equal(mat.cull, pc.CULLFACE_NONE)
  assert.ok(RAIN_STYLE.width < 0.02, `rain streak width ${RAIN_STYLE.width} should be slimmer than 0.02 m sticks`)
  assert.ok(RAIN_STYLE.tiltDeg > 0 && Math.abs(RAIN_STYLE.windX) > 0, 'rain streaks should slant with wind')
  mat.destroy()

  const drops = initRainDrops(10)
  assert.equal(drops.length, 10)
  const d0 = drops[0]!
  const moved = stepRainDrop(d0, 0.1, false)
  assert.notEqual(moved.y, d0.y, 'rain drops fall when motion is enabled')
  assert.notEqual(moved.x, d0.x, 'rain drops drift laterally with wind when motion is enabled')

  const frozen = stepRainDrop(d0, 0.5, true)
  assert.deepEqual(frozen, d0, 'rain drops hold steady under reduced motion')
})

// #547: static white cylinder exhaust props are removed in favor of layered rising translucent exhaust plumes.
test('cruiser and winter plane replace static exhaust cylinders with layered rising translucent plumes honoring reduced motion', () => {
  const staticExhaust = (props: readonly { color: string; shape?: string }[]) =>
    props.filter((p) => p.color === '#e4e8ea' && p.shape === 'cylinder')
  assert.equal(staticExhaust(cruiser).length, 0, 'cruiser no longer uses a static white exhaust cylinder')
  assert.equal(staticExhaust(winterProps).length, 0, 'winter plane no longer uses a static white exhaust cylinder')

  assert.deepEqual(exhaustSourcesFor('street'), [CRUISER_EXHAUST])
  assert.deepEqual(exhaustSourcesFor('owensCamp'), [PLANE_EXHAUST])
  assert.deepEqual(exhaustSourcesFor('bar'), [])

  for (const src of [CRUISER_EXHAUST, PLANE_EXHAUST]) {
    const t0 = exhaustAt(src, 0, false)
    const t1 = exhaustAt(src, 0.6, false)
    assert.equal(t0.length, EXHAUST_PUFFS)
    assert.ok(t0.every((p) => p.alpha >= 0 && p.alpha < 0.5), 'exhaust puffs stay translucent')
    assert.ok(t0.some((p) => p.y > src.at[1] + 0.5), 'exhaust plume rises above the tailpipe')
    assert.notDeepEqual(t0, t1, 'exhaust puffs animate over time when motion is enabled')

    const frozen0 = exhaustAt(src, 0, true)
    const frozen1 = exhaustAt(src, 3.7, true)
    assert.equal(frozen0.length, EXHAUST_PUFFS)
    assert.deepEqual(frozen0, frozen1, 'exhaust puffs hold steady under reduced motion')
    assert.ok(frozen0.every((p) => p.alpha > 0 && p.alpha < 0.4), 'reduced-motion exhaust stays visible and soft')
  }
})

const townsman: Figure = { id: 'regular', at: vec(-10, -10), facing: 0, coat: '#5e4636', skin: '#d9a07a', hair: '#7a7a72', height: 1.77 }

const meshesOf = (e: pc.Entity): readonly pc.MeshInstance[] => (e.findComponents('render') as pc.RenderComponent[]).flatMap((r) => r.meshInstances)

// #550: everyone without a model was a glossy capsule with a ball for a head.
test('a figure with no model is one matte period figure as tall as they are, not a capsule', () => {
  const e = addFigure(new pc.Entity('root'), testSpace, townsman, stubCast, device)
  const made = meshesOf(e)
  assert.equal(made.length, 1, 'one draw call')
  assert.ok((e.findComponents('render') as pc.RenderComponent[]).every((r) => r.type === 'asset'), 'a mesh of its own, no engine primitive')
  const m = made[0]!.material as pc.StandardMaterial
  assert.ok(1 - m.gloss >= 0.72 && m.metalness === 0 && m.clearCoat === 0, 'matte')
  assert.ok(m.diffuseVertexColor)
  const { center, halfExtents } = made[0]!.mesh!.aabb!
  assert.ok(Math.abs(center.y + halfExtents.y - townsman.height) < 0.08 && Math.abs(center.y - halfExtents.y) < 0.03, 'feet on the ground, head at their height')
})

test('a seated figure sits, with a standing one ready for the fight', () => {
  const e = addFigure(app.root, testSpace, { ...townsman, activity: 'sitDrink' }, stubCast, device)
  assert.deepEqual(['sit', 'stand'].map((n) => (e.findByName(n) as pc.Entity).enabled), [true, false])
})

test('the land office rail is drawn sloped, up toward the landing', () => {
  const e = addProp(new pc.Entity('root'), handrail)!
  const up = e.getRotation().transformVector(new pc.Vec3(0, 0, 1))
  assert.ok(Math.abs(up.y / up.z - RISE / TREAD) < 1e-6 && up.z > 0)
  assert.ok(Math.abs(e.getLocalScale().z * up.z - handrail.box.d) < 1e-6, 'as long as the stair it runs over')
})
