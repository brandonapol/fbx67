import * as pc from 'playcanvas'
import { weather } from '../../text-game/src/story.ts'
import type { Clock } from '../../text-game/src/types.ts'
import type { Figure, Mark, Prop, Space } from './levels.ts'
import { centerOf, present, propsIn, seatAt, spaces, standAt } from './levels.ts'
import { stageOf } from './freezeup.ts'
import type { Pose } from './camera.ts'
import { FOV, NEAR } from './camera.ts'
import type { Lighting, LitSeason, Time } from './lighting.ts'
import type { Cast } from './characters.ts'
import { loadCast } from './characters.ts'
import { basisConfig, loadContainer, propUrl, spawnProp } from './props.ts'
import type { CastId, ClipId, RigId } from './cast.ts'
import { clipFor, playbackRate } from './cast.ts'
import { armsOf } from './oneHandPose.ts'
import type { ArmsView } from './slingRig.ts'
import { createArms } from './slingRig.ts'
import type { CarryView } from './carryRig.ts'
import { createCarry } from './carryRig.ts'
import { holdsLedger } from './landoffice.ts'
import type { Joint, Stance } from './periodFigure.ts'
import { STANDING, figureEntity, figureMaterial, partsOf, pivotOf } from './periodFigure.ts'
import { dusk, grades, lighting, skyColor, spaceSeason, storySeason, sunDirection, timeAt, timeOf } from './lighting.ts'
import type { Game } from './prologue.ts'
import { footY, hiding, inWorld, playerBody, playerClip, shows } from './prologue.ts'
import { OFFICER, PLAYER as FIGHTER, placed } from './barfight.ts'
import type { FightArms, FightView } from './fightBodies.ts'
import { createFightArms, createFightView, stand } from './fightBodies.ts'
import { tellFor } from './fightTells.ts'
import { scufflePlaced } from './huntingCabin.ts'
import type { CampView } from './campView.ts'
import { buildCamp } from './campView.ts'
import type { IceJamView } from './iceJamView.ts'
import { buildIceJam } from './iceJamView.ts'
import { DUSK_STEPS, PLANE_EXHAUST, SEASON as CAMP_WINTER, lightSpent } from './owensCamp.ts'
import { EMBERS, EMBER_SIZE, GLOW_HEIGHT, GLOW_RANGE, emberAt, firelight } from './fireGlow.ts'
import { CRUISER_EXHAUST } from './officerStop.ts'
import { HOSPITAL_LOT_EXHAUST } from './winterHospital.ts'
import type { DrawPrimitive, SkisView, SkylineView, SpotterPlaneView } from './skiView.ts'
import { attachSkis, buildPlume, buildSkyline, buildSlope, buildSpotterPlane, skiPose } from './skiView.ts'
import { gradeAt, terrainOf } from './skiing.ts'
import { SIGHT, plumes } from './searchSmoke.ts'
import type { GuitarPose } from './rhythmView.ts'
import { guitarPose, tolliverYaw } from './rhythmView.ts'
import type { WinterOpticsView } from './winterOpticsView.ts'
import { buildWinterOptics } from './winterOpticsView.ts'
import { boatIn } from './cabinRide.ts'
import { CRUISER_HULL, LIGHT_BAR, TRUCK_HULL, roadsideStage } from './roadsideStop.ts'
import { closeUp } from './knot.ts'
import { tieShot } from './bushStrip.ts'
import { lineMatchShot } from './curlysHangar.ts'
import type { Debris } from './hazards.ts'
import { DEBRIS, afloat, debrisAt } from './hazards.ts'
import { WATER_Y } from './highwater.ts'
import { flightLight, flying, litGold, planeAt, planeHull, restingIn } from './flight.ts'
import { CRASH_TIME, FIRE_AT, JAKE_ID, gliding, planeIn } from './engineOut.ts'
import { wreckShot } from './wreck.ts'
import { LUCY_ID, armShot, hurtOf, lucyOf, stanceOf } from './brokenArm.ts'
import { ALLOY, createSling } from './slingView.ts'
import { curlyAt } from './floatDock.ts'
import { PUFFS, breathAt } from './coldView.ts'
import type { Tells } from './survivalPlay.ts'
import type { CrowdView } from './crowdView.ts'
import { crowdFor, syncCrowd } from './crowdView.ts'
import { figuresOf, walkers } from './photoLab.ts'
import { poseAt as dutyPose } from './majorsCabinet.ts'
import { haloSpec } from './skyline.ts'
import type { HorizonLayerId } from './horizon.ts'
import { horizonAnchor, horizonMeshData, horizonVertexColors, shouldRenderHorizon } from './horizon.ts'
import { custodianAt, pageShot } from './recordsSearch.ts'
import type { Chimney } from './atmosphere.ts'
import { SMOKE_PUFFS_PER_CHIMNEY, breathPuff, chimneysFor, smokePuffAt } from './atmosphere.ts'
import type { Ceiling } from './ceilings.ts'
import { beamBoxes, ceilingVisible, ceilingsFor, pitchedMeshData } from './ceilings.ts'
import { WATER_TEX_SIZE, generateRippleNormalData, generateWaterRoughnessData, isFloodwaterProp, waterFlowOffset, waterSurfaceSpec, waterTileCount } from './waterSurface.ts'
import { snowLoadFor } from './snowLoad.ts'
import { carAt, figureAt } from './rashNight.ts'
import type { StrollerLoop, TrafficRoute } from './traffic.ts'
import { STROLLER_LOOPS, TRAFFIC_ROUTES, shouldRunTraffic, strollerPose, trafficPose, trafficProps } from './traffic.ts'
import { evaluateCutscene, getCutscene, headYawDeg } from './cutscene.ts'

const FAR_CLIP = 200

// The strip of aluminum in Lucy's hands at the wreck (brokenArm.ts).
const STRIP = 'strip'

// clock, on a probe capture only, shows the space at another hour of the story: its season is the story's for that
// date (timeAt in lighting.ts), so one shot can show the same town in July, the flood and freeze-up.
export type Shot = Readonly<{ eye: readonly [number, number, number]; at: readonly [number, number, number]; clock?: Clock }>

// The camera is written only by sync and pose. A held shot wins over the follow camera until pose(undefined).
export type View = Readonly<{
  app: pc.Application
  camera: pc.Entity
  // cold, in a survival run, is how the body shows it: the fog of the player's breath (coldView.ts).
  // reduced holds the barfight's tells still (fightTells.ts).
  sync: (g: Game, dt: number, cam: Pose, cold?: Tells, reduced?: boolean) => void
  pose: (shot: Shot | undefined) => void
  reset: () => void
  // Resolves once every pending on-demand cast model, async prop mesh, and prop texture bound into the current space has attached (probe.ts waits before capturing).
  ready: () => Promise<void>
  // The accessibility option that keeps Curly's sight cone on the ground at the survey camp (frontEnd.ts, Prefs).
  cone: (on: boolean) => void
  // Reduced-motion preference (frontEnd.ts, reduced): stills ambient camp motion, wreck fire/embers, floodwater
  // current ripples, softens idle/gesture clips, and swaps cast clips at once instead of blending (characters.ts).
  reduced: (on: boolean) => void
  groundAt: (x: number, y: number) => Readonly<{ x: number; z: number }> | undefined
  screenAt: (x: number, y: number, z: number) => Readonly<{ x: number; y: number }> | undefined
}>

const color = (hex: string, a = 1): pc.Color => {
  const n = parseInt(hex.slice(1), 16)
  return new pc.Color(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a)
}

const MIN_ROUGHNESS = 0.35

const material = (
  hex: string,
  opts: Readonly<{
    glow?: boolean
    opacity?: number
    additive?: boolean
    unlit?: boolean
    roughness?: number
    metalness?: number
    gloss?: number
  }> = {},
): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  m.diffuse = color(hex)
  m.gloss = opts.gloss ?? (opts.roughness !== undefined ? 1 - Math.max(MIN_ROUGHNESS, Math.min(1, opts.roughness)) : 0.15)
  m.metalness = opts.metalness ?? 0
  m.useMetalness = true
  if (opts.glow) {
    m.emissive = color(hex)
    m.emissiveIntensity = 1.4
  }
  if (opts.opacity !== undefined) {
    m.opacity = opts.opacity
    m.blendType = opts.additive ? pc.BLEND_ADDITIVEALPHA : pc.BLEND_NORMAL
    m.depthWrite = false
    if (opts.additive) {
      m.emissive = color(hex)
      m.emissiveIntensity = 0.6
      m.useLighting = false
      m.cull = pc.CULLFACE_NONE
    }
  }
  if (opts.unlit) {
    m.useLighting = false
    m.emissive = color(hex)
  }
  m.update()
  return m
}

const primitive = (
  parent: pc.Entity,
  type: 'box' | 'cylinder' | 'cone' | 'sphere' | 'capsule',
  hex: string,
  pos: readonly [number, number, number],
  size: readonly [number, number, number],
  opts: Readonly<{
    glow?: boolean
    shadows?: boolean
    opacity?: number
    additive?: boolean
    roughness?: number
    metalness?: number
    rot?: readonly [number, number, number]
  }> = {},
): pc.Entity => {
  const e = new pc.Entity(type)
  const translucent = opts.opacity !== undefined
  e.addComponent('render', { type, castShadows: translucent ? false : (opts.shadows ?? true), receiveShadows: !translucent })
  if (e.render)
    e.render.material = material(hex, {
      glow: opts.glow,
      opacity: opts.opacity,
      additive: opts.additive,
      roughness: opts.roughness,
      metalness: opts.metalness,
    })
  e.setLocalPosition(pos[0], pos[1], pos[2])
  e.setLocalScale(size[0], size[1], size[2])
  if (opts.rot) e.setLocalEulerAngles(opts.rot[0], opts.rot[1], opts.rot[2])
  parent.addChild(e)
  return e
}

// A piece of debris, drawn about its own center so it can be moved along its lane each frame.
const floating = (root: pc.Entity, d: Debris): pc.Entity => {
  const e = new pc.Entity(d.id)
  addProp(e, { box: { x: 0, z: 0, w: d.w, d: d.d }, h: d.h, y: -d.h / 2, color: d.color, shape: d.shape })
  root.addChild(e)
  return e
}

