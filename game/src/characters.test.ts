import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import * as pc from 'playcanvas'
import type { CastId, ClipId, RigId } from './cast.ts'
import { castIds, clipIds, clipUrl, coreCastIds, modelUrl, rigIds, winterRigs } from './cast.ts'
import type { LoadedRig } from './characters.ts'
import { blendTime, crossfade, loadCast } from './characters.ts'
import type { AnimLike } from './probe.ts'
import { freezeAnims } from './probe.ts'

// Loading the cast needs a browser, so loadCast is not run here. What it consumes is data: every rig, winter clothes
// included, loads one model and one clip per clip id, from the urls cast.ts builds. A
// missing file would fail the whole cast load at startup, so the files are checked on disk.

const PUBLIC = new URL('../public/', import.meta.url)
const onDisk = (url: string): boolean => existsSync(new URL(url.replace(/^\//, ''), PUBLIC))

test('core cast is a subset of castIds, and the Act 1 and Act 2-4 cast are present', () => {
  coreCastIds.forEach((who) => assert.ok((castIds as readonly string[]).includes(who), who))
  ;(['eli', 'joan', 'lucy', 'barnette', 'ashby', 'jake', 'officer', 'dekker'] as const).forEach((who) =>
    assert.ok((castIds as readonly string[]).includes(who), who),
  )
})

test('every rig has a model and every clip file the loader asks for', () => {
  rigIds.forEach((rig) => {
    assert.ok(onDisk(modelUrl('/', rig)), modelUrl('/', rig))
    clipIds.forEach((clip) => assert.ok(onDisk(clipUrl('/', rig, clip)), clipUrl('/', rig, clip)))
  })
})

test('model and clip urls are unique, so no two loads share an asset', () => {
  const urls = rigIds.flatMap((rig) => [modelUrl('/', rig), ...clipIds.map((c) => clipUrl('/', rig, c))])
  assert.equal(new Set(urls).size, rigIds.length * (clipIds.length + 1))
})

type Gltf = Readonly<{
  nodes: readonly Readonly<{ name: string }>[]
  skins?: readonly Readonly<{ joints: readonly number[] }>[]
  animations?: readonly Readonly<{ channels: readonly Readonly<{ target: Readonly<{ node: number }> }>[] }>[]
}>

// The JSON chunk of a .glb: its length is at byte 12 and it starts at byte 20.
const gltf = (url: string): Gltf => {
  const b = readFileSync(new URL(url.replace(/^\//, ''), PUBLIC))
  return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as Gltf
}

const joints = (rig: RigId): readonly string[] => {
  const g = gltf(modelUrl('/', rig))
  return (g.skins ?? []).flatMap((s) => s.joints.map((j) => g.nodes[j].name)).sort()
}

const coreJoints = (rig: RigId): readonly string[] => joints(rig).filter((j) => !/_end$/i.test(j))

// So the shared clips, and anything hung on a bone (Wade's sling, #220), work the same whichever clothes are on.
test('a winter rig shares its summer skeleton (ignoring terminal *_end leaf bones), and every clip moves only bones it has', () => {
  ;(Object.entries(winterRigs) as [CastId, RigId][]).forEach(([who, rig]) => {
    const bones = joints(rig)
    assert.ok(bones.length > 0, rig)
    assert.deepEqual(coreJoints(rig), coreJoints(who), rig)
    clipIds.forEach((clip) => {
      const g = gltf(clipUrl('/', rig, clip))
      const moved = (g.animations ?? []).flatMap((a) => a.channels.map((c) => g.nodes[c.target.node].name))
      assert.ok(moved.length > 0, `${rig} ${clip}`)
      moved.forEach((n) => assert.ok(bones.includes(n), `${rig} ${clip} moves ${n}`))
    })
  })
})

test('every change of clip blends, quickest to a stop, and a first clip or reduced motion snaps', () => {
  clipIds.forEach((from) =>
    clipIds.filter((to) => to !== from).forEach((to) => {
      const t = blendTime(from, to, false)
      assert.ok(t >= 0.15 && t <= 0.25, `${from} to ${to}: ${t}`)
      assert.equal(blendTime(from, to, true), 0)
    }),
  )
  assert.ok(blendTime('jog', 'idle', false) < blendTime('walk', 'jog', false))
  assert.equal(blendTime(undefined, 'sit', false), 0)
})

// The real PlayCanvas anim component, on a body with one bone that each clip holds at its own height, so the bone's
// height is the blend: idle 0, walk 1, jog 2.
const HEIGHT: Partial<Record<ClipId, number>> = { idle: 0, walk: 1, jog: 2 }

const body = (t: { after: (f: () => void) => void }) => {
  const canvas = { id: 'test', width: 1, height: 1, addEventListener: () => {}, removeEventListener: () => {} } as unknown as HTMLCanvasElement
  const app = new pc.AppBase(canvas)
  const options = new pc.AppOptions()
  options.graphicsDevice = new pc.NullGraphicsDevice(canvas)
  options.componentSystems = [pc.AnimComponentSystem]
  app.init(options)
  t.after(() => app.destroy())
  const root = new pc.Entity('owen')
  const bone = new pc.Entity('bone')
  root.addChild(bone)
  app.root.addChild(root)
  root.addComponent('anim', { activate: true })
  const anim = root.anim!
  Object.entries(HEIGHT).forEach(([clip, y]) => {
    const curve = new pc.AnimCurve([{ entityPath: ['bone'], component: 'graph', propertyPath: ['localPosition'] }] as unknown as pc.AnimCurve['paths'], 0, 0, pc.INTERPOLATION_LINEAR)
    anim.assignAnimation(clip, new pc.AnimTrack(clip, 10, [new pc.AnimData(1, [0, 10])], [new pc.AnimData(3, [0, y, 0, 0, y, 0])], [curve]))
  })
  const step = (dt: number): number => {
    app.systems.fire('animationUpdate', dt)
    return bone.getLocalPosition().y
  }
  const freeze = (): number => {
    freezeAnims([anim] as unknown as AnimLike[])
    return bone.getLocalPosition().y
  }
  return { anim, step, freeze }
}

test('a crossfade passes smoothly through the poses between two clips, in the same time at any playback rate', (t) => {
  ;[0.5, 1, 1.6].forEach((rate) => {
    const { anim, step } = body(t)
    crossfade(anim, undefined, 'idle', 1, false)
    assert.equal(step(0.01), 0)
    crossfade(anim, 'idle', 'walk', rate, false)
    const heights = Array.from({ length: 20 }, () => step(0.01))
    heights.forEach((y, i) => assert.ok(y - (heights[i - 1] ?? 0) < 0.07 && y >= (heights[i - 1] ?? 0) - 1e-6, `rate ${rate}: ${heights.join(' ')}`))
    assert.ok(Math.abs(heights[8] - 0.5) < 0.02, `halfway at 0.09 s, rate ${rate}: ${heights[8]}`)
    assert.ok(Math.abs(heights[19] - 1) < 1e-6)
  })
})

test('a blend cut short by another never jumps', (t) => {
  const { anim, step } = body(t)
  crossfade(anim, undefined, 'idle', 1, false)
  step(0.01)
  crossfade(anim, 'idle', 'walk', 1, false)
  const before = Array.from({ length: 9 }, () => step(0.01)).at(-1)!
  crossfade(anim, 'walk', 'jog', 1, false)
  assert.ok(Math.abs(step(0.01) - before) < 0.15)
})

test('freezeAnims cuts a blend under way to the new clip, the same pose every time', (t) => {
  const { anim, step, freeze } = body(t)
  crossfade(anim, undefined, 'idle', 1, false)
  step(0.01)
  crossfade(anim, 'idle', 'walk', 1, false)
  assert.ok(step(0.05) < 0.5)
  assert.ok(Math.abs(freeze() - 1) < 1e-6)
  assert.ok(Math.abs(step(0) - 1) < 1e-6)
  assert.equal(anim.baseLayer?.activeStateCurrentTime, 0)
})

test('reduced motion and a first clip are in their pose on the next frame', (t) => {
  const { anim, step } = body(t)
  crossfade(anim, undefined, 'walk', 1, false)
  assert.ok(Math.abs(step(0.001) - 1) < 1e-6)
  crossfade(anim, 'walk', 'idle', 1, true)
  assert.ok(Math.abs(step(0.001)) < 1e-6)
})

test('evictUnusedRigs unloads non-active rigs, preserves kept/mounted/in-flight rigs, and reloads evicted rigs cleanly', async (t) => {
  const canvas = { id: 'evict', width: 1, height: 1, addEventListener: () => {}, removeEventListener: () => {} } as unknown as HTMLCanvasElement
  const app = new pc.AppBase(canvas)
  const options = new pc.AppOptions()
  options.graphicsDevice = new pc.NullGraphicsDevice(canvas)
  options.componentSystems = [pc.AnimComponentSystem]
  app.init(options)
  t.after(() => app.destroy())

  const loadCounts = new Map<RigId, number>()
  const destroyedRigs: RigId[] = []
  const assetsByRig = new Map<RigId, readonly pc.Asset[]>()
  const deferred = new Map<RigId, () => void>()

  const makeAsset = (name: string, rig: RigId, onDestroy?: () => void): pc.Asset => {
    const asset = new pc.Asset(name, 'container', { url: name })
    asset.loaded = true
    asset.resource = {
      instantiateRenderEntity: () => new pc.Entity(`${rig}-body`),
      destroy: () => onDestroy?.(),
    } as unknown as pc.ContainerResource
    app.assets.add(asset)
    return asset
  }

  const fakeLoader = async (_app: pc.AppBase, _base: string, rig: RigId): Promise<LoadedRig> => {
    if (rig === 'barnette') {
      await new Promise<void>((resolve) => {
        deferred.set(rig, resolve)
      })
    }
    loadCounts.set(rig, (loadCounts.get(rig) ?? 0) + 1)
    const model = makeAsset(modelUrl('/', rig), rig, () => destroyedRigs.push(rig))
    const clipAsset = makeAsset(clipUrl('/', rig, 'idle'), rig)
    assetsByRig.set(rig, [model, clipAsset])
    return { model, clipAssets: [clipAsset], clips: new Map() }
  }

  const cast = await loadCast(app, '/', 'winter', fakeLoader)
  // Winter startup preloaded coreCastIds (4) + winterRigs (4) = 8 rigs.
  assert.equal(loadCounts.get('wadeWinter'), 1)
  assert.equal(loadCounts.get('lucyWinter'), 1)
  assert.equal(loadCounts.get('owen'), 1)

  // Mount eliWinter and start an in-flight load for barnette.
  const mountedEli = cast.spawn('eliWinter')
  const pendingBarnette = cast.spawn('barnette')

  // Transition to a space that only needs wadeWinter: owen/curly/wade/hank/curlyWinter/lucyWinter must be evicted,
  // while wadeWinter (kept), eliWinter (mounted), and barnette (in-flight) are preserved.
  cast.evictUnusedRigs(new Set<RigId>(['wadeWinter']))

  for (const evicted of ['owen', 'curly', 'wade', 'hank', 'curlyWinter', 'lucyWinter'] as const) {
    assert.ok(destroyedRigs.includes(evicted), `${evicted} container resource destroyed`)
    assetsByRig.get(evicted)!.forEach((a) => {
      assert.equal(app.assets.get(a.id), undefined, `${evicted} asset removed from registry`)
      assert.equal(a.loaded, false, `${evicted} asset unloaded`)
    })
  }
  assert.ok(!destroyedRigs.includes('wadeWinter'), 'kept rig preserved')
  assert.ok(!destroyedRigs.includes('eliWinter'), 'mounted rig preserved')
  assetsByRig.get('wadeWinter')!.forEach((a) => assert.equal(app.assets.get(a.id), a))
  assetsByRig.get('eliWinter')!.forEach((a) => assert.equal(app.assets.get(a.id), a))

  // Resolve in-flight barnette; it attaches cleanly and is mounted.
  deferred.get('barnette')!()
  await cast.ready()
  assert.equal(pendingBarnette.children.length, 1)

  // Unmounting eliWinter allows the next eviction to free it.
  mountedEli.destroy()
  cast.evictUnusedRigs(new Set<RigId>(['wadeWinter']))
  assert.ok(destroyedRigs.includes('eliWinter'), 'unmounted rig evicted after destroy')
  assert.ok(!destroyedRigs.includes('barnette'), 'still-mounted barnette preserved')
  pendingBarnette.destroy()

  // Evicted winter rigs are still selected by worn() and reload cleanly when spawned again.
  assert.equal(cast.worn('lucy', 'winter'), 'lucyWinter')
  const reloadedLucy = cast.spawn('lucyWinter')
  await cast.ready()
  assert.equal(loadCounts.get('lucyWinter'), 2)
  assert.equal(reloadedLucy.children.length, 1)
  reloadedLucy.destroy()
})
