import * as pc from 'playcanvas'
import type { CastId, ClipId } from './cast.ts'
import { castIds, clipIds, clipUrl, modelUrl } from './cast.ts'
import { loadContainer } from './props.ts'

export type Cast = Readonly<{
  spawn: (who: CastId) => pc.Entity
  play: (e: pc.Entity, clip: ClipId, rate: number) => void
  // Reduced motion (frontEnd.ts, reduced): clips change at once instead of blending.
  reduceMotion: (on: boolean) => void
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

type Loaded = Readonly<{ model: pc.Asset; clips: ReadonlyMap<ClipId, pc.AnimTrack> }>

const loadOne = async (app: pc.Application, base: string, who: CastId): Promise<Loaded> => {
  const [model, ...clipAssets] = await Promise.all([
    loadContainer(app, modelUrl(base, who)),
    ...clipIds.map((clip) => loadContainer(app, clipUrl(base, who, clip))),
  ])
  const clips = new Map(
    clipIds.map((clip, i) => [clip, (clipAssets[i].resource as pc.ContainerResource).animations[0].resource as pc.AnimTrack] as const),
  )
  return { model, clips }
}

const playing = new WeakMap<pc.Entity, ClipId>()

export const loadCast = async (app: pc.Application, base: string): Promise<Cast> => {
  const loaded = new Map(await Promise.all(castIds.map(async (who) => [who, await loadOne(app, base, who)] as const)))
  const motion = { reduced: false }
  const spawn = (who: CastId): pc.Entity => {
    const l = loaded.get(who)
    if (!l) throw new Error(`cast member ${who} not loaded`)
    const root = new pc.Entity(who)
    root.tags.add('cast')
    const body = (l.model.resource as pc.ContainerResource).instantiateRenderEntity({ castShadows: true, receiveShadows: true })
    root.addChild(body)
    body.addComponent('anim', { activate: true })
    l.clips.forEach((track, clip) => body.anim?.assignAnimation(clip, track))
    body.anim?.baseLayer?.play('idle')
    return root
  }
  const play = (e: pc.Entity, clip: ClipId, rate: number): void => {
    const body = e.children[0] as pc.Entity | undefined
    const anim = body?.anim
    if (!anim) return
    crossfade(anim, playing.get(e), clip, rate, motion.reduced)
    playing.set(e, clip)
  }
  const reduceMotion = (on: boolean): void => {
    motion.reduced = on
  }
  return { spawn, play, reduceMotion }
}