export const addProp = (
  root: pc.Entity,
  p: Prop,
  bindMesh?: (holder: pc.Entity, mesh: NonNullable<Prop['mesh']>) => void,
  bindTexture?: (mat: pc.StandardMaterial, path: string, tile?: readonly [number, number], uvOffset?: readonly [number, number]) => void,
): pc.Entity | undefined => {
  if (p.unseen || (p.solid && p.h < 0.02 && !p.texture && !p.glow)) return undefined
  if (p.mesh && bindMesh) {
    const holder = new pc.Entity(p.mesh.id)
    const [ox, oy, oz] = p.mesh.offset ?? [0, 0, 0]
    holder.setLocalPosition(p.box.x + ox, (p.y ?? 0) + oy, p.box.z + oz)
    if (p.mesh.yawDeg) holder.setLocalEulerAngles(0, p.mesh.yawDeg, 0)
    if (p.mesh.scale) holder.setLocalScale(p.mesh.scale[0], p.mesh.scale[1], p.mesh.scale[2])
    root.addChild(holder)
    bindMesh(holder, p.mesh)
    return holder
  }
  const y = (p.y ?? 0) + p.h / 2
  const pitch = p.pitch ?? 0
  const e = primitive(root, p.shape ?? 'box', p.color, [p.box.x, y, p.box.z], [p.box.w, p.h, p.box.d / Math.cos(pitch)], {
    glow: p.glow,
    shadows: !p.glow && !p.flat && p.opacity === undefined,
    opacity: p.opacity,
    additive: p.additive,
    roughness: p.roughness ?? p.rough,
    metalness: p.metalness,
    rot: p.rot,
  })
  if (pitch) e.setLocalEulerAngles((-pitch * 180) / Math.PI, 0, 0)
  if (p.texture && bindTexture && e.render?.material instanceof pc.StandardMaterial) bindTexture(e.render.material, p.texture, p.tile, p.uvOffset)
  if (p.light) {
    const g = new pc.Entity('prop')
    root.removeChild(e)
    g.addChild(e)
    const l = new pc.Entity('practical')
    l.addComponent('light', {
      type: 'omni',
      castShadows: false,
      color: color(p.light.color),
      intensity: p.light.intensity,
      range: p.light.range,
    })
    l.setLocalPosition(p.box.x, y + (p.light.offsetY ?? 0), p.box.z)
    g.addChild(l)
    root.addChild(g)
    return g
  }
  return e
}

// Builds a non-solid ceiling or pitched roof group: single-sided downward/inward faces, matte roughness, no shadow
// casting (so indoor sun fill stays balanced), and toggled off when an overhead camera sits above the ceiling.
const addCeiling = (app: pc.Application, root: pc.Entity, c: Ceiling): pc.Entity => {
  const group = new pc.Entity('ceiling')
  const gloss = Math.max(0, Math.min(1, 1 - c.roughness))
  const mat = material(c.color, { gloss })
  if (c.kind === 'flat') {
    const plane = new pc.Entity('ceiling-plane')
    plane.addComponent('render', { type: 'plane', castShadows: false, receiveShadows: true })
    if (plane.render) plane.render.material = mat
    plane.setLocalPosition(c.box.x, c.y, c.box.z)
    plane.setLocalEulerAngles(180, 0, 0)
    plane.setLocalScale(c.box.w, 1, c.box.d)
    group.addChild(plane)
    const beams = beamBoxes(c)
    if (beams.length > 0) {
      const beamMat = material(beams[0]!.color, { gloss })
      beams.forEach((b) => {
        const beam = new pc.Entity('ceiling-beam')
        beam.addComponent('render', { type: 'box', castShadows: false, receiveShadows: true })
        if (beam.render) beam.render.material = beamMat
        beam.setLocalPosition(b.x, b.y, b.z)
        beam.setLocalScale(b.w, b.h, b.d)
        group.addChild(beam)
      })
    }
  } else {
    const data = pitchedMeshData(c)
    const mesh = new pc.Mesh(app.graphicsDevice)
    mesh.setPositions([...data.positions])
    mesh.setNormals([...data.normals])
    mesh.setIndices([...data.indices])
    mesh.update()
    const roof = new pc.Entity('ceiling-pitched')
    roof.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)], castShadows: false, receiveShadows: true })
    group.addChild(roof)
  }
  root.addChild(group)
  return group
}

// The lab's people in Air Force blue, the duty sergeant's darker under his parka.
const UNIFORM: Readonly<Record<string, string>> = { clerk: '#4a5a78', airman: '#56688a', sergeant: '#2f3a4e', duty: '#56688a' }

export const figureY = (space: Space, f: Pick<Figure, 'at'>): number => standAt(space, f.at)

export type GuitarView = Readonly<{
  root: pc.Entity
  sync: (pose: GuitarPose) => void
}>

// 1967 acoustic guitar in Wade's hands while seated in the hotel bar (#542): muted spruce top, mahogany body/neck,
// rosewood fretboard, zero brands.
const SPRUCE = '#b89362'
const MAHOGANY = '#6a3e26'
const NECK = '#5c3722'
const FRETBOARD = '#2e221b'
const SOUNDHOLE = '#231a14'

export const attachGuitar = (parent: pc.Entity, draw: DrawPrimitive): GuitarView => {
  const root = new pc.Entity('guitar')
  root.setLocalPosition(0.02, 0.92, 0.25)
  root.setLocalEulerAngles(8, -10, 22)
  root.enabled = false
  parent.addChild(root)
  // Lower and upper bouts (mahogany sides/back + muted spruce soundboard).
  const lower = draw(root, 'cylinder', MAHOGANY, [-0.08, -0.02, 0], [0.36, 0.1, 0.36])
  lower.setLocalEulerAngles(90, 0, 0)
  const lowerTop = draw(root, 'cylinder', SPRUCE, [-0.08, -0.02, 0.048], [0.34, 0.012, 0.34])
  lowerTop.setLocalEulerAngles(90, 0, 0)
  const upper = draw(root, 'cylinder', MAHOGANY, [0.1, 0.02, 0], [0.27, 0.095, 0.27])
  upper.setLocalEulerAngles(90, 0, 0)
  const upperTop = draw(root, 'cylinder', SPRUCE, [0.1, 0.02, 0.046], [0.25, 0.012, 0.25])
  upperTop.setLocalEulerAngles(90, 0, 0)
  // Soundhole and bridge.
  const hole = draw(root, 'cylinder', SOUNDHOLE, [0.05, 0.01, 0.055], [0.095, 0.008, 0.095])
  hole.setLocalEulerAngles(90, 0, 0)
  draw(root, 'box', FRETBOARD, [-0.12, -0.02, 0.056], [0.032, 0.12, 0.012])
  // Neck, fretboard, and headstock extending toward Wade's left hand (+x).
  draw(root, 'box', NECK, [0.42, 0.04, 0.01], [0.48, 0.048, 0.028])
  draw(root, 'box', FRETBOARD, [0.4, 0.04, 0.028], [0.48, 0.046, 0.01])
  draw(root, 'box', NECK, [0.7, 0.045, 0.004], [0.13, 0.072, 0.022])
  return {
    root,
    sync: (p) => {
      root.enabled = p.visible
      if (p.visible) root.setLocalEulerAngles(8 + p.strumPitch, -10, 22)
    },
  }
}

// Where a seated figure sits: on the seat under them; else on a stool indoors, and on the ground out of doors.
const sittingAt = (space: Space, at: Figure['at']): Stance => {
  const seat = seatAt(space, at)
  return seat !== undefined ? { sit: true, seat } : space.interior ? { sit: true, seat: 0.45, stool: true } : { sit: true, seat: 0 }
}

// Conservative anatomical yaw clamp for cutscene head look-at (degrees, around world up).
export const MAX_HEAD_YAW_DEG = 24

type HeadLookState = { base: pc.Quat; applied: pc.Quat }
const headLookStates = new WeakMap<pc.GraphNode, HeadLookState>()

const sameQuat = (a: pc.Quat, b: pc.Quat, eps = 1e-5): boolean =>
  1 - Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w) <= eps

// Applies a bounded, non-accumulating world-up yaw offset to a skinned Head bone without tilting around arbitrary
// local bone axes or stretching the neck. Repeated calls on frozen frames reuse the saved animated base pose.
export const applyHeadLook = (head: pc.GraphNode, yawDeg: number): void => {
  const cur = head.getLocalRotation()
  const prev = headLookStates.get(head)
  const base = prev && sameQuat(cur, prev.applied) ? prev.base : cur.clone()
  const clamped = Math.max(-MAX_HEAD_YAW_DEG, Math.min(MAX_HEAD_YAW_DEG, yawDeg))
  if (Math.abs(clamped) < 1e-4) {
    head.setLocalRotation(base)
    headLookStates.set(head, { base, applied: base.clone() })
    return
  }
  const parentWorld = head.parent ? head.parent.getRotation() : pc.Quat.IDENTITY
  const invParent = parentWorld.clone().invert()
  const worldYaw = new pc.Quat().setFromAxisAngle(pc.Vec3.UP, clamped)
  const next = new pc.Quat().mul2(invParent, worldYaw)
  next.mul(parentWorld)
  next.mul(base)
  next.normalize()
  head.setLocalRotation(next)
  headLookStates.set(head, { base, applied: next.clone() })
}

// Guards seated actors against snapping upright through stools/chairs when a cutscene mark uses standing talk/wave.
export const cutsceneActorClip = (clip: ClipId, seatedActivity?: 'sit' | 'sitDrink'): ClipId =>
  seatedActivity !== undefined && (clip === 'talk' || clip === 'wave') ? seatedActivity : clip

// A seated figure has a standing one with it, for when the fight gets them up.
const settle = (e: pc.Entity, seated: boolean): void => {
  const [sit, stand] = ['sit', 'stand'].map((n) => e.findByName(n) as pc.Entity | null)
  if (!sit || !stand) return
  sit.enabled = seated
  stand.enabled = !seated
}

export const addFigure = (
  root: pc.Entity,
  space: Space,
  f: Figure,
  cast: Cast,
  device: pc.GraphicsDevice,
  season: LitSeason = 'summer',
): pc.Entity => {
  const e =
    f.cast !== undefined
      ? cast.spawn(cast.worn(f.cast, season))
      : (() => {
          const g = new pc.Entity(f.id)
          const m = figureMaterial()
          const stances = f.activity === 'sit' || f.activity === 'sitDrink' ? { sit: sittingAt(space, f.at), stand: STANDING } : { stand: STANDING }
          Object.entries(stances).forEach(([name, stance]) => g.addChild(figureEntity(device, name, partsOf(f.id, f, stance), m)))
          settle(g, 'sit' in stances)
          return g
        })()
  e.setLocalPosition(f.at.x, figureY(space, f), f.at.z)
  e.setLocalEulerAngles(0, (f.facing * 180) / Math.PI, 0)
  root.addChild(e)
  return e
}

// Soft ragged multi-lobe vapor alpha texture shared by cold breath and vehicle exhaust plumes.
const BREATH_TEX = 64
const LOBES = [[0.5, 0.52, 0.3], [0.34, 0.42, 0.22], [0.66, 0.38, 0.2], [0.6, 0.66, 0.24], [0.36, 0.68, 0.18], [0.76, 0.56, 0.14]] as const

const softVaporTexture = (device: pc.GraphicsDevice): pc.Texture => {
  const n = BREATH_TEX
  const px = new Uint8Array(n * n * 4).map((_, i) => {
    const [x, y] = [((Math.floor(i / 4) % n) + 0.5) / n, (Math.floor(i / 4 / n) + 0.5) / n]
    return i % 4 < 3 ? 255 : Math.round(255 * Math.min(1, LOBES.reduce((sum, [lx, ly, r]) => sum + 0.5 * Math.max(0, 1 - Math.hypot(x - lx, y - ly) / r), 0)))
  })
  return new pc.Texture(device, { name: 'vapor', width: n, height: n, format: pc.PIXELFORMAT_RGBA8, mipmaps: false, levels: [px] })
}

// The fog of a breath: soft ragged puffs that face the camera, off until a survival run draws them.
const buildBreath = (app: pc.Application, soft: pc.Texture): readonly Readonly<{ e: pc.Entity; m: pc.StandardMaterial }>[] =>
  Array.from({ length: PUFFS }, () => {
    const m = material('#eef3f8', { opacity: 0, unlit: true })
    m.opacityMap = soft
    m.opacityMapChannel = 'a'
    m.update()
    const e = new pc.Entity('breath')
    e.addComponent('render', { type: 'plane', castShadows: false, receiveShadows: false })
    if (e.render) e.render.material = m
    e.enabled = false
    app.root.addChild(e)
    return { e, m }
  })

