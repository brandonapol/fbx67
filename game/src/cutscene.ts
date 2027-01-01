import type { Activity, ClipId } from './cast.ts'
import { clipFor } from './cast.ts'
import type { V3 } from './camera.ts'
import { FOV } from './camera.ts'
import type { SpaceId } from './levels.ts'
import type { Shot } from './render.ts'
import type { Vec } from './world.ts'
import { vec } from './world.ts'
import { PROLOGUE_CUTSCENES } from './cutscenes/prologue.ts'
import { ACT1_CUTSCENES } from './cutscenes/act1.ts'
import { ACT2_CUTSCENES } from './cutscenes/act2.ts'
import { ACT3_CUTSCENES } from './cutscenes/act3.ts'
import { ACT4_CUTSCENES } from './cutscenes/act4.ts'

export type Ease = 'cut' | 'linear' | 'smooth' | 'inOut'

export type CameraKey = Readonly<{
  at: number
  shot: Shot
  fov?: number
  ease?: Ease
}>

export type CameraTrack = readonly CameraKey[]

export type ActorMark = Readonly<{
  at: number
  actor: string
  pos: Vec
  facing: number
  y?: number
  clip?: ClipId
  activity?: Activity
  lookAt?: V3 | string
  move?: 'cut' | 'walk'
}>

export type ActorTrack = readonly ActorMark[]

export type LineCue = Readonly<{
  at: number
  duration: number
  speaker: string
  text: string
  voice?: string
}>

export type WorldCue = Readonly<{
  at: number
  kind: 'sfx' | 'fade' | 'prop' | 'light'
  id: string
  value?: number | boolean | string
}>

export type Cue = WorldCue

export type CutsceneHandoff = Readonly<{
  playerPos: Vec
  playerFacing: number
  note?: string
}>

export type CutsceneSpec = Readonly<{
  id: string
  space: SpaceId
  duration: number
  skippable: boolean
  camera: CameraTrack
  actors: ActorTrack
  lines: readonly LineCue[]
  cues: readonly Cue[]
  handoff: CutsceneHandoff
}>

export type EvalOptions = Readonly<{
  reduced?: boolean
}>

export type ActorPose = Readonly<{
  actor: string
  pos: Vec
  facing: number
  y?: number
  clip: ClipId
  activity?: Activity
  lookAt?: V3
  lookAtActor?: string
  speed: number
}>

export type CutsceneFrame = Readonly<{
  id: string
  t: number
  shot: Shot
  fov: number
  actors: readonly ActorPose[]
  line?: LineCue
  lines: readonly LineCue[]
  fade: number
  props: Readonly<Record<string, boolean>>
  light: Readonly<Record<string, number | boolean | string>>
  cues: readonly Cue[]
  done: boolean
}>

export type CutsceneState = Readonly<{
  id: string
  t: number
  prevT: number
  skipped?: true
  preview?: true
}>

const FALLBACK_SHOT: Shot = { eye: [0, 2, 4], at: [0, 1, 0] }
const EYE_OFFSET = 1.6
const MOVING_SPEED = 0.15

const clamp = (x: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, x))

const lerp = (a: number, b: number, u: number): number => a + (b - a) * u

const lerpV3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]

const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))

export const easeValue = (ease: Ease, u: number): number => {
  const x = clamp(u, 0, 1)
  if (ease === 'cut') return x >= 1 ? 1 : 0
  if (ease === 'linear') return x
  if (ease === 'smooth') return x * x * (3 - 2 * x)
  return x * x * x * (x * (x * 6 - 15) + 10)
}

const sortByAt = <T extends Readonly<{ at: number }>>(items: readonly T[]): readonly T[] =>
  items.map((item, i) => ({ item, i })).sort((a, b) => (a.item.at !== b.item.at ? a.item.at - b.item.at : a.i - b.i)).map((x) => x.item)

const evaluateCamera = (track: CameraTrack, t: number, reduced: boolean): Readonly<{ shot: Shot; fov: number }> => {
  if (track.length === 0) return { shot: FALLBACK_SHOT, fov: FOV }
  const keys = sortByAt(track)
  if (t <= keys[0]!.at) return { shot: keys[0]!.shot, fov: keys[0]!.fov ?? FOV }
  const last = keys[keys.length - 1]!
  if (t >= last.at) return { shot: last.shot, fov: last.fov ?? FOV }

  let idx = 0
  for (let i = 0; i < keys.length; i++) {
    if (keys[i]!.at <= t) idx = i
    else break
  }
  const prev = keys[idx]!
  const next = keys[idx + 1]
  if (!next || next.at <= prev.at) return { shot: prev.shot, fov: prev.fov ?? FOV }

  const ease: Ease = reduced ? 'cut' : (next.ease ?? 'cut')
  if (ease === 'cut') {
    const pick = t >= next.at ? next : prev
    return { shot: pick.shot, fov: pick.fov ?? FOV }
  }

  const u = (t - prev.at) / (next.at - prev.at)
  const k = easeValue(ease, u)
  const clock = prev.shot.clock ?? next.shot.clock
  const shot: Shot = clock
    ? { eye: lerpV3(prev.shot.eye, next.shot.eye, k), at: lerpV3(prev.shot.at, next.shot.at, k), clock }
    : { eye: lerpV3(prev.shot.eye, next.shot.eye, k), at: lerpV3(prev.shot.at, next.shot.at, k) }
  const fov = lerp(prev.fov ?? FOV, next.fov ?? FOV, k)
  return { shot, fov }
}

