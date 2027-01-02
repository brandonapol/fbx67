import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import type { Cast, LoadedRig } from './characters.ts'
import { loadCast } from './characters.ts'
import type { RigId } from './cast.ts'
import { clipUrl, modelUrl } from './cast.ts'
import type { Figure, Space } from './levels.ts'
import { spaces, standAt } from './levels.ts'
import { CAB_FLOOR, TURNOUT, WINDOW_AT, roadsideStage } from './roadsideStop.ts'
import { initialState } from '../../text-game/src/state.ts'
import {
  EXHAUST_PUFFS,
  MAX_HEAD_YAW_DEG,
  RAIN_STYLE,
  addFigure,
  addProp,
  applyHeadLook,
  createPlayers,
  createRainMaterial,
  cutsceneActorClip,
  exhaustAt,
  exhaustSourcesFor,
  figureY,
  initRainDrops,
  stepRainDrop,
} from './render.ts'
import { spaceSeason } from './lighting.ts'
import { cutscenes } from './cutscene.ts'
import { createSling } from './slingView.ts'
import { CRUISER_EXHAUST, cruiser } from './officerStop.ts'
import { HOSPITAL_LOT_EXHAUST } from './winterHospital.ts'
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
  assert.deepEqual(exhaustSourcesFor('hospitalLot'), HOSPITAL_LOT_EXHAUST)
  assert.deepEqual(exhaustSourcesFor('bar'), [])

  for (const src of [CRUISER_EXHAUST, PLANE_EXHAUST, ...HOSPITAL_LOT_EXHAUST]) {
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

const makeWadeSkeleton = (): pc.Entity => {
  const body = new pc.Entity('wade-body')
  const spine = new pc.Entity('Spine')
  spine.setLocalPosition(0, 1.1, 0)
  body.addChild(spine)
  const neck = new pc.Entity('neck')
  neck.setLocalPosition(0, 0.4, 0)
  spine.addChild(neck)
  const head = new pc.Entity('Head')
  head.setLocalPosition(0, 0.15, 0)
  neck.addChild(head)
  for (const [side, x] of [['Left', 0.18], ['Right', -0.18]] as const) {
    const shoulder = new pc.Entity(`${side}Shoulder`)
    shoulder.setLocalPosition(x, 0.3, 0)
    spine.addChild(shoulder)
    const arm = new pc.Entity(`${side}Arm`)
    arm.setLocalPosition(x * 0.5, -0.05, 0)
    shoulder.addChild(arm)
    const forearm = new pc.Entity(`${side}ForeArm`)
    forearm.setLocalPosition(0, -0.28, 0)
    arm.addChild(forearm)
    const hand = new pc.Entity(`${side}Hand`)
    hand.setLocalPosition(0, -0.25, 0)
    forearm.addChild(hand)
  }
  return body
}

// #539: switching into story/hidden-player spaces evicts players without leaving any enabled entity,
// and reloading an evicted Wade rig asynchronously never throws, orphans a clone at (0,0,0), or drops his body.
test('createPlayers hides players on story/evict and reloads evicted Wade rigs asynchronously without orphans', async (t) => {
  const local = headless()
  t.after(() => local.app.destroy())
  const loadCounts = new Map<RigId, number>()
  let releaseReload: (() => void) | undefined

  const makeAsset = (name: string, rig: RigId): pc.Asset => {
    const asset = new pc.Asset(name, 'container', { url: name })
    asset.loaded = true
    asset.resource = {
      instantiateRenderEntity: () => (rig === 'wade' || rig === 'wadeWinter' ? makeWadeSkeleton() : new pc.Entity(`${rig}-body`)),
      destroy: () => {},
    } as unknown as pc.ContainerResource
    local.app.assets.add(asset)
    return asset
  }

  const cast = await loadCast(local.app, '/', 'winter', async (_app, _base, rig) => {
    const count = (loadCounts.get(rig) ?? 0) + 1
    loadCounts.set(rig, count)
    if (rig === 'wadeWinter' && count > 1) {
      await new Promise<void>((resolve) => {
        releaseReload = resolve
      })
    }
    const model = makeAsset(modelUrl('/', rig), rig)
    const clipAsset = makeAsset(clipUrl('/', rig, 'idle'), rig)
    return { model, clipAssets: [clipAsset], clips: new Map() }
  })

  const pool = createPlayers(local.app, cast)

  // Spawn Wade in winter (already preloaded) and enable him in a playable space.
  const first = pool.forWho('wade', 'winter')
  assert.ok(first)
  assert.equal(first.enabled, false, 'newly spawned player starts disabled until visibility is applied')
  assert.ok(pool.wade.carry && pool.wade.arms && pool.wade.fight && pool.wade.guitar && pool.wade.skis)
  first.enabled = true

  // Switch into story / non-world space: incoming player is undefined, so Wade is destroyed and evicted.
  const storyKeep = new Set<RigId>()
  pool.evict(undefined, 'winter', storyKeep)
  cast.evictUnusedRigs(storyKeep)
  assert.equal(pool.forWho(undefined, 'winter'), undefined)
  assert.equal(pool.entities.size, 0)
  const enabledCastInStory = local.app.root.children.filter((c) => c.tags.has('cast') && c.enabled)
  assert.equal(enabledCastInStory.length, 0, 'no cast player entity left enabled in story space')

  // Switch back to a Wade winter space: wadeWinter reloads asynchronously without throwing or orphaning.
  const reloaded = pool.forWho('wade', 'winter')
  assert.ok(reloaded)
  assert.equal(reloaded.enabled, false, 'async-reloading player starts disabled')
  assert.equal(pool.wade.carry, undefined, 'bone-dependent rigs wait for skeleton attachment')
  assert.equal(pool.wade.arms, undefined)
  assert.equal(pool.forWho('wade', 'winter'), reloaded, 'subsequent frames reuse the same pending player entity')
  assert.equal(local.app.root.children.filter((c) => c.tags.has('cast')).length, 1, 'no orphan duplicate on app.root')

  // Sling view also tolerates a pending player whose bones have not attached yet.
  const sling = createSling(local.app.root, (parent) => {
    const e = new pc.Entity('box')
    parent.addChild(e)
    return e
  })
  assert.doesNotThrow(() => sling.sync(reloaded, { splint: true, sling: true, limbs: [{ bone: 'RightArm', dir: [0, -1, 0], weight: 1 }] }))

  // Complete the async reload: Wade's body attaches alongside guitar/skis and initializes carry/arms/fight.
  assert.ok(releaseReload)
  releaseReload()
  await cast.ready()
  assert.ok(reloaded.findByName('wade-body'), 'model body attached even though guitar/skis were already children')
  assert.ok(pool.wade.carry && pool.wade.arms && pool.wade.fight, 'Wade bone-dependent rigs attached on reload')
  assert.equal(reloaded.enabled, false, 'completing async reload does not flip a disabled player back to enabled')
})

// #608: applyHeadLook must be idempotent across repeated/frozen frames and rotate purely around world up without
// twisting or elongating skinned necks whose local bone axes are tilted (as on Wade's Mixamo rig).
test('applyHeadLook never accumulates drift and applies bounded world-up yaw without roll or stretch', () => {
  const actor = new pc.Entity('wade')
  actor.setLocalEulerAngles(0, -63, 0)
  const armature = new pc.Entity('Armature')
  armature.setLocalScale(0.01, 0.01, 0.01)
  actor.addChild(armature)
  const neck = new pc.Entity('neck')
  neck.setLocalRotation(new pc.Quat(0.0647743, 0, 0, 0.9978999).normalize())
  armature.addChild(neck)
  const head = new pc.Entity('Head')
  const basePos = new pc.Vec3(0, 9.050965, 0)
  const baseRot = new pc.Quat(-0.0883068, -0.6910322, -0.6574617, 0.2870898).normalize()
  head.setLocalPosition(basePos)
  head.setLocalRotation(baseRot)
  neck.addChild(head)

  const worldBefore = head.getRotation().clone()

  // Calling 50 times with an excessive yaw (80 deg) must clamp to MAX_HEAD_YAW_DEG and stay 100% idempotent.
  applyHeadLook(head, 80)
  const firstLocal = head.getLocalRotation().clone()
  for (let i = 0; i < 49; i++) applyHeadLook(head, 80)
  const fiftiethLocal = head.getLocalRotation().clone()
  const dotRepeat = Math.abs(
    firstLocal.x * fiftiethLocal.x +
      firstLocal.y * fiftiethLocal.y +
      firstLocal.z * fiftiethLocal.z +
      firstLocal.w * fiftiethLocal.w,
  )
  assert.ok(1 - dotRepeat < 1e-6, 'repeated applyHeadLook calls on the same frame must not accumulate drift')

  // World-space delta (worldAfter * worldBefore^-1) must equal pure world-Y rotation by +MAX_HEAD_YAW_DEG.
  const worldAfter = head.getRotation().clone()
  const delta = new pc.Quat().mul2(worldAfter, worldBefore.clone().invert()).normalize()
  const expected = new pc.Quat().setFromAxisAngle(pc.Vec3.UP, MAX_HEAD_YAW_DEG)
  const dotDelta = Math.abs(delta.x * expected.x + delta.y * expected.y + delta.z * expected.z + delta.w * expected.w)
  assert.ok(1 - dotDelta < 1e-5, `expected pure world-up yaw of ${MAX_HEAD_YAW_DEG} deg, got delta ${delta.toString()}`)

  // Position and scale must remain untouched (no neck stretch).
  assert.ok(head.getLocalPosition().distance(basePos) < 1e-6)
  assert.ok(head.getLocalScale().distance(pc.Vec3.ONE) < 1e-6)

  // Calling with 0 restores the exact base pose.
  applyHeadLook(head, 0)
  const restored = head.getLocalRotation()
  const dotBase = Math.abs(restored.x * baseRot.x + restored.y * baseRot.y + restored.z * baseRot.z + restored.w * baseRot.w)
  assert.ok(1 - dotBase < 1e-6, 'applyHeadLook(head, 0) must restore the base pose')

  // When animation updates Head to a new pose, applyHeadLook re-bases on the new pose rather than reverting.
  const nextAnim = new pc.Quat(0.05, 0.1, -0.04, 0.9929).normalize()
  head.setLocalRotation(nextAnim)
  const nextWorldBefore = head.getRotation().clone()
  applyHeadLook(head, -15)
  const nextWorldAfter = head.getRotation().clone()
  const nextDelta = new pc.Quat().mul2(nextWorldAfter, nextWorldBefore.clone().invert()).normalize()
  const expectedNeg = new pc.Quat().setFromAxisAngle(pc.Vec3.UP, -15)
  const dotNeg = Math.abs(
    nextDelta.x * expectedNeg.x +
      nextDelta.y * expectedNeg.y +
      nextDelta.z * expectedNeg.z +
      nextDelta.w * expectedNeg.w,
  )
  assert.ok(1 - dotNeg < 1e-5, 'applyHeadLook must re-base on new animated poses')
})

// #608: seated actors must keep their seated clip during talk/wave and no cutscene spec should pop seated figures upright.
test('cutsceneActorClip keeps seated actors seated on talk/wave and all cutscene specs keep seated figures seated', () => {
  assert.equal(cutsceneActorClip('talk', 'sit'), 'sit')
  assert.equal(cutsceneActorClip('wave', 'sit'), 'sit')
  assert.equal(cutsceneActorClip('talk', 'sitDrink'), 'sitDrink')
  assert.equal(cutsceneActorClip('wave', 'sitDrink'), 'sitDrink')
  assert.equal(cutsceneActorClip('walk', 'sit'), 'walk')
  assert.equal(cutsceneActorClip('talk', undefined), 'talk')
  assert.equal(cutsceneActorClip('wave', undefined), 'wave')

  for (const [id, spec] of cutscenes) {
    const figById = new Map(spaces[spec.space].figures.map((f) => [f.id, f] as const))
    const byActor = new Map<string, (typeof spec.actors)[number][]>()
    for (const m of spec.actors) {
      const list = byActor.get(m.actor)
      if (list) list.push(m)
      else byActor.set(m.actor, [m])
    }
    for (const [actor, marks] of byActor) {
      const fig = figById.get(actor)
      const isSeated =
        fig?.activity === 'sit' ||
        fig?.activity === 'sitDrink' ||
        marks.some((m) => m.activity === 'sit' || m.activity === 'sitDrink' || m.clip === 'sit' || m.clip === 'sitDrink')
      if (!isSeated) continue
      for (const m of marks) {
        assert.ok(
          m.clip !== 'talk' && m.clip !== 'wave',
          `cutscene ${id}: seated actor "${actor}" at t=${m.at} must not use standing clip "${m.clip}"`,
        )
      }
    }
  }
})

// #608: standalone ?cutscene=<id> preview resolves each space's seasonal rigs from its act.
test('spaceSeason maps spaces to their act season for standalone cutscene previews', () => {
  assert.equal(spaceSeason(spaces.bar), 'summer')
  assert.equal(spaceSeason(spaces.line), 'flood')
  assert.equal(spaceSeason(spaces.kitchen), 'freezeup')
  assert.equal(spaceSeason(spaces.strip), 'freezeup')
  assert.equal(spaceSeason(spaces.winterKitchen), 'winter')
  assert.equal(spaceSeason(spaces.owensCamp), 'winter')
  assert.equal(spaceSeason(spaces.search), 'winter')
  assert.equal(spaceSeason(spaces.wreck), 'winter')
  assert.equal(spaceSeason(spaces.courthouse), 'breakup')
  assert.equal(spaceSeason(spaces.story), undefined)
})

// #642: non-solid h < 0.02 props (floor overlays, cards, papers, tabletop details) must render, while invisible solid
// boundary blockers (solid && h < 0.02 && !texture && !glow) and unseen props remain culled.
test('addProp renders non-solid thin props (h < 0.02) and culls only unseen or invisible solid blockers (#642)', (t) => {
  const local = headless()
  t.after(() => local.app.destroy())
  const root = new pc.Entity('root')

  // Non-solid thin card (like Barnette's face-down card in letGo) renders.
  const card = addProp(root, { box: { x: -0.2, z: 2.0, w: 0.09, d: 0.05 }, h: 0.005, y: 0.776, color: '#f2ece0' })
  assert.ok(card, 'non-solid h < 0.02 prop must not be culled')

  // Non-solid thin PBR floor overlay (like barracks wood floor) renders.
  const floor = addProp(root, {
    box: { x: 0, z: 0, w: 4, d: 4 },
    h: 0.012,
    y: 0.308,
    color: '#886c4c',
    texture: 'textures/wood-floor-albedo.webp',
    flat: true,
  })
  assert.ok(floor, 'non-solid thin textured floor overlay must not be culled')

  // Invisible solid boundary blocker (solid: true, h < 0.02, no texture, no glow) stays culled.
  const blocker = addProp(root, { box: { x: 0, z: 0, w: 10, d: 1 }, h: 0.01, color: '#000000', solid: true })
  assert.equal(blocker, undefined, 'invisible solid h < 0.02 blocker must remain culled')

  // Unseen prop stays culled even if tall.
  const unseen = addProp(root, { box: { x: 0, z: 0, w: 2, d: 2 }, h: 2.0, color: '#888888', unseen: true })
  assert.equal(unseen, undefined, 'unseen prop must remain culled')

  // Every non-solid thin prop in letGo (Barnette's card) and barracks (wood floor overlay) renders.
  const letGoThin = spaces.letGo.props.filter((p) => !p.unseen && !p.solid && p.h < 0.02)
  assert.ok(letGoThin.length > 0)
  for (const p of letGoThin) assert.ok(addProp(root, p), 'letGo thin prop must render')
})

// #642: practical PropLights must toggle off together with their p.while-gated prop entity without scale distortion.
test('addProp couples practical PropLight visibility with its returned entity and preserves world position (#642)', (t) => {
  const local = headless()
  t.after(() => local.app.destroy())
  const root = new pc.Entity('root')
  local.app.root.addChild(root)
  const beacon = addProp(root, {
    box: { x: -1.55, z: -0.6, w: 0.18, d: 0.18 },
    h: 0.14,
    y: 0.92,
    color: '#ffaa58',
    glow: true,
    shape: 'cylinder',
    light: { color: '#ff9d4a', intensity: 1.4, range: 5.5, offsetY: 0.22 },
    while: 'wrecked',
  })
  assert.ok(beacon)
  const light = beacon.findByName('practical') as pc.Entity | null
  assert.ok(light, 'practical light entity is a child of the returned prop entity')
  assert.equal(light.parent, beacon)
  const pos = light.getPosition()
  assert.ok(Math.abs(pos.x - -1.55) < 1e-6)
  assert.ok(Math.abs(pos.y - (0.92 + 0.07 + 0.22)) < 1e-6, `expected light y=${0.92 + 0.07 + 0.22}, got ${pos.y}`)
  assert.ok(Math.abs(pos.z - -0.6) < 1e-6)
  assert.equal(light.enabled, true)

  beacon.enabled = false
  assert.equal(light.enabled, false, 'disabling the prop entity disables its practical PropLight')
  beacon.enabled = true
  assert.equal(light.enabled, true, 're-enabling the prop entity re-enables its practical PropLight')
  root.destroy()
})

// #642: standalone ?cutscene=a2_heat_barnette preview stages pickup and cruiser at the turnout beside Barnette.
test('roadsideStage parks pickup and cruiser at the turnout for standalone highway cutscene previews (#642)', () => {
  const barnette = roadsideStage(initialState, undefined, 'a2_heat_barnette', 0.5)
  assert.deepEqual(barnette.truck.at, TURNOUT)
  assert.ok(barnette.cruiser, 'a2_heat_barnette preview enables Barnette cruiser even at initialState heat 0')
  assert.equal(barnette.cruiser.at.x, TURNOUT.x)
  assert.ok(barnette.cruiser.at.z > TURNOUT.z, 'cruiser parks behind pickup on the turnout')
  assert.ok(barnette.lamp === 'red' || barnette.lamp === 'blue', 'cruiser light bar active during Barnette preview')
  assert.deepEqual(barnette.barnette?.at, WINDOW_AT)

  const quiet = roadsideStage(initialState, undefined, 'a2_heat_quiet', 0)
  assert.deepEqual(quiet.truck.at, TURNOUT)
  assert.equal(quiet.cruiser, undefined, 'a2_heat_quiet preview keeps cruiser disabled')
  assert.equal(quiet.lamp, undefined)

  // Normal gameplay (stop = 0) still starts the truck south on the highway, not at the turnout.
  const drive = roadsideStage(initialState, 0)
  assert.notDeepEqual(drive.truck.at, TURNOUT)
  assert.ok(CAB_FLOOR > 0.5)
})