// --- Rain streaks: slender, low-opacity, wind-angled instanced quads (1 draw call for all 220 streaks). ---

export const RAIN_STYLE = {
  count: 220,
  width: 0.008,
  length: 0.62,
  color: '#c4d2e0',
  opacity: 0.24,
  tiltDeg: 11,
  fallSpeed: 12,
  windX: 2.3,
  spanX: 24,
  spanZ: 18,
  ceiling: 9,
} as const

export type RainDrop = { x: number; y: number; z: number; scale: number; speed: number }

export const initRainDrops = (count: number = RAIN_STYLE.count): RainDrop[] =>
  Array.from({ length: count }, (_, i) => ({
    x: ((i * 7.31) % RAIN_STYLE.spanX) - RAIN_STYLE.spanX / 2,
    y: (i * 3.7) % RAIN_STYLE.ceiling,
    z: ((i * 5.17) % RAIN_STYLE.spanZ) - RAIN_STYLE.spanZ / 2,
    scale: 0.85 + ((i * 19) % 10) * 0.03,
    speed: 0.9 + ((i * 13) % 7) * 0.035,
  }))

export const stepRainDrop = (d: Readonly<RainDrop>, dt: number, reducedMotion = false): RainDrop => {
  if (reducedMotion || dt <= 0) return { ...d }
  const halfX = RAIN_STYLE.spanX / 2
  let y = d.y - dt * RAIN_STYLE.fallSpeed * d.speed
  let x = d.x + dt * RAIN_STYLE.windX * d.speed
  while (y < 0) y += RAIN_STYLE.ceiling
  while (x > halfX) x -= RAIN_STYLE.spanX
  while (x < -halfX) x += RAIN_STYLE.spanX
  return { ...d, x, y }
}

export const createRainMaterial = (): pc.StandardMaterial => {
  const m = material(RAIN_STYLE.color, { opacity: RAIN_STYLE.opacity, unlit: true })
  m.gloss = 0.05
  m.cull = pc.CULLFACE_NONE
  m.update()
  return m
}

const buildRainMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const hw = RAIN_STYLE.width / 2
  const hh = RAIN_STYLE.length / 2
  // Two crossed vertical quads so every streak reads as a thin translucent line from any viewing azimuth.
  const positions = [
    -hw, -hh, 0, hw, -hh, 0, hw, hh, 0, -hw, hh, 0,
    0, -hh, -hw, 0, -hh, hw, 0, hh, hw, 0, hh, -hw,
  ]
  const normals = [
    0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1,
    1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0,
  ]
  const indices = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]
  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setNormals(normals)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

type RainView = Readonly<{
  drops: RainDrop[]
  data: Float32Array
  vb: pc.VertexBuffer
  mesh: pc.Mesh
  dispose: () => void
}>

const writeRain = (rain: RainView, m: pc.Mat4, q: pc.Quat, s: pc.Vec3, v: pc.Vec3): void => {
  // Tilt along the fall direction (+windX, -fallSpeed) so streaks slant with the wind.
  q.setFromEulerAngles(0, 0, -RAIN_STYLE.tiltDeg)
  rain.drops.forEach((d, i) => {
    m.setTRS(v.set(d.x, d.y, d.z), q, s.set(1, d.scale, 1))
    rain.data.set(m.data, i * 16)
  })
  rain.vb.setData(rain.data)
}

const buildRain = (device: pc.GraphicsDevice, parent: pc.Entity): RainView => {
  const drops = initRainDrops()
  const data = new Float32Array(drops.length * 16)
  const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), drops.length, { usage: pc.BUFFER_DYNAMIC, data })
  const mesh = buildRainMesh(device)
  const mat = createRainMaterial()
  const mi = new pc.MeshInstance(mesh, mat)
  mi.setInstancing(vb, false)
  const e = new pc.Entity('rain-streaks')
  e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false })
  parent.addChild(e)
  const view: RainView = {
    drops,
    data,
    vb,
    mesh,
    dispose: () => {
      vb.destroy()
      mesh.destroy()
    },
  }
  writeRain(view, new pc.Mat4(), new pc.Quat(), new pc.Vec3(), new pc.Vec3())
  return view
}

// --- Cold vehicle exhaust plumes: soft layered rising vapor puffs replacing static cylinders. ---

export type ExhaustSource = Readonly<{
  at: readonly [number, number, number]
  drift: readonly [number, number, number]
  scale?: number
}>

export type ExhaustPuff = Readonly<{
  x: number
  y: number
  z: number
  size: number
  alpha: number
  spin: number
}>

export const EXHAUST_PUFFS = 6
export const EXHAUST_CYCLE = 2.8

export const exhaustSourcesFor = (id: Space['id']): readonly ExhaustSource[] =>
  id === 'street'
    ? [CRUISER_EXHAUST]
    : id === 'owensCamp'
      ? [PLANE_EXHAUST]
      : id === 'hospitalLot'
        ? HOSPITAL_LOT_EXHAUST
        : []

// Layered billowing exhaust puffs for an idling engine in sub-zero air: staggered along a continuous rise-and-expand
// cycle so the plume reads as soft rising vapor. Under reduced motion the puffs hold steady in a softer fixed trail.
export const exhaustAt = (src: ExhaustSource, t: number, reducedMotion = false): readonly ExhaustPuff[] => {
  const s = src.scale ?? 1
  const [ox, oy, oz] = src.at
  const [dx, dy, dz] = src.drift
  return Array.from({ length: EXHAUST_PUFFS }, (_, i) => {
    const phase = reducedMotion ? (i + 0.5) / EXHAUST_PUFFS : (((t / EXHAUST_CYCLE + i / EXHAUST_PUFFS) % 1) + 1) % 1
    const sway = Math.sin(phase * Math.PI * 2 + i * 1.7) * 0.08 * phase * s
    const rise = phase ** 0.85
    const fadeIn = Math.min(1, phase / 0.16)
    const fadeOut = (1 - phase) ** 1.35
    const alpha = 0.44 * fadeIn * fadeOut * (reducedMotion ? 0.72 : 1)
    return {
      x: ox + dx * phase * s + sway,
      y: oy + dy * rise * s,
      z: oz + dz * phase * s - sway * 0.6,
      size: (0.2 + 0.62 * phase) * s,
      alpha,
      spin: i * 67 + (reducedMotion ? 0 : phase * 40),
    }
  })
}

type ExhaustPlume = Readonly<{
  src: ExhaustSource
  puffs: readonly Readonly<{ e: pc.Entity; m: pc.StandardMaterial }>[]
}>

const buildExhaust = (root: pc.Entity, sources: readonly ExhaustSource[], soft: pc.Texture): readonly ExhaustPlume[] =>
  sources.map((src, si) => ({
    src,
    puffs: Array.from({ length: EXHAUST_PUFFS }, (_, pi) => {
      const m = material('#dfe6ec', { opacity: 0, unlit: true })
      m.opacityMap = soft
      m.opacityMapChannel = 'a'
      m.update()
      const e = new pc.Entity(`exhaust-${si}-${pi}`)
      e.addComponent('render', { type: 'plane', castShadows: false, receiveShadows: false })
      if (e.render) e.render.material = m
      root.addChild(e)
      return { e, m }
    }),
  }))

// The sky cubemap's face size: big enough that the sun's halo is a smooth gradient, small enough to build per space.
const SKY_FACE = 128

// Face directions in the WebGL cubemap order (+x, -x, +y, -y, +z, -z), for u and v in -1..1 (v down the face).
const faceDir = [
  (u: number, v: number) => [1, -v, -u],
  (u: number, v: number) => [-1, -v, u],
  (u: number, v: number) => [u, 1, v],
  (u: number, v: number) => [u, -1, -v],
  (u: number, v: number) => [u, -v, 1],
  (u: number, v: number) => [-u, -v, -1],
] as const

const paintSky = (px: Uint8Array, face: number, l: Lighting): Uint8Array => {
  const n = SKY_FACE
  const dir = faceDir[face]!
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = dir(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1)
      const len = Math.hypot(d[0], d[1], d[2])
      const c = skyColor(l, [d[0] / len, d[1] / len, d[2] / len])
      const i = (y * n + x) * 4
      px[i] = Math.round(c[0] * 255)
      px[i + 1] = Math.round(c[1] * 255)
      px[i + 2] = Math.round(c[2] * 255)
      px[i + 3] = 255
    }
  }
  return px
}

const skyCubemap = (device: pc.GraphicsDevice, l: Lighting): pc.Texture => {
  const n = SKY_FACE
  const levels = faceDir.map((_, face) => paintSky(new Uint8Array(n * n * 4), face, l))
  return new pc.Texture(device, {
    name: 'sky',
    cubemap: true,
    width: n,
    height: n,
    format: pc.PIXELFORMAT_SRGBA8,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [levels],
  })
}

// Point the light's -Y (its direction of travel) away from the sun.
const aimSun = (sun: pc.Entity, l: Lighting): void => {
  const d = sunDirection(l)
  const axis = new pc.Vec3(d[2], 0, -d[0])
  const q = new pc.Quat()
  if (axis.length() > 1e-6) q.setFromAxisAngle(axis.normalize(), (Math.acos(Math.min(1, d[1])) * 180) / Math.PI)
  sun.setRotation(q)
}

// Outdoors the sun gets three cascades over the shadow distance, at 2048 px each (a 4096 px atlas); indoors one.
const shadowsFor = (outdoor: boolean, l: Lighting) => ({
  castShadows: l.sunUp,
  numCascades: outdoor ? 3 : 1,
  shadowResolution: outdoor ? 4096 : 2048,
  shadowDistance: outdoor ? 90 : 40,
})

const applyGrade = (frame: pc.CameraFrame, l: Lighting): void => {
  const g = grades[l.grade]
  frame.grading.enabled = true
  frame.grading.brightness = g.brightness * (l.exposure ?? 1)
  frame.grading.contrast = g.contrast
  frame.grading.saturation = g.saturation
  frame.grading.tint = color(g.tint)
  frame.vignette.intensity = g.vignette
  frame.vignette.inner = 0.55
  frame.vignette.outer = 1.3
  frame.vignette.curvature = 0.6
  frame.update()
}

// The light's colors and strength alone, which the dig's dusk moves while the space stays as it is.
const applyTones = (app: pc.Application, sun: pc.Entity, l: Lighting): void => {
  // The sky's fill is exposed down less than the sun (to the power 0.37): under a high sun the open sky
  // lights the shade more, and shade under spruce is not black.
  const fill = color(l.ambient)
  const lift = (l.exposure ?? 1) ** -0.63
  app.scene.ambientLight = new pc.Color(fill.r * lift, fill.g * lift, fill.b * lift)
  app.scene.fog.color = color(l.fog)
  if (sun.light) {
    sun.light.color = color(l.sun)
    sun.light.intensity = l.sunIntensity
  }
}

