import * as pc from 'playcanvas'
import type { Season } from '../../text-game/src/story.ts'
import type { CastId, ClipId, RigId } from './cast.ts'
import { clipIds, clipUrl, coreCastIds, extraRigs, modelUrl, rigFor } from './cast.ts'
import { loadContainer } from './props.ts'

export type Cast = Readonly<{
  spawn: (rig: RigId, onAttach?: (root: pc.Entity) => void) => pc.Entity
  // Starts loading the season's clothes, once; safe to call every frame.
  dress: (season: Season) => void
  // The rig a cast member wears in a season, or their own if its clothes failed to load.
  worn: (who: CastId, season: Season) => RigId
  play: (e: pc.Entity, clip: ClipId, rate: number) => void
  // Reduced motion (frontEnd.ts, reduced): clips change at once instead of blending.
  reduceMotion: (on: boolean) => void
  // Unloads cached rigs not needed by the active space (never evicts mounted or in-flight rigs).
  evictUnusedRigs: (keep: ReadonlySet<RigId>) => void
  ready: () => Promise<void>
}>

const GAITS: ReadonlySet<ClipId> = new Set(['walk', 'jog', 'run', 'sneak'])

// Seconds to blend from one clip to the next. A body that stops settles quickly, or its feet slide on after it has
// stopped; a change of pace is a little longer, and a change of posture or gesture longest. A figure's first clip has
// nothing to blend from: a seated man must not be seen sitting down as his space is built.
export const blendTime = (from: ClipId | undefined, to: ClipId, reduced: boolean): number => {
  if (from === undefined || reduced) return 0
  if (GAITS.has(from)) return GAITS.has(to) ? 0.2 : 0.15
  return GAITS.has(to) ? 0.18 : 0.25
}

// What play drives of PlayCanvas's anim component.
export type Player = { speed: number; readonly baseLayer: Readonly<{ transition: (to: string, time?: number) => void }> | null }

// The component's speed also runs its blends, so the time is scaled by the rate to last the same on the clock.
export const crossfade = (anim: Player, from: ClipId | undefined, to: ClipId, rate: number, reduced: boolean): void => {
  anim.speed = rate
  if (from !== to) anim.baseLayer?.transition(to, blendTime(from, to, reduced) * rate)
}

export type LoadedRig = Readonly<{
  model: pc.Asset
  clipAssets: readonly pc.Asset[]
  clips: ReadonlyMap<ClipId, pc.AnimTrack>
}>

const loadOne = async (app: pc.AppBase, base: string, rig: RigId): Promise<LoadedRig> => {
  const [model, ...clipAssets] = await Promise.all([
    loadContainer(app, modelUrl(base, rig)),
    ...clipIds.map((clip) => loadContainer(app, clipUrl(base, rig, clip))),
  ])
  const clips = new Map(
    clipIds.map((clip, i) => [clip, (clipAssets[i].resource as pc.ContainerResource).animations[0].resource as pc.AnimTrack] as const),
  )
  return { model, clipAssets, clips }
}

const playing = new WeakMap<pc.Entity, ClipId>()
const wanted = new WeakMap<pc.Entity, Readonly<{ clip: ClipId; rate: number }>>()
const bodies = new WeakMap<pc.Entity, pc.Entity>()
const destroyed = new WeakSet<pc.Entity>()