const defaultClip = (mark: ActorMark, speed: number): ClipId =>
  mark.clip ?? (speed > MOVING_SPEED ? 'walk' : clipFor({ speed: 0, sneaking: false, activity: mark.activity ?? 'stand', talking: false }))

const evaluateActorMarks = (marks: readonly ActorMark[], t: number): Readonly<{ pose: ActorPose; rawLookAt?: V3 | string }> => {
  const sorted = sortByAt(marks)
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!

  if (t <= first.at) {
    return {
      pose: {
        actor: first.actor,
        pos: first.pos,
        facing: first.facing,
        y: first.y,
        clip: defaultClip(first, 0),
        activity: first.activity,
        speed: 0,
      },
      rawLookAt: first.lookAt,
    }
  }
  if (t >= last.at) {
    return {
      pose: {
        actor: last.actor,
        pos: last.pos,
        facing: last.facing,
        y: last.y,
        clip: defaultClip(last, 0),
        activity: last.activity,
        speed: 0,
      },
      rawLookAt: last.lookAt,
    }
  }

  let idx = 0
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i]!.at <= t) idx = i
    else break
  }
  const prev = sorted[idx]!
  const next = sorted[idx + 1]
  if (!next || next.at <= prev.at || next.move !== 'walk') {
    const pick = next && t >= next.at ? next : prev
    return {
      pose: {
        actor: pick.actor,
        pos: pick.pos,
        facing: pick.facing,
        y: pick.y,
        clip: defaultClip(pick, 0),
        activity: pick.activity,
        speed: 0,
      },
      rawLookAt: pick.lookAt,
    }
  }

  const dt = next.at - prev.at
  const u = clamp((t - prev.at) / dt, 0, 1)
  const pos = vec(lerp(prev.pos.x, next.pos.x, u), lerp(prev.pos.z, next.pos.z, u))
  const y = prev.y !== undefined && next.y !== undefined ? lerp(prev.y, next.y, u) : (prev.y ?? next.y)
  const facing = prev.facing + wrapAngle(next.facing - prev.facing) * u
  const dist = Math.hypot(next.pos.x - prev.pos.x, next.pos.z - prev.pos.z)
  const speed = dt > 0 ? dist / dt : 0
  return {
    pose: {
      actor: prev.actor,
      pos,
      facing,
      y,
      clip: defaultClip(prev, speed),
      activity: prev.activity,
      speed,
    },
    rawLookAt: prev.lookAt ?? next.lookAt,
  }
}

const evaluateActors = (track: ActorTrack, t: number): readonly ActorPose[] => {
  const byActor = new Map<string, ActorMark[]>()
  for (const mark of track) {
    const list = byActor.get(mark.actor)
    if (list) list.push(mark)
    else byActor.set(mark.actor, [mark])
  }
  const resolved = Array.from(byActor.values()).map((marks) => evaluateActorMarks(marks, t))
  const posByActor = new Map<string, ActorPose>(resolved.map((r) => [r.pose.actor, r.pose]))
  return resolved.map(({ pose, rawLookAt }) => {
    if (rawLookAt === undefined) return pose
    if (typeof rawLookAt === 'string') {
      const target = posByActor.get(rawLookAt)
      return {
        ...pose,
        lookAtActor: rawLookAt,
        lookAt: target ? [target.pos.x, (target.y ?? 0) + EYE_OFFSET, target.pos.z] : undefined,
      }
    }
    return { ...pose, lookAt: rawLookAt }
  })
}

const evaluateCues = (
  cues: readonly Cue[],
  t: number,
): Readonly<{
  active: readonly Cue[]
  fade: number
  props: Readonly<Record<string, boolean>>
  light: Readonly<Record<string, number | boolean | string>>
}> => {
  const sorted = sortByAt(cues)
  const active = sorted.filter((c) => c.at <= t)
  let fade = 0
  const props: Record<string, boolean> = {}
  const light: Record<string, number | boolean | string> = {}

  for (const c of active) {
    if (c.kind === 'fade') {
      if (typeof c.value === 'number' && Number.isFinite(c.value)) fade = clamp(c.value, 0, 1)
      else if (typeof c.value === 'boolean') fade = c.value ? 1 : 0
    } else if (c.kind === 'prop') {
      props[c.id] = c.value === undefined ? true : Boolean(c.value)
    } else if (c.kind === 'light' && c.value !== undefined) {
      light[c.id] = c.value
    }
  }
  return { active, fade, props, light }
}