const applyLighting = (app: pc.Application, sun: pc.Entity, lamp: pc.Entity, frame: pc.CameraFrame, l: Lighting, outdoor: boolean): void => {
  const old = app.scene.skybox
  app.scene.skybox = skyCubemap(app.graphicsDevice, l)
  old?.destroy()
  applyTones(app, sun, l)
  app.scene.fog.type = pc.FOG_LINEAR
  app.scene.fog.start = l.fogStart
  app.scene.fog.end = l.fogEnd
  if (sun.light) Object.assign(sun.light, shadowsFor(outdoor, l))
  aimSun(sun, l)
  lamp.enabled = l.lamp !== undefined
  if (l.lamp && lamp.light) {
    lamp.light.color = color(l.lamp.color)
    lamp.light.intensity = l.lamp.intensity
    lamp.light.range = l.lamp.range
    lamp.setLocalPosition(l.lamp.at[0], l.lamp.at[1], l.lamp.at[2])
  }
  applyGrade(frame, l)
}

// The fog end plus a 20% margin (docs/art/README.md, "Beyond the play area"), never nearer than the blockout's 200 m.
export const farClipFor = (l: Lighting): number => Math.max(FAR_CLIP, l.fogEnd * 1.2)

type Built = Readonly<{
  id: Space['id']
  root: pc.Entity
  figures: ReadonlyMap<string, pc.Entity>
  // The survey camp's terrain, plants, structures and Curly at work (campView.ts).
  camp?: CampView
  // The distant skyline shell rendered on its own background layer before the world (skyline.ts, skiView.ts).
  skyline?: SkylineView
  // The bush spotter plane circling Lucy's stamped X during the Act 3 ski search (skiView.ts, spotterPlane.ts).
  spotter?: SpotterPlaneView
  // Deep-winter atmospheric optics: sun dogs, 22° halo, light pillars, diamond dust, and spindrift (winterOptics.ts).
  winterOptics?: WinterOpticsView
  // The breakup river & ice jam's painterly ice pans, flowing lead, slabs, snags and fuse ember (iceJamView.ts).
  iceJam?: IceJamView
  rain?: RainView
  // The rain falls in a box that goes where the player goes, so it is overhead anywhere in a town-sized space.
  rainRoot: pc.Entity
  // Layered rising exhaust vapor plumes for idling vehicles in sub-zero spaces.
  exhaust: readonly ExhaustPlume[]
  // The skiff in the flood, which carries the hooded man and, once he climbs in, Owen; Eli's riverboat to the cabin.
  boat?: pc.Entity
  // Curly's floatplane: moored at the float downtown, and on the flight north over town and down at the camp.
  plane?: pc.Entity
  // The patrol car on Cushman on the rash plan's walk (rashNight.ts).
  patrol?: pc.Entity
  // Living 1967 downtown Fairbanks cruising traffic and sidewalk strollers (traffic.ts).
  traffic: readonly (readonly [pc.Entity, TrafficRoute])[]
  strollers: readonly Readonly<{ e: pc.Entity; legs: readonly pc.Entity[]; loop: StrollerLoop }>[]
  // Barnette's roadside stop on the highway: the borrowed truck, the cruiser and its two lamps (roadsideStop.ts).
  roadside?: Readonly<{ truck: pc.Entity; cruiser: pc.Entity; red: pc.Entity; blue: pc.Entity }>
  // The long night's fire at the wreck: its light and its embers (fireGlow.ts).
  fire?: FireView
  // How much of the dig's daylight is spent (owensCamp.ts, lightSpent), as it is lit now.
  spent: number
  // Whether it is lit by the flight's gold over town (flight.ts, flightLight).
  gold: boolean
  // What comes down the flooded town's streets on the water (hazards.ts).
  debris: readonly (readonly [pc.Entity, Debris])[]
  weather: string
  time: Time
  toggles: readonly (readonly [pc.Entity, Prop['while']])[]
  // Overhead ceilings and pitched roofs, toggled off when an overhead camera sits above them (ceilings.ts).
  ceilings: readonly (readonly [pc.Entity, Ceiling])[]
  // Subtle low-opacity additive smoke shafts that gently breathe unless reduced motion is active.
  shafts: readonly Readonly<{ mat: pc.StandardMaterial; base: number; phase: number }>[]
  // The photo lab's people on the base, drawn where their rounds have them while the run is on (photoLab.ts).
  labMen: ReadonlyMap<string, pc.Entity>
  custodian: pc.Entity | undefined
  // Whether deep-winter breath vapor is active in this space (lighting.ts, l.breath).
  breath: boolean
  // Chimney smoke puffs rising above downtown roofs from freeze-up through deep winter (atmosphere.ts).
  smoke: readonly (readonly [pc.Entity, Chimney, number])[]
  // The barfight in the Silver Pan: arms, bottles and rack, smoke, the stove's grate, the headlights (fightBodies.ts).
  fight?: FightView
  // Animated muddy floodwater materials and procedural textures owned by this built space (waterSurface.ts).
  waterMats: readonly pc.StandardMaterial[]
  textures: readonly pc.Texture[]
}>

type FireView = Readonly<{ root: pc.Entity; light: pc.Entity; embers: readonly pc.Entity[] }>

// The light and the embers of the wreck's fire, under one root that is on only while it burns. The embers share one
// material, each with its own opacity; all of it goes with the space's root (dispose).
const buildFire = (parent: pc.Entity): FireView => {
  const root = new pc.Entity('fire')
  root.setLocalPosition(FIRE_AT.x, 0, FIRE_AT.z)
  const light = new pc.Entity('firelight')
  light.addComponent('light', { type: 'omni', castShadows: false, range: GLOW_RANGE })
  light.setLocalPosition(0, GLOW_HEIGHT, 0)
  root.addChild(light)
  const glow = material('#ff9a3a', { glow: true, opacity: 1 })
  const embers = Array.from({ length: EMBERS }, () => {
    const e = new pc.Entity('ember')
    e.addComponent('render', { type: 'box', castShadows: false, receiveShadows: false, material: glow })
    e.setLocalScale(EMBER_SIZE, EMBER_SIZE, EMBER_SIZE)
    root.addChild(e)
    return e
  })
  parent.addChild(root)
  return { root, light, embers }
}

const syncFire = (f: FireView, burning: boolean, t: number, calm: boolean): void => {
  f.root.enabled = burning
  if (!burning) return
  const l = firelight(t, calm)
  if (f.light.light) {
    f.light.light.color = color(l.color)
    f.light.light.intensity = l.intensity
  }
  f.embers.forEach((e, i) => {
    const m = emberAt(i, t, calm)
    e.setLocalPosition(m.x, m.y, m.z)
    e.render?.meshInstances.forEach((mi) => mi.setParameter('material_opacity', m.alpha))
  })
}

// The roadside stop's vehicles, each in its own frame like the boats (boat.ts), placed every frame by sync.
// The patrol car on Cushman (rashNight.ts): the cruiser, its headlamps, and their light on the snow ahead of it.
const buildPatrol = (root: pc.Entity): pc.Entity => {
  const e = new pc.Entity('patrol')
  const lamps: readonly Prop[] = [-0.65, 0.65].map((x) => ({ box: { x, z: 2.5, w: 0.3, d: 0.06 }, h: 0.2, y: 0.65, color: '#fff0c8', glow: true }))
  const beam: Prop = { box: { x: 0, z: 8.5, w: 5, d: 11 }, h: 0.01, y: 0.07, color: '#d8c99a', glow: true, flat: true }
  ;[...CRUISER_HULL, ...lamps, beam].forEach((p) => addProp(e, p))
  root.addChild(e)
  return e
}

const buildRoadside = (root: pc.Entity) => {
  const vehicle = (name: string, hull: readonly Prop[]) => {
    const e = new pc.Entity(name)
    hull.forEach((p) => addProp(e, p))
    root.addChild(e)
    return e
  }
  const truck = vehicle('truck', TRUCK_HULL)
  const cruiser = vehicle('cruiser', CRUISER_HULL)
  const lamp = (p: Prop) => {
    const e = new pc.Entity('lamp')
    addProp(e, p)
    cruiser.addChild(e)
    return e
  }
  return { truck, cruiser, red: lamp(LIGHT_BAR.red), blue: lamp(LIGHT_BAR.blue) }
}

export type WadeRigs = {
  arms?: ArmsView
  carry?: CarryView
  guitar?: GuitarView
  skis?: SkisView
  fight?: FightArms
}

export type PlayerPool = Readonly<{
  wade: WadeRigs
  entities: ReadonlyMap<CastId, Readonly<{ rig: RigId; e: pc.Entity }>>
  evict: (incoming: CastId | undefined, season: LitSeason, keep: Set<RigId>) => void
  forWho: (who: CastId | undefined, season: LitSeason) => pc.Entity | undefined
}>

// One entity per cast member the player has been; only the story's pov is in the world. When the season changes what
// they wear, or an evicted rig reloads on demand, the entity is spawned disabled and Wade's bone-dependent rigs attach
// once the skeleton arrives so a pending load never throws or orphans a visible entity at the origin.
export const createPlayers = (app: pc.AppBase, cast: Cast, draw = primitive): PlayerPool => {
  const players = new Map<CastId, Readonly<{ rig: RigId; e: pc.Entity }>>()
  const wade: WadeRigs = {}
  const clearWade = (): void => {
    wade.arms = undefined
    wade.carry = undefined
    wade.guitar = undefined
    wade.skis = undefined
    wade.fight = undefined
  }
  const evict = (incoming: CastId | undefined, season: LitSeason, keep: Set<RigId>): void => {
    const incomingRig = incoming ? cast.worn(incoming, season) : undefined
    if (incomingRig) keep.add(incomingRig)
    players.forEach(({ rig, e }, id) => {
      if (id === incoming && rig === incomingRig) return
      e.destroy()
      players.delete(id)
      if (id === 'wade') clearWade()
    })
  }
  const forWho = (who: CastId | undefined, season: LitSeason): pc.Entity | undefined => {
    players.forEach(({ e }, id) => {
      if (id !== who) e.enabled = false
    })
    if (!who) return undefined
    const rig = cast.worn(who, season)
    const had = players.get(who)
    if (had?.rig === rig) return had.e
    had?.e.destroy()
    if (who === 'wade') clearWade()
    const attachWade = (root: pc.Entity): void => {
      // The carry first: it reads the rig at rest and leaves it so.
      wade.carry = createCarry(root, draw)
      wade.fight = createFightArms(root)
      wade.arms = createArms(app, root, draw)
    }
    const e = cast.spawn(rig, who === 'wade' ? attachWade : undefined)
    e.enabled = false
    app.root.addChild(e)
    players.set(who, { rig, e })
    if (who === 'wade') {
      wade.guitar = attachGuitar(e, draw)
      wade.skis = attachSkis(e, draw)
    }
    return e
  }
  return { wade, entities: players, evict, forWho }
}