export const loadCast = async (
  app: pc.AppBase,
  base: string,
  season: Season,
  loadRig: (app: pc.AppBase, base: string, rig: RigId) => Promise<LoadedRig> = loadOne,
): Promise<Cast> => {
  // Preload the prologue's core cast (and in the cold, its winter clothes) at startup so the initial download stays
  // within budget; later-act characters load on demand the first time a space spawns them.
  const loaded = new Map<RigId, LoadedRig>()
  const pending = new Map<RigId, Promise<LoadedRig>>()
  const mounted = new Map<RigId, Set<pc.Entity>>()
  const asked = new Set<RigId>()
  const failed = new Set<RigId>()
  const motion = { reduced: false }

  const attach = (root: pc.Entity, l: LoadedRig, onAttach?: (root: pc.Entity) => void): void => {
    if (destroyed.has(root) || bodies.has(root)) return
    const body = (l.model.resource as pc.ContainerResource).instantiateRenderEntity({ castShadows: true, receiveShadows: true })
    root.addChild(body)
    bodies.set(root, body)
    onAttach?.(root)
    body.addComponent('anim', { activate: true })
    l.clips.forEach((track, clip) => body.anim?.assignAnimation(clip, track))
    const want = wanted.get(root) ?? { clip: 'idle', rate: 1 }
    body.anim?.baseLayer?.play(want.clip)
    if (body.anim) body.anim.speed = want.rate
    playing.set(root, want.clip)
  }

  const ensure = (rig: RigId): Promise<LoadedRig> => {
    const have = loaded.get(rig)
    if (have) return Promise.resolve(have)
    const inflight = pending.get(rig)
    if (inflight) return inflight
    const job = loadRig(app, base, rig).then(
      (l) => {
        loaded.set(rig, l)
        pending.delete(rig)
        failed.delete(rig)
        return l
      },
      (err) => {
        pending.delete(rig)
        failed.add(rig)
        throw err
      },
    )
    pending.set(rig, job)
    return job
  }

  const unloadAsset = (asset: pc.Asset): void => {
    app.assets.remove(asset)
    asset.unload()
  }

  const evictUnusedRigs = (keep: ReadonlySet<RigId>): void => {
    for (const [rig, entry] of [...loaded.entries()]) {
      if (keep.has(rig) || pending.has(rig) || mounted.has(rig)) continue
      loaded.delete(rig)
      unloadAsset(entry.model)
      entry.clipAssets.forEach(unloadAsset)
    }
  }

  // A game that opens in the cold has its clothes from the first frame.
  await Promise.all(
    [...coreCastIds, ...extraRigs(season)].map((rig) => {
      asked.add(rig)
      return ensure(rig)
    }),
  )

  const dress = (s: Season): void =>
    extraRigs(s)
      .filter((rig) => !asked.has(rig))
      .forEach((rig) => {
        asked.add(rig)
        void ensure(rig).catch((e: unknown) => console.error(`${rig} did not load; keeping summer clothes`, e))
      })

  const worn = (who: CastId, s: Season): RigId => {
    const rig = rigFor(who, s)
    return failed.has(rig) ? who : rig
  }

  const spawn = (rig: RigId, onAttach?: (root: pc.Entity) => void): pc.Entity => {
    const root = new pc.Entity(rig)
    root.tags.add('cast')
    let live = mounted.get(rig)
    if (!live) {
      live = new Set()
      mounted.set(rig, live)
    }
    live.add(root)
    root.once('destroy', () => {
      destroyed.add(root)
      live.delete(root)
      if (live.size === 0) mounted.delete(rig)
    })
    wanted.set(root, { clip: 'idle', rate: 1 })
    const l = loaded.get(rig)
    if (l) attach(root, l, onAttach)
    else void ensure(rig).then((got) => attach(root, got, onAttach))
    return root
  }

  const play = (e: pc.Entity, clip: ClipId, rate: number): void => {
    wanted.set(e, { clip, rate })
    const body = bodies.get(e)
    const anim = body?.anim
    if (!anim) return
    crossfade(anim, playing.get(e), clip, rate, motion.reduced)
    playing.set(e, clip)
  }
  const reduceMotion = (on: boolean): void => {
    motion.reduced = on
  }

  const ready = async (): Promise<void> => {
    while (pending.size > 0) await Promise.all([...pending.values()])
  }

  return { spawn, play, dress, worn, reduceMotion, evictUnusedRigs, ready }
}