export const evaluateCutscene = (spec: CutsceneSpec, t: number, opts?: EvalOptions): CutsceneFrame => {
  const duration = Math.max(0, spec.duration)
  const clampedT = clamp(t, 0, duration)
  const done = t >= duration
  const { shot, fov } = evaluateCamera(spec.camera, clampedT, opts?.reduced === true)
  const actors = evaluateActors(spec.actors, clampedT)
  const lines = spec.lines.filter((l) => clampedT >= l.at && clampedT < l.at + l.duration)
  const line = lines.at(-1)
  const { active, fade, props, light } = evaluateCues(spec.cues, clampedT)
  return {
    id: spec.id,
    t: clampedT,
    shot,
    fov,
    actors,
    line,
    lines,
    fade,
    props,
    light,
    cues: active,
    done,
  }
}

// Edge-triggered cues fired when stepping from prevT to nextT. Skip mode runs state-affecting end cues (prop, fade,
// light) while omitting transient sfx cues.
export const firedCues = (
  spec: CutsceneSpec,
  prevT: number,
  nextT: number,
  opts?: Readonly<{ skip?: boolean }>,
): readonly Cue[] =>
  sortByAt(spec.cues).filter((c) => {
    if (c.at <= prevT || c.at > nextT) return false
    if (opts?.skip && c.kind === 'sfx') return false
    return true
  })

// Computes the relative head yaw in degrees toward a world target, clamped to a natural neck range.
export const headYawDeg = (pos: Vec, facing: number, target: V3, maxDeg = 45): number => {
  const dx = target[0] - pos.x
  const dz = target[2] - pos.z
  if (Math.hypot(dx, dz) < 1e-4) return 0
  const toTarget = Math.atan2(dx, dz)
  const relDeg = (wrapAngle(toTarget - facing) * 180) / Math.PI
  return clamp(relDeg, -maxDeg, maxDeg)
}

// Timestamps for a storyboard contact sheet: every camera keyframe, midpoints of eased camera moves, and the end frame.
export const storyboardTimestamps = (spec: CutsceneSpec): readonly number[] => {
  const duration = Math.max(0, spec.duration)
  const raw: number[] = [0, duration]
  const keys = sortByAt(spec.camera)
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!
    raw.push(clamp(k.at, 0, duration))
    if (i > 0) {
      const prev = keys[i - 1]!
      const ease = k.ease ?? 'cut'
      if (ease !== 'cut' && k.at > prev.at) raw.push(clamp((prev.at + k.at) / 2, 0, duration))
    }
  }
  const unique: number[] = []
  for (const t of raw.sort((a, b) => a - b)) {
    if (unique.length === 0 || Math.abs(t - unique[unique.length - 1]!) > 1e-3) unique.push(Number(t.toFixed(3)))
  }
  return unique
}

// Built-in cutscene registry for Act PRs (#587-#591) to register specs.
export const cutscenes = new Map<string, CutsceneSpec>([...PROLOGUE_CUTSCENES, ...ACT1_CUTSCENES, ...ACT2_CUTSCENES, ...ACT3_CUTSCENES, ...ACT4_CUTSCENES].map((s) => [s.id, s] as const))

export const registerCutscene = (spec: CutsceneSpec): CutsceneSpec => {
  cutscenes.set(spec.id, spec)
  return spec
}

export const unregisterCutscene = (id: string): boolean => cutscenes.delete(id)

export const hasCutscene = (id: string): boolean => cutscenes.has(id)

export const getCutscene = (id: string): CutsceneSpec => {
  const spec = cutscenes.get(id)
  if (!spec) throw new Error(`unknown cutscene: ${id}`)
  return spec
}

export const listCutscenes = (): readonly string[] => Array.from(cutscenes.keys())

export const startCutscene = (id: string, opts?: Readonly<{ t?: number; preview?: true }>): CutsceneState => {
  const spec = getCutscene(id)
  const duration = Math.max(0, spec.duration)
  if (opts?.t !== undefined) {
    const clampedT = clamp(opts.t, 0, duration)
    return { id, t: clampedT, prevT: clampedT, ...(opts.preview ? { preview: true as const } : {}) }
  }
  return { id, t: 0, prevT: -1, ...(opts?.preview ? { preview: true as const } : {}) }
}

export const stepCutscene = (state: CutsceneState, dt: number): CutsceneState => {
  const spec = getCutscene(state.id)
  const duration = Math.max(0, spec.duration)
  const rawNext = clamp(state.t + Math.max(0, dt), 0, duration)
  const nextT = duration - rawNext <= 1e-9 ? duration : rawNext
  return { ...state, prevT: state.t, t: nextT }
}

export const skipCutscene = (state: CutsceneState): CutsceneState => {
  const spec = getCutscene(state.id)
  if (!spec.skippable) return state
  const duration = Math.max(0, spec.duration)
  return { ...state, prevT: state.t, t: duration, skipped: true }
}

export const isCutsceneDone = (state: CutsceneState): boolean => state.t >= Math.max(0, getCutscene(state.id).duration)

export const cutsceneFade = (state: CutsceneState | undefined, opts?: EvalOptions): number =>
  state ? evaluateCutscene(getCutscene(state.id), state.t, opts).fade : 0