export const createView = async (canvas: HTMLCanvasElement, base: string, season: LitSeason): Promise<View> => {
  const app = new pc.Application(canvas, {
    mouse: new pc.Mouse(canvas),
    touch: new pc.TouchDevice(canvas),
    keyboard: new pc.Keyboard(window),
  })
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW)
  app.setCanvasResolution(pc.RESOLUTION_AUTO)
  window.addEventListener('resize', () => app.resizeCanvas())

  // Two-pass layer order (docs/art/README.md, "Beyond the play area"): skybox, then the distant skyline shell (drawn
  // back-to-front without writing depth), then the world pass so playable geometry always draws cleanly in front.
  const layers = app.scene.layers
  const skyboxLayer = layers.getLayerById(pc.LAYERID_SKYBOX)!
  const skylineLayer = new pc.Layer({ name: 'Skyline', opaqueSortMode: pc.SORTMODE_MANUAL })
  layers.removeOpaque(skyboxLayer)
  layers.insertOpaque(skyboxLayer, 0)
  layers.insertOpaque(skylineLayer, 1)
  layers.insertTransparent(skylineLayer, 2)

  const camera = new pc.Entity('camera')
  camera.addComponent('camera', {
    fov: FOV,
    nearClip: NEAR,
    farClip: FAR_CLIP,
    layers: [pc.LAYERID_WORLD, pc.LAYERID_DEPTH, pc.LAYERID_SKYBOX, skylineLayer.id, pc.LAYERID_UI, pc.LAYERID_IMMEDIATE],
  })
  app.root.addChild(camera)

  // HDR scene, ACES tonemapping, a little bloom on emissives and the sun, then the grade and vignette per band.
  const frame = new pc.CameraFrame(app, camera.camera as pc.CameraComponent)
  frame.rendering.toneMapping = pc.TONEMAP_ACES
  frame.bloom.intensity = 0.015
  frame.bloom.blurLevel = 12

  const sun = new pc.Entity('sun')
  sun.addComponent('light', {
    type: 'directional',
    castShadows: true,
    shadowType: pc.SHADOW_PCF5_32F,
    cascadeDistribution: 0.6,
    shadowBias: 0.3,
    normalOffsetBias: 0.05,
  })
  app.root.addChild(sun)

  const lamp = new pc.Entity('lamp')
  lamp.addComponent('light', { type: 'omni', castShadows: false })
  app.root.addChild(lamp)

  const vaporTex = softVaporTexture(app.graphicsDevice)
  const breath = buildBreath(app, vaporTex)

  pc.basisInitialize(basisConfig(base))

  // Translucent atmospheric halo around the active practical lamp (4 m sodium halo in -40°F ice fog, #471).
  const haloMat = material('#ff9a3c', { opacity: 0.28, unlit: true })
  haloMat.blendType = pc.BLEND_ADDITIVE
  haloMat.update()
  const lampHalo = new pc.Entity('lampHalo')
  lampHalo.addComponent('render', { type: 'sphere', castShadows: false, receiveShadows: false })
  if (lampHalo.render) lampHalo.render.material = haloMat
  lampHalo.enabled = false
  app.root.addChild(lampHalo)

  // Deep-winter player breath vapor puff (l.breath === true, #471): soft ragged billboard using vaporTex.
  const breathMat = material('#dce4ee', { opacity: 0.18, unlit: true })
  breathMat.opacityMap = vaporTex
  breathMat.opacityMapChannel = 'a'
  breathMat.depthWrite = false
  breathMat.cull = pc.CULLFACE_NONE
  breathMat.update()
  const breathEntity = new pc.Entity('breath')
  breathEntity.addComponent('render', { type: 'plane', castShadows: false, receiveShadows: false })
  if (breathEntity.render) breathEntity.render.material = breathMat
  breathEntity.enabled = false
  app.root.addChild(breathEntity)

  // Distant Fairbanks mountain range horizon (#597): Delta Range / Alaska Range on south (+z) and White Mountains
  // on north (-z), plus a nearer foothill layer (2 draw calls total, rendered on skylineLayer before the world).
  const horizonMat = new pc.StandardMaterial()
  horizonMat.diffuse = new pc.Color(0, 0, 0)
  horizonMat.emissive = new pc.Color(1, 1, 1)
  horizonMat.emissiveVertexColor = true
  horizonMat.useLighting = false
  horizonMat.useFog = false
  horizonMat.depthTest = false
  horizonMat.depthWrite = false
  horizonMat.cull = pc.CULLFACE_NONE
  horizonMat.update()

  const horizonLayers: readonly HorizonLayerId[] = ['mountains', 'foothills']
  const horizonMeshes = horizonLayers.map((layer, idx) => {
    const data = horizonMeshData(layer)
    const mesh = new pc.Mesh(app.graphicsDevice)
    mesh.setPositions([...data.positions])
    mesh.setNormals([...data.normals])
    mesh.setColors([...data.colors], 4)
    mesh.setIndices([...data.indices])
    mesh.update()
    const mi = new pc.MeshInstance(mesh, horizonMat)
    mi.cull = false
    // Draw far mountains first (-2), then foothills (-1), behind search's SKYLINE_RINGS (0..2) and world pass.
    mi.drawOrder = idx - 2
    return { layer, data, mesh, mi }
  })
  const horizonRoot = new pc.Entity('horizon')
  horizonRoot.addComponent('render', {
    meshInstances: horizonMeshes.map((h) => h.mi),
    castShadows: false,
    receiveShadows: false,
    layers: [skylineLayer.id],
  })
  horizonRoot.enabled = false
  app.root.addChild(horizonRoot)

  const syncHorizonLighting = (l: Lighting, space: Space): void => {
    const show = shouldRenderHorizon(space)
    horizonRoot.enabled = show
    if (!show) return
    for (const h of horizonMeshes) {
      h.mesh.setPositions([...h.data.positions])
      h.mesh.setNormals([...h.data.normals])
      h.mesh.setColors([...horizonVertexColors(h.layer, l, h.data.segments)], 4)
      h.mesh.setIndices([...h.data.indices])
      h.mesh.update()
    }
  }

  const syncHorizonPos = (eye: readonly [number, number, number]): void => {
    if (!horizonRoot.enabled) return
    const [hx, hy, hz] = horizonAnchor(eye)
    horizonRoot.setLocalPosition(hx, hy, hz)
  }
  const cast = await loadCast(app, base, season)
  // Cache loaded procedural / CC0 prop .glb containers so each kit piece downloads once per session.
  const propAssets = new Map<string, Promise<pc.Asset>>()
  const loadPropAsset = (id: string): Promise<pc.Asset> => {
    const had = propAssets.get(id)
    if (had) return had
    const p = loadContainer(app, propUrl(base, id))
    propAssets.set(id, p)
    return p
  }
  const pendingProps = new Set<Promise<void>>()
  const bindMesh = (holder: pc.Entity, mesh: NonNullable<Prop['mesh']>): void => {
    const task = loadPropAsset(mesh.id).then((asset) => {
      if (!holder.parent) return
      holder.addChild(spawnProp(asset, mesh.id))
    })
    pendingProps.add(task)
    task.finally(() => pendingProps.delete(task)).catch(() => {})
  }
  // Cache loaded diffuse textures for textured props (framed photos, survey plats, painterly floor albedos).
  const textures = new Map<string, Promise<pc.Texture>>()
  const loadTexture = (path: string): Promise<pc.Texture> => {
    const had = textures.get(path)
    if (had) return had
    const p = new Promise<pc.Texture>((resolve, reject) => {
      app.assets.loadFromUrl(`${base}${path}`, 'texture', (err, asset) => {
        if (err || !asset?.resource) reject(err ?? new Error(`failed to load texture ${path}`))
        else resolve(asset.resource as pc.Texture)
      })
    })
    textures.set(path, p)
    return p
  }
  const pendingTextures = new Set<Promise<void>>()
  const bindTexture = (mat: pc.StandardMaterial, path: string, tile?: readonly [number, number], uvOffset?: readonly [number, number]): void => {
    const p = loadTexture(path)
      .then((tex) => {
        if (tile) {
          tex.addressU = pc.ADDRESS_REPEAT
          tex.addressV = pc.ADDRESS_REPEAT
          mat.diffuseMapTiling = new pc.Vec2(tile[0], tile[1])
        }
        if (uvOffset) mat.diffuseMapOffset = new pc.Vec2(uvOffset[0], uvOffset[1])
        mat.diffuseMap = tex
        mat.update()
      })
      .finally(() => {
        pendingTextures.delete(p)
      })
    pendingTextures.add(p)
  }
  const ready = async (): Promise<void> => {
    await cast.ready()
    while (pendingProps.size > 0 || pendingTextures.size > 0) {
      await Promise.all([...pendingProps, ...pendingTextures])
    }
  }
  const playerPool = createPlayers(app, cast, primitive)
  // Wade's one-handed arms, held over his clips every drawn frame: the clips move on under the pause menu, where sync
  // does not run (slingRig.ts). Also his hotel-bar acoustic guitar and Act 3 cross-country skis (#542).
  // In the barfight both his hands are his own, and so are Curly's (fightBodies.ts).
  const { wade } = playerPool
  app.on('update', () => {
    wade.arms?.hold()
    wade.carry?.hold()
    state.built?.fight?.hold()
  })

  // A sky being repainted in place, a face a frame, as the dig's light goes: a whole one at once would drop a frame.
  const sky: { painting?: Readonly<{ l: Lighting; face: number }> } = {}

  const paintNext = (): void => {
    const p = sky.painting
    const tex = app.scene.skybox
    if (!p || !tex) return
    paintSky(tex.lock({ face: p.face }) as Uint8Array, p.face, p.l)
    tex.unlock()
    sky.painting = p.face + 1 < faceDir.length ? { l: p.l, face: p.face + 1 } : undefined
  }

  const lightOf = (g: Game, t: Time, spent: number): Lighting =>
    flightLight(dusk(lighting(g.space, t.season, weather(g.story), t.clock), spent), g.flight)

  const spentIn = (g: Game): number => (g.space === 'owensCamp' && g.dig ? lightSpent(g.dig) : 0)

  const sling = createSling(app.root, primitive)

  const light = (l: Lighting, space: Space): void => {
    sky.painting = undefined
    applyLighting(app, sun, lamp, frame, l, !space.interior)
    if (camera.camera) camera.camera.farClip = space.id === 'search' ? Math.max(SIGHT, farClipFor(l)) : farClipFor(l)
    state.built?.skyline?.setLighting(l)
    syncHorizonLighting(l, space)
    const halo = haloSpec(l)
    lampHalo.enabled = halo !== undefined
    if (halo) {
      lampHalo.setLocalPosition(halo.at[0], halo.at[1], halo.at[2])
      lampHalo.setLocalScale(halo.diameter, halo.diameter, halo.diameter)
      const c = color(halo.color)
      haloMat.diffuse = c
      haloMat.emissive = c
      haloMat.opacity = halo.opacity
      haloMat.update()
    }
    state.built?.winterOptics?.setLighting(l)
  }

  const rgbaTexture = (name: string, data: Uint8Array, size = WATER_TEX_SIZE): pc.Texture => {
    const tex = new pc.Texture(app.graphicsDevice, {
      name,
      width: size,
      height: size,
      format: pc.PIXELFORMAT_RGBA8,
      mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR,
      magFilter: pc.FILTER_LINEAR,
      addressU: pc.ADDRESS_REPEAT,
      addressV: pc.ADDRESS_REPEAT,
    })
    const dst = tex.lock() as Uint8Array
    dst.set(data)
    tex.unlock()
    return tex
  }

  const waterMaterial = (l: Lighting, w: number, d: number, textures: pc.Texture[]): pc.StandardMaterial => {
    const spec = waterSurfaceSpec(l)
    const normalTex = rgbaTexture('floodwater-normal', generateRippleNormalData())
    const roughTex = rgbaTexture('floodwater-roughness', generateWaterRoughnessData(spec.roughness, spec.roughnessVariance))
    textures.push(normalTex, roughTex)
    const [tu, tv] = waterTileCount(w, d, spec.tileMeters)
    const m = new pc.StandardMaterial()
    m.diffuse = color(spec.albedo)
    m.useMetalness = true
    m.metalness = spec.metalness
    m.gloss = 1
    m.glossInvert = true
    m.glossMap = roughTex
    m.glossMapTiling = new pc.Vec2(tu * 0.5, tv * 0.5)
    m.normalMap = normalTex
    m.normalMapTiling = new pc.Vec2(tu, tv)
    m.bumpiness = spec.bumpiness
    m.reflectivity = spec.reflectivity
    m.fresnelModel = pc.FRESNEL_SCHLICK
    m.update()
    return m
  }

  const build = (g: Game, t: Time): Built => {
    const space = spaces[g.space]
    const root = new pc.Entity(space.id)
    const c = centerOf(space)
    const spent = spentIn(g)
    const l = lightOf(g, t, spent)
    const textures: pc.Texture[] = []
    const waterMats: pc.StandardMaterial[] = []
    // The camp, summer or winter, draws its own ground (campView.ts); the search's is the slope's own shape (skiView.ts);
    // the breakup ice jam draws its own silty river channel and painterly ice pans (iceJamView.ts).
    if (space.id === 'search') buildSlope(app, root)
    else if (space.id !== 'camp' && space.id !== 'owensCamp' && space.id !== 'iceJam') primitive(root, 'box', space.ground, [c.x, -0.05, c.z], [space.size.w + 40, 0.1, space.size.d + 40], { shadows: false })
    const spaceProps = propsIn(space, t.season, t.clock)
    const shafts: { mat: pc.StandardMaterial; base: number; phase: number }[] = []
    const props = spaceProps.flatMap((p) => {
      if (isFloodwaterProp(p)) {
        const e = new pc.Entity('floodwater')
        const m = waterMaterial(l, p.box.w, p.box.d, textures)
        waterMats.push(m)
        e.addComponent('render', { type: 'box', castShadows: false, receiveShadows: true })
        if (e.render) e.render.material = m
        e.setLocalPosition(p.box.x, (p.y ?? 0) + p.h / 2, p.box.z)
        e.setLocalScale(p.box.w, p.h, p.box.d)
        root.addChild(e)
        return p.while ? [[e, p.while] as const] : []
      }
      const e = addProp(root, p, bindMesh, bindTexture)
      if (e && p.additive && p.opacity !== undefined && e.render?.material instanceof pc.StandardMaterial)
        shafts.push({ mat: e.render.material, base: p.opacity, phase: p.box.x * 0.7 + p.box.z * 1.1 })
      return e && p.while ? [[e, p.while] as const] : []
    })
    const ceilings = ceilingsFor(space.id).map((c) => [addCeiling(app, root, c), c] as const)
    const snowMats = new Map<string, pc.StandardMaterial>()
    snowLoadFor(space.id, t.season, t.clock).forEach((o) => {
      const key = `${o.color}:${o.roughness}`
      let m = snowMats.get(key)
      if (!m) {
        m = material(o.color)
        m.gloss = 1 - o.roughness
        m.update()
        snowMats.set(key, m)
      }
      const e = new pc.Entity(o.id)
      e.addComponent('render', { type: 'box', castShadows: false, receiveShadows: true })
      if (e.render) e.render.material = m
      e.setLocalPosition(o.box.x, o.y + o.h / 2, o.box.z)
      e.setLocalScale(o.box.w, o.h, o.box.d)
      root.addChild(e)
    })
    const toggles = space.id === 'search' ? [...props, ...plumes.map((p) => [buildPlume(app, root, p), p.mark] as const)] : props
    const figures = new Map(space.figures.map((f) => [f.id, addFigure(root, space, f, cast, app.graphicsDevice, t.season)] as const))
    if (space.id === 'wreck') {
      const lucy = figures.get(LUCY_ID)
      if (lucy) primitive(lucy, 'box', ALLOY, [0, 0.75, 0.3], [0.4, 0.02, 0.05]).name = STRIP
    }
    const labMen = new Map(
      space.id === 'eielson'
        ? [...walkers.map((w) => w.id), 'duty'].map((id) => [
            id,
            addFigure(root, space, { id: `lab-${id}`, at: { x: 0, z: 0 }, facing: 0, coat: UNIFORM[id], skin: '#c99b7a', hair: '#3a2c22', height: 1.78 }, cast, app.graphicsDevice, t.season),
          ] as const)
        : [],
    )
    // The land office's custodian in his work coat, his flashlight in front of him (recordsSearch.ts).
    const custodian = space.id === 'records' ? addFigure(root, space, { id: 'custodian', at: { x: 0, z: 0 }, facing: 0, coat: '#4a4a3c', skin: '#c99b7a', hair: '#8a8880', height: 1.74 }, cast, app.graphicsDevice) : undefined
    if (custodian) primitive(custodian, 'cylinder', '#fff0c0', [0.2, 1.0, 0.35], [0.1, 0.04, 0.1], { glow: true, shadows: false })
    const camp = space.id === 'camp' ? buildCamp(app, root, base) : space.id === 'owensCamp' ? buildCamp(app, root, base, CAMP_WINTER) : undefined
    const spotter = space.id === 'search' ? buildSpotterPlane(root) : undefined
    const iceJam = space.id === 'iceJam' ? buildIceJam(app, root) : undefined
    const boat = space.id === 'flood' || space.id === 'cabin' ? new pc.Entity('boat') : undefined
    if (boat) {
      boatIn(space.id).hull.forEach((p) => addProp(boat, p))
      root.addChild(boat)
    }
    // The plane over town and at the camp; at the wreck, the plane coming down before it is the wreck (engineOut.ts).
    const plane = space.id === 'downtown' || space.id === 'camp' || space.id === 'wreck' ? new pc.Entity('plane') : undefined
    if (plane) {
      planeHull.forEach((p) => addProp(plane, p))
      root.addChild(plane)
    }
    const patrol = space.id === 'cushman' ? buildPatrol(root) : undefined
    const liveTown = shouldRunTraffic(space.id, t.season)
    const traffic = liveTown
      ? TRAFFIC_ROUTES.map((route) => {
          const e = new pc.Entity(`traffic-${route.id}`)
          trafficProps(route).forEach((p) => addProp(e, p))
          root.addChild(e)
          return [e, route] as const
        })
      : []
    const strollers = liveTown
      ? STROLLER_LOOPS.map((loop) => {
          const e = new pc.Entity(loop.id)
          const parts = partsOf(loop.id, loop.look, STANDING)
          const m = figureMaterial()
          const limb = (name: string, joints: readonly Joint[], castShadows: boolean): pc.Entity => {
            const made = figureEntity(
              app.graphicsDevice,
              name,
              parts.filter((x) => joints.includes(x.joint)),
              m,
              pivotOf(joints[0]!, loop.look.height, STANDING),
            )
            if (made.render) made.render.castShadows = castShadows
            e.addChild(made)
            return made
          }
          limb('body', ['body'], true)
          limb('head', ['head'], false)
          const legs = [limb('leftLeg', ['leftLeg'], false), limb('rightLeg', ['rightLeg'], false)]
          root.addChild(e)
          return { e, legs, loop }
        })
      : []
    const roadside = space.id === 'highway' ? buildRoadside(root) : undefined
    const debris = space.id === 'line' ? DEBRIS.map((d) => [floating(root, d), d] as const) : []
    const fire = space.id === 'wreck' ? buildFire(root) : undefined
    const fight = space.id === 'pan' ? createFightView(root, space, figures, primitive) : undefined
    const skyline = space.id === 'search' ? buildSkyline(app, root, skylineLayer, l) : undefined
    const winterOptics = buildWinterOptics(app, root, skylineLayer, space, t, l, spaceProps)
    const rainRoot = new pc.Entity('rain')
    root.addChild(rainRoot)
    const rain = l.rain ? buildRain(app.graphicsDevice, rainRoot) : undefined
    const exhaust = buildExhaust(root, exhaustSourcesFor(space.id), vaporTex)
    const smoke = chimneysFor(space.id, t.season).flatMap((ch) =>
      Array.from({ length: SMOKE_PUFFS_PER_CHIMNEY }, (_, idx) => {
        const s = new pc.Entity(`smoke-${ch.id}-${idx}`)
        s.addComponent('render', { type: 'sphere', castShadows: false, receiveShadows: false })
        if (s.render) s.render.material = material('#d6dce4', { opacity: 0.22, unlit: true })
        root.addChild(s)
        return [s, ch, idx] as const
      }),
    )
    light(l, space)
    app.root.addChild(root)
    return { id: space.id, root, figures, camp, skyline, spotter, winterOptics, iceJam, rain, rainRoot, exhaust, boat, plane, patrol, traffic, strollers, roadside, debris, fire, spent, weather: weather(g.story), time: t, gold: litGold(g.flight), toggles, ceilings, shafts, labMen, custodian, breath: l.breath, smoke, fight, waterMats, textures }
  }

  const state: { built?: Built; held?: Shot; crowd?: CrowdView; cone: boolean; reduced: boolean } = { cone: false, reduced: false }

  const isCast = (e: pc.GraphNode | null): boolean => (e ? e.tags.has('cast') || isCast(e.parent) : false)

  const dispose = (b: Built | undefined): void => {
    if (!b) return
    b.spotter?.dispose()
    const mats = new Set<pc.Material>(
      (b.root.findComponents('render') as pc.RenderComponent[]).filter((r) => !isCast(r.entity)).flatMap((r) => r.meshInstances.flatMap((mi) => (mi.material ? [mi.material] : []))),
    )
    b.camp?.dispose()
    b.winterOptics?.dispose()
    b.iceJam?.dispose()
    b.rain?.dispose()
    b.root.destroy()
    mats.forEach((m) => m.destroy())
    b.textures.forEach((tex) => tex.destroy())
  }

  const syncCeilings = (b: Built | undefined, eye: readonly [number, number, number]): void => {
    b?.ceilings.forEach(([e, c]) => {
      e.enabled = ceilingVisible(c, eye)
    })
  }

  const place = (shot: Shot): void => {
    camera.setPosition(shot.eye[0], shot.eye[1], shot.eye[2])
    camera.lookAt(shot.at[0], shot.at[1], shot.at[2])
    syncHorizonPos(shot.eye)
    state.built?.skyline?.sync(shot.eye)
    state.built?.winterOptics?.sync(shot.eye, 0, 0, state.reduced)
    syncCeilings(state.built, shot.eye)
  }

  // The breath leaves the player's mouth: at the model's head, which leans and crouches with its clip, or under the eyes
  // of a player with no model (Lucy). Drawn after the camera is placed, to face it.
  const breathe = (g: Game, cold: Tells | undefined, player: pc.Entity | undefined): void => {
    const puffs = cold && inWorld(g) ? breathAt(g.t, cold) : []
    const head = player?.findByName('Head')?.getPosition()
    const [x, y, z] = head ? [head.x, head.y + 0.03, head.z] : [g.pos.x, footY(g) + playerBody(g).eye - 0.15, g.pos.z]
    breath.forEach(({ e, m }, i) => {
      const p = puffs[i]
      e.enabled = p !== undefined
      if (!p) return
      e.setLocalPosition(x + Math.sin(g.facing) * p.ahead, y + p.up, z + Math.cos(g.facing) * p.ahead)
      e.setRotation(camera.getRotation())
      e.rotateLocal(90, 0, 0)
      e.rotateLocal(0, i * 130, 0)
      e.setLocalScale(p.size, 1, p.size)
      m.opacity = p.alpha
      m.update()
    })
  }

  const [rainMat, rainQuat, rainScale, rainPos] = [new pc.Mat4(), new pc.Quat(), new pc.Vec3(), new pc.Vec3()]

  const syncExhaust = (plumes: readonly ExhaustPlume[], t: number, reducedMotion: boolean): void => {
    plumes.forEach(({ src, puffs }) => {
      const states = exhaustAt(src, t, reducedMotion)
      puffs.forEach(({ e, m }, i) => {
        const p = states[i]
        e.enabled = p !== undefined && p.alpha > 0.005
        if (!p || !e.enabled) return
        e.setLocalPosition(p.x, p.y, p.z)
        e.setRotation(camera.getRotation())
        e.rotateLocal(90, 0, 0)
        e.rotateLocal(0, p.spin, 0)
        e.setLocalScale(p.size, 1, p.size)
        m.opacity = p.alpha
        m.update()
      })
    })
  }

  const sync = (g: Game, dt: number, cam: Pose, cold?: Tells, reduced = state.reduced): void => {
    const space = spaces[g.space]
    const here = state.built?.id === g.space ? state.built : undefined
    const rawTime = state.held?.clock ? timeAt(state.held.clock) : timeOf(space, g.story, g.path)
    const previewSeason = g.cutscene && g.path.length === 0 ? spaceSeason(space) : undefined
    const t = previewSeason && previewSeason !== rawTime.season ? { season: previewSeason } : rawTime
    // A new season, or a new freeze-up stage (ice, then snow, then the river skimming over), rebuilds the space.
    const rebuild =
      !here ||
      here.weather !== weather(g.story) ||
      here.time.season !== t.season ||
      stageOf(here.time.season, here.time.clock) !== stageOf(t.season, t.clock)
    const visiblePlayer = inWorld(g) ? playerBody(g).cast : undefined
    if (rebuild) {
      dispose(state.built)
      const keep = new Set<RigId>()
      playerPool.evict(visiblePlayer, t.season, keep)
      space.figures.forEach((f) => {
        if (f.cast !== undefined) keep.add(cast.worn(f.cast, t.season))
      })
      cast.evictUnusedRigs(keep)
    }
    // The light snaps to the story's clock at each scene, and to the flight's gold over town; the space stays as it is.
    const gold = litGold(g.flight)
    // Between scenes the dig's light goes a step at a time; back at a checkpoint it jumps, and the light snaps with it.
    const spent = spentIn(g)
    if (!rebuild && (here.time.clock !== t.clock || here.gold !== gold || Math.abs(spent - here.spent) > 1.5 / DUSK_STEPS)) light(lightOf(g, t, spent), space)
    else if (!rebuild && here.spent !== spent) {
      const l = lightOf(g, t, spent)
      applyTones(app, sun, l)
      syncHorizonLighting(l, space)
      sky.painting = { l, face: 0 }
    }
    paintNext()
    const b: Built = rebuild ? build(g, t) : { ...here, time: t, gold, spent }
    state.built = b
    const cutsceneFrame = g.cutscene ? evaluateCutscene(getCutscene(g.cutscene.id), g.cutscene.t, { reduced }) : undefined
    // The clothes start loading as the story turns cold, over the panels before the first cold space.
    cast.dress(storySeason(g.story))
    if (t.season !== storySeason(g.story)) cast.dress(t.season)
    const player = playerPool.forWho(visiblePlayer, t.season)
    // Hiding the notes at the camp, Owen kneels, climbs or digs (camp.ts, hidePose).
    const hid = hiding(g, state.reduced)
    const pClip = playerClip(g, state.reduced)
    if (player) cast.play(player, pClip.clip, pClip.rate)
    wade.arms?.set(armsOf(g), dt)
    wade.carry?.set(holdsLedger(g))
    wade.guitar?.sync(guitarPose(g.space === 'hotelBar' ? g.bar : undefined, reduced))
    const skis = skiPose(g.space === 'search' ? g.ski : undefined, g.space === 'search' && g.ski ? terrainOf(gradeAt(g.pos, g.facing)) : 'flat', g.t, reduced)
    wade.skis?.sync(skis)
    // Curly in the left seat, or on his walkaround at the float (floatDock.ts): drawn there, with that one clip.
    const drawn = curlyAt(g)
    spaces[g.space].figures.forEach((f) => {
      const e = b.figures.get(f.id)
      if (!e) return
      e.enabled = present(f, g.story, g.path) || (f.id === 'curly' && flying(g.flight))
      // In the barfight or hunting cabin scuffle a man stands where the fight has him (barfight.ts, fightTells.ts,
      // huntingCabin.ts); in the barfight the officer is in the door once the law is in.
      const fx = (g.brawl && placed(g.brawl, f.id)) || (g.scuffle && scufflePlaced(g.scuffle, f.id))
      // On a rash plan the runner is at the door while he has something to say, and Lucy where she stopped Wade.
      const out = figureAt(g.rashNight, f.id, g.panel !== undefined)
      if (out) {
        e.enabled = true
        e.setLocalPosition(out.at.x, standAt(space, out.at), out.at.z)
        e.setLocalEulerAngles(0, (out.facing * 180) / Math.PI, 0)
      }
      if (g.brawl && f.id === OFFICER) e.enabled = fx !== undefined
      if (fx) {
        if (g.brawl) {
          stand(e, fx.at, standAt(space, fx.at), fx.facing, tellFor(g.brawl, f.id, reduced))
        } else {
          e.setLocalPosition(fx.at.x, standAt(space, fx.at), fx.at.z)
          e.setLocalEulerAngles(fx.down ? -80 : 0, (fx.facing * 180) / Math.PI, 0)
        }
        settle(e, fx.seated)
        const c = clipFor({ speed: fx.speed, sneaking: false, activity: fx.seated ? 'sit' : 'stand', talking: false })
        if (f.cast !== undefined) cast.play(e, c, playbackRate(c, fx.speed))
        return
      }
      if (f.cast === undefined) {
        if (g.space === 'hotelBar' && f.id === 'tolliver') e.setLocalEulerAngles(0, (tolliverYaw(g.bar, g.pos) * 180) / Math.PI, 0)
        return
      }
      if (f.id === 'curly' && drawn) {
        const c = clipFor(drawn.motion)
        e.setLocalPosition(drawn.at.x, drawn.y, drawn.at.z)
        e.setLocalEulerAngles(0, (drawn.heading * 180) / Math.PI, 0)
        cast.play(e, c, playbackRate(c, drawn.motion.speed))
        return
      }
      // At the survey camp, campView.sync drives Curly's position, heading and clip; skipping here prevents resetting
      // his anim transition to idle every frame.
      if (g.space === 'camp' && f.id === 'curly') return
      const near = Math.hypot(f.at.x - g.pos.x, f.at.z - g.pos.z) < 2.6
      cast.play(e, clipFor({ speed: 0, sneaking: false, activity: f.activity ?? 'stand', talking: g.panel !== undefined && near }), 1)
    })
    // The town's people, in the bar and on the street (crowdView.ts): the same the schedule places for talk and asking
    // the way (townsfolk.ts).
    state.crowd = crowdFor(state.crowd, b.root, g, primitive, app.graphicsDevice)
    // The schedule is the story clock's: a probe shot at another hour shows the space without this hour's people.
    state.crowd.root.enabled = !state.held?.clock
    syncCrowd(state.crowd, g, dt)
    if (b.boat) {
      const craft = boatIn(g.space)
      const r = craft.course.at(g.ride ?? 0)
      b.boat.setLocalPosition(r.hull.x, 0, r.hull.z)
      b.boat.setLocalEulerAngles(0, (r.heading * 180) / Math.PI, 0)
      const man = b.figures.get(craft.man)
      man?.setLocalPosition(r.bow.x, craft.deck, r.bow.z)
      man?.setLocalEulerAngles(0, (r.heading * 180) / Math.PI, 0)
    }
    if (b.roadside) {
      // The stage plays from the story's own gates: the cruiser only where Barnette stops Wade, and he only on foot
      // from the search on (roadsideStop.ts). Standalone highway cutscene previews stage the turnout vehicles cleanly.
      const r = b.roadside
      const stage = roadsideStage(g.story, g.stop, g.cutscene?.id, state.reduced ? 0 : (g.cutscene?.t ?? 0))
      const put = (e: pc.Entity, p: { at: { x: number; z: number }; heading: number }) => {
        e.setLocalPosition(p.at.x, standAt(space, p.at), p.at.z)
        e.setLocalEulerAngles(0, (p.heading * 180) / Math.PI, 0)
      }
      put(r.truck, stage.truck)
      r.cruiser.enabled = stage.cruiser !== undefined
      if (stage.cruiser) put(r.cruiser, stage.cruiser)
      r.red.enabled = stage.lamp === 'red'
      r.blue.enabled = stage.lamp === 'blue'
      const man = b.figures.get('barnette')
      if (man) {
        man.enabled = stage.barnette !== undefined
        if (stage.barnette) put(man, stage.barnette)
      }
    }
    if (b.patrol) {
      const at = g.rashNight?.phase === 'walk' ? carAt(g.rashNight.t) : undefined
      b.patrol.enabled = at !== undefined
      if (at) b.patrol.setLocalPosition(at.x, 0, at.z)
    }
    if (b.traffic.length > 0) {
      const tTraffic = state.reduced ? 0 : g.t
      b.traffic.forEach(([e, route]) => {
        const pose = trafficPose(route, tTraffic, g.pos, state.reduced)
        e.setLocalPosition(pose.at.x, 0, pose.at.z)
        e.setLocalEulerAngles(0, (pose.yaw * 180) / Math.PI, 0)
      })
    }
    if (b.strollers.length > 0) {
      const showStrollers = !state.held?.clock
      const tStroll = state.reduced ? 0 : g.t
      b.strollers.forEach(({ e, legs, loop }) => {
        e.enabled = showStrollers
        if (!showStrollers) return
        const pose = strollerPose(loop, tStroll, g.pos, state.reduced)
        e.setLocalPosition(pose.at.x, standAt(space, pose.at), pose.at.z)
        e.setLocalEulerAngles(0, (pose.yaw * 180) / Math.PI, 0)
        const swing = pose.speed > 0 ? Math.sin((tStroll * pose.speed * 2 * Math.PI) / 1.35) * 24 : 0
        legs.forEach((leg, i) => leg.setLocalEulerAngles(i ? swing : -swing, 0, 0))
      })
    }
    if (b.plane && g.space === 'wreck') {
      // The crash: the plane flies its glide into the spruce, Jake in it at the stick; once it is down the wreck's props
      // are the plane, and Jake is pinned at the cabin door.
      const p = planeIn(g.crash ?? CRASH_TIME)
      const air = gliding(g.crash) && cutsceneFrame?.props.wrecked !== true
      b.plane.enabled = air
      b.plane.setLocalPosition(p.at.x, p.y, p.at.z)
      b.plane.setLocalEulerAngles(0, (p.heading * 180) / Math.PI, (p.roll * 180) / Math.PI)
      const jake = b.figures.get(JAKE_ID)
      if (jake) jake.enabled = !air
      // Lucy where the fall and the splint have her, the strip off the wing in her hands on the way back.
      const lucy = b.figures.get(LUCY_ID)
      const her = lucyOf(g.arm)
      lucy?.setLocalPosition(her.at.x, her.y, her.at.z)
      lucy?.setLocalEulerAngles(0, (her.facing * 180) / Math.PI, 0)
      const strip = lucy?.findByName(STRIP)
      if (strip) strip.enabled = her.strip
    } else if (b.plane) {
      // At the camp the plane is drawn only while it comes in; parked, the camp's own plane stands there.
      const air = flying(g.flight)
      const p = air ? planeAt(g.flight) : restingIn(g.space === 'camp' ? 'camp' : 'downtown')
      b.plane.enabled = air || g.space === 'downtown' || (g.space === 'camp' && shows(g, 'parked'))
      b.plane.setLocalPosition(p.at.x, p.y, p.at.z)
      b.plane.setLocalEulerAngles(0, (p.heading * 180) / Math.PI, 0)
      // Stopped to talk downtown, Curly is back where his figure stands; at the camp, campView.sync places him.
      const curly = b.figures.get('curly')
      const f = spaces[g.space].figures.find((x) => x.id === 'curly')
      if (curly && f && !drawn && g.space !== 'camp') {
        curly.setLocalPosition(f.at.x, figureY(space, f), f.at.z)
        curly.setLocalEulerAngles(0, (f.facing * 180) / Math.PI, 0)
      }
    }
    if (b.fire) syncFire(b.fire, shows(g, 'burning'), g.t, state.reduced)
    b.debris.forEach(([e, d]) => {
      const at = debrisAt(d, g.t)
      e.setLocalPosition(at.x, WATER_Y - d.h * 0.1 - (1 - afloat(d, g.t)) * (d.h + 0.1), at.z)
    })
    b.rainRoot.setLocalPosition(g.pos.x, 0, g.pos.z)
    if (player) {
      const where = hid?.at ?? g.pos
      if (g.brawl) {
        stand(player, where, footY(g) + (hid?.lift ?? 0), hid?.facing ?? g.facing, tellFor(g.brawl, FIGHTER, reduced))
      } else {
        player.setLocalPosition(where.x, footY(g) + (hid?.lift ?? 0) + skis.bodyDrop, where.z)
        player.setLocalEulerAngles(skis.bodyPitch, ((hid?.facing ?? g.facing) * 180) / Math.PI, skis.bodyRoll)
        if (g.arm) player.rotateLocal(0, 0, (stanceOf(g.arm).roll * 180) / Math.PI)
      }
      player.enabled = inWorld(g) && g.records?.page === undefined && (!cam.close || state.held !== undefined || g.arm !== undefined)
    }
    b.fight?.sync(g.brawl, g.t, reduced, player && wade.fight && playerBody(g).cast === 'wade' ? { e: player, arms: wade.fight } : undefined)
    sling.sync(player, hurtOf(g.story, g.arm))
    b.camp?.sync(g, flying(g.flight) ? undefined : b.figures.get('curly'), cast, state.cone, state.reduced)
    b.spotter?.sync(g.story, g.t, state.reduced)
    b.iceJam?.sync(g, dt, state.reduced)
    // The duty airman walks his round while the Major's cabinet run is on (majorsCabinet.ts).
    const lab = [...figuresOf(g.lab), ...(g.cabinet ? [{ id: 'duty', pose: dutyPose(g.cabinet.clock) }] : [])]
    b.labMen.forEach((e, id) => {
      const f = lab.find((x) => x.id === id)
      e.enabled = f !== undefined
      if (!f) return
      e.setLocalPosition(f.pose.at.x, standAt(space, f.pose.at), f.pose.at.z)
      e.setLocalEulerAngles(0, (f.pose.facing * 180) / Math.PI, 0)
    })
    if (b.custodian) {
      const him = g.records && custodianAt(g.records.clock)
      b.custodian.enabled = him !== undefined
      if (him) {
        b.custodian.setLocalPosition(him.at.x, him.y, him.at.z)
        b.custodian.setLocalEulerAngles(0, (him.facing * 180) / Math.PI, 0)
      }
    }
    const markVisible = (w: Mark): boolean =>
      cutsceneFrame && Object.prototype.hasOwnProperty.call(cutsceneFrame.props, w) ? cutsceneFrame.props[w]! : shows(g, w)
    b.toggles.forEach(([e, w]) => {
      e.enabled = w !== undefined ? markVisible(w) : shows(g, w)
    })
    b.winterOptics?.syncMarks(markVisible)
    if (cutsceneFrame) {
      for (const [propId, visible] of Object.entries(cutsceneFrame.props)) {
        const entity = b.root.findByName(propId)
        if (entity) entity.enabled = visible
      }
      const figureMeta = new Map(spaces[g.space].figures.map((f) => [f.id, f] as const))
      for (const ap of cutsceneFrame.actors) {
        const target =
          ap.lookAt ??
          (ap.lookAtActor !== undefined
            ? (() => {
                const te = ap.lookAtActor === 'player' ? player : b.figures.get(ap.lookAtActor)
                if (!te) return undefined
                const tp = te.getPosition()
                return [tp.x, tp.y + 1.6, tp.z] as const
              })()
            : undefined)
        const updateHeadLook = (entity: pc.Entity): void => {
          const head = entity.findByName('Head')
          if (!head) return
          applyHeadLook(head, target ? headYawDeg(ap.pos, ap.facing, target, MAX_HEAD_YAW_DEG) : 0)
        }
        const markSeated =
          ap.activity === 'sit' || ap.activity === 'sitDrink'
            ? ap.activity
            : ap.clip === 'sit' || ap.clip === 'sitDrink'
              ? ap.clip
              : undefined
        const y = ap.y ?? standAt(space, ap.pos)
        if (ap.actor === 'player') {
          if (player) {
            const clip = cutsceneActorClip(ap.clip, markSeated)
            player.enabled = true
            player.setLocalPosition(ap.pos.x, y, ap.pos.z)
            player.setLocalEulerAngles(0, (ap.facing * 180) / Math.PI, 0)
            cast.play(player, clip, playbackRate(clip, ap.speed))
            updateHeadLook(player)
          }
          continue
        }
        const fe = b.figures.get(ap.actor)
        if (!fe) continue
        const fig = figureMeta.get(ap.actor)
        const baseSeated = fig?.activity === 'sit' || fig?.activity === 'sitDrink' ? fig.activity : undefined
        const clip = cutsceneActorClip(ap.clip, markSeated ?? baseSeated)
        fe.enabled = true
        fe.setLocalPosition(ap.pos.x, y, ap.pos.z)
        fe.setLocalEulerAngles(0, (ap.facing * 180) / Math.PI, 0)
        settle(fe, clip === 'sit' || clip === 'sitDrink')
        if (fig?.cast !== undefined) cast.play(fe, clip, playbackRate(clip, ap.speed))
        updateHeadLook(fe)
      }
    }
    if (b.rain && !reduced) {
      for (let i = 0; i < b.rain.drops.length; i++) b.rain.drops[i] = stepRainDrop(b.rain.drops[i]!, dt, false)
      writeRain(b.rain, rainMat, rainQuat, rainScale, rainPos)
    }
    b.shafts.forEach((s) => {
      const next = state.reduced ? s.base : s.base * (0.88 + 0.12 * Math.sin(g.t * 0.7 + s.phase))
      if (Math.abs(s.mat.opacity - next) > 1e-4) {
        s.mat.opacity = next
        s.mat.update()
      }
    })
    b.smoke.forEach(([s, ch, idx]) => {
      const sp = smokePuffAt(ch, idx, g.t)
      s.setLocalPosition(sp.x, sp.y, sp.z)
      s.setLocalScale(sp.scale, sp.scale, sp.scale)
      if (s.render?.material instanceof pc.StandardMaterial) {
        s.render.material.opacity = sp.opacity
        s.render.material.update()
      }
    })
    if (b.waterMats.length > 0) {
      const [u, v] = waterFlowOffset(g.t, state.reduced)
      b.waterMats.forEach((m) => {
        if (m.normalMapOffset.x !== u || m.normalMapOffset.y !== v) {
          m.normalMapOffset.set(u, v)
          m.glossMapOffset.set(u * 0.5, v * 0.5)
          m.update()
        }
      })
    }
    // A held shot wins; then an active cutscene shot; then a close-up the player is leaning in for (the knot at the
    // cabin, the line match, the page in the sign-out book, a wreck clue, or Wade's arm at the wreck); then the follow camera.
    const shot = state.held ?? cutsceneFrame?.shot ?? closeUp(g.look, g.space) ?? tieShot(g.look, g.space) ?? lineMatchShot(g.look, g.space) ?? pageShot(g.records, g.pos) ?? wreckShot(g.look, g.space) ?? armShot(g.arm)
    if (camera.camera) {
      const targetFov = !state.held && cutsceneFrame ? cutsceneFrame.fov : FOV
      if (camera.camera.fov !== targetFov) camera.camera.fov = targetFov
    }
    if (shot) place(shot)
    else {
      camera.setPosition(cam.eye[0], cam.eye[1], cam.eye[2])
      camera.lookAt(cam.target[0], cam.target[1], cam.target[2])
      syncHorizonPos(cam.eye)
      b.skyline?.sync(cam.eye)
      b.winterOptics?.sync(cam.eye, footY(g), g.t, state.reduced)
      syncCeilings(b, cam.eye)
    }
    const bp = b.breath && inWorld(g) ? breathPuff(g.t, g.pos, g.facing, footY(g) + playerBody(g).eye) : undefined
    breathEntity.enabled = bp !== undefined
    if (bp) {
      breathEntity.setLocalPosition(bp.x, bp.y, bp.z)
      breathEntity.setRotation(camera.getRotation())
      breathEntity.rotateLocal(90, 0, 0)
      breathEntity.setLocalScale(bp.scale, 1, bp.scale)
      breathMat.opacity = bp.opacity
      breathMat.update()
    }
    breathe(g, cold, player)
    syncExhaust(b.exhaust, g.t, reduced)
  }

  const groundAt = (x: number, y: number): Readonly<{ x: number; z: number }> | undefined => {
    const cam = camera.camera
    if (!cam) return undefined
    const near = cam.screenToWorld(x, y, cam.nearClip)
    const far = cam.screenToWorld(x, y, cam.farClip)
    const dy = far.y - near.y
    if (Math.abs(dy) < 1e-6) return undefined
    const k = -near.y / dy
    return k < 0 ? undefined : { x: near.x + (far.x - near.x) * k, z: near.z + (far.z - near.z) * k }
  }

  const screenAt = (x: number, y: number, z: number): Readonly<{ x: number; y: number }> | undefined => {
    const c = camera.camera
    if (!c) return undefined
    const p = new pc.Vec3(x, y, z)
    const ahead = p.clone().sub(camera.getPosition()).dot(camera.forward) > 0
    if (!ahead) return undefined
    const s = c.worldToScreen(p)
    return { x: s.x, y: s.y }
  }

  const pose = (shot: Shot | undefined): void => {
    state.held = shot
    if (shot) place(shot)
  }

  const reset = (): void => {
    dispose(state.built)
    state.built = undefined
    wade.arms?.reset()
  }

  app.start()
  const cone = (on: boolean): void => {
    state.cone = on
  }
  const reduced = (on: boolean): void => {
    state.reduced = on
    cast.reduceMotion(on)
  }

  return { app, camera, sync, pose, reset, ready, groundAt, screenAt, cone, reduced }
}
