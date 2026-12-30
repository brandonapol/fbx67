import * as pc from 'playcanvas'
import type { State } from '../../text-game/src/types.ts'
import type { Lighting } from './lighting.ts'
import type { Ski, Terrain } from './skiing.ts'
import { CENTER, GET_UP, SIZE, WOBBLE, heightAt } from './skiing.ts'
import { SKYLINE_RINGS, ringAppearance, ringMeshData, skylineStyle, skylineTransform } from './skyline.ts'
import type { SpotterMaterialId } from './spotterPlane.ts'
import { SPOTTER_MATERIALS, SPOTTER_PARTS, spotterPose, spotterVisible } from './spotterPlane.ts'
import type { Plume } from './searchSmoke.ts'
import { ringAt } from './searchSmoke.ts'
import { vec } from './world.ts'

// The search's slope, skyline, and spotter plane drawn rough: the ground of skiing.ts (heightAt) as one grid mesh of
// snow, shaded by its own normals; the distant ridge shell (skyline.ts, docs/art/README.md "Beyond the play area") on
// the background layer; and the high-wing bush spotter plane circling Lucy's stamped X when nightSignal === 'stampX'
// (spotterPlane.ts). render.ts calls buildSlope, buildSkyline, and buildSpotterPlane when the space is the search.
// Also builds Wade's 1960s wooden cross-country skis and bamboo poles, and computes their pose for glide, kick,
// wobble, climb, and fall recovery (#542).

export type SkylineView = Readonly<{
  entity: pc.Entity
  sync: (camPos: readonly [number, number, number]) => void
  setLighting: (l: Lighting) => void
}>

export const buildSkyline = (app: pc.Application, root: pc.Entity, layer: pc.Layer, l: Lighting): SkylineView => {
  const rings = SKYLINE_RINGS.map((ring, ri) => {
    const data = ringMeshData(CENTER, ri)
    const mesh = new pc.Mesh(app.graphicsDevice)
    mesh.setPositions([...data.positions])
    mesh.setNormals([...data.normals])
    mesh.setIndices([...data.indices])
    mesh.update()

    const material = new pc.StandardMaterial()
    material.useFog = false
    material.depthTest = false
    material.depthWrite = false
    material.gloss = 0.08
    material.metalness = 0
    material.useMetalness = true
    material.cull = pc.CULLFACE_NONE
    material.update()

    const mi = new pc.MeshInstance(mesh, material)
    mi.cull = false
    // Painter's order: draw the outermost 5 km ridge first and the innermost foothills last.
    mi.drawOrder = SKYLINE_RINGS.length - 1 - ri
    return { ring, material, mi }
  })

  const entity = new pc.Entity('skyline')
  entity.addComponent('render', {
    meshInstances: rings.map((r) => r.mi),
    castShadows: false,
    receiveShadows: false,
    layers: [layer.id],
  })
  root.addChild(entity)

  const setLighting = (next: Lighting): void => {
    const style = skylineStyle(next)
    entity.enabled = style.visible
    for (const { ring, material } of rings) {
      const a = ringAppearance(ring, next)
      material.diffuse = new pc.Color(a.diffuse[0], a.diffuse[1], a.diffuse[2])
      material.emissive = new pc.Color(a.emissive[0], a.emissive[1], a.emissive[2])
      material.useFog = style.useFog
      material.update()
    }
  }

  const sync = (camPos: readonly [number, number, number]): void => {
    const t = skylineTransform(camPos)
    entity.setLocalPosition(t.pos[0], t.pos[1], t.pos[2])
    entity.setLocalScale(t.scale, t.scale, t.scale)
  }

  setLighting(l)
  return { entity, sync, setLighting }
}

export const STEP = 2

const SNOW: readonly [number, number, number] = [0.86, 0.89, 0.93]

const hexColor = (hex: string): pc.Color => {
  const n = parseInt(hex.slice(1), 16)
  return new pc.Color(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

export const buildSlope = (app: pc.Application, root: pc.Entity): pc.Entity => {
  const nx = Math.ceil(SIZE.w / STEP) + 1
  const nz = Math.ceil(SIZE.d / STEP) + 1
  const x0 = CENTER.x - SIZE.w / 2
  const z0 = CENTER.z - SIZE.d / 2
  const positions: number[] = []
  const normals: number[] = []
  const indices: number[] = []
  const y = (x: number, z: number): number => heightAt(vec(x, z))
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const x = x0 + i * STEP
      const z = z0 + j * STEP
      positions.push(x, y(x, z), z)
      const n = new pc.Vec3(-(y(x + 1, z) - y(x - 1, z)) / 2, 1, -(y(x, z + 1) - y(x, z - 1)) / 2).normalize()
      normals.push(n.x, n.y, n.z)
    }
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i
      indices.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1)
    }
  const mesh = new pc.Mesh(app.graphicsDevice)
  mesh.setPositions(positions)
  mesh.setNormals(normals)
  mesh.setIndices(indices)
  mesh.update()
  const material = new pc.StandardMaterial()
  material.diffuse = new pc.Color(SNOW[0], SNOW[1], SNOW[2])
  material.gloss = 0.3
  material.update()
  const e = new pc.Entity('slope')
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows: false, receiveShadows: true })
  root.addChild(e)
  return e
}

export type SpotterPlaneView = Readonly<{
  root: pc.Entity
  sync: (story: State, t: number, reducedMotion: boolean) => void
  dispose: () => void
}>

export const buildSpotterPlane = (parent: pc.Entity): SpotterPlaneView => {
  const plane = new pc.Entity('spotterPlane')
  const materials = new Map<SpotterMaterialId, pc.StandardMaterial>()

  ;(Object.keys(SPOTTER_MATERIALS) as SpotterMaterialId[]).forEach((id) => {
    const spec = SPOTTER_MATERIALS[id]
    const m = new pc.StandardMaterial()
    m.diffuse = hexColor(spec.hex)
    m.gloss = 1 - spec.roughness
    m.metalness = spec.metalness
    m.useMetalness = true
    if (spec.opacity !== undefined) {
      m.opacity = spec.opacity
      m.blendType = pc.BLEND_NORMAL
      m.depthWrite = false
    }
    m.update()
    materials.set(id, m)
  })

  SPOTTER_PARTS.forEach((part) => {
    const e = new pc.Entity(part.id)
    e.addComponent('render', { type: part.shape, castShadows: false, receiveShadows: false })
    if (e.render) e.render.material = materials.get(part.material)!
    e.setLocalPosition(part.pos[0], part.pos[1], part.pos[2])
    e.setLocalScale(part.size[0], part.size[1], part.size[2])
    if (part.rot) e.setLocalEulerAngles(part.rot[0], part.rot[1], part.rot[2])
    plane.addChild(e)
  })

  plane.enabled = false
  parent.addChild(plane)

  const sync = (story: State, t: number, reducedMotion: boolean): void => {
    const visible = spotterVisible(story)
    plane.enabled = visible
    if (!visible) return
    const p = spotterPose(t, reducedMotion)
    plane.setLocalPosition(p.at.x, p.y, p.at.z)
    plane.setLocalEulerAngles(0, (p.heading * 180) / Math.PI, (p.bank * 180) / Math.PI)
  }

  const dispose = (): void => {
    plane.destroy()
    materials.forEach((m) => m.destroy())
    materials.clear()
  }

  return { root: plane, sync, dispose }
}

// --- Skis, bamboo poles, and pose feedback ---------------------------------------------------------------------------

export type SkiPose = Readonly<{
  visible: boolean
  bodyPitch: number
  bodyRoll: number
  bodyDrop: number
  leftSkiZ: number
  rightSkiZ: number
  skiV: number
  leftPolePitch: number
  rightPolePitch: number
}>

const hiddenPose: SkiPose = {
  visible: false,
  bodyPitch: 0,
  bodyRoll: 0,
  bodyDrop: 0,
  leftSkiZ: 0,
  rightSkiZ: 0,
  skiV: 0,
  leftPolePitch: -18,
  rightPolePitch: -18,
}

const KICK_STRIDE = 0.35

export const skiPose = (ski: Ski | undefined, terrain: Terrain, t: number, reduced = false): SkiPose => {
  if (!ski) return hiddenPose
  if (ski.down > 0) {
    // Eases smoothly back upright during the final 0.35 s of GET_UP.
    const rise = Math.min(1, ski.down / Math.min(0.35, GET_UP))
    return {
      visible: true,
      bodyPitch: 70 * rise,
      bodyRoll: 18 * rise,
      bodyDrop: -0.18 * rise,
      leftSkiZ: -0.08 * rise,
      rightSkiZ: 0.1 * rise,
      skiV: 12 * rise,
      leftPolePitch: -42 * rise,
      rightPolePitch: -10 * rise,
    }
  }
  if (ski.wobble > 0) {
    const k = Math.min(1, ski.wobble / WOBBLE)
    const sway = reduced ? 8 * k : Math.sin(t * 16) * 14 * k
    return {
      visible: true,
      bodyPitch: 6,
      bodyRoll: sway,
      bodyDrop: 0,
      leftSkiZ: reduced ? -0.05 * k : Math.sin(t * 14) * 0.08 * k,
      rightSkiZ: reduced ? 0.05 * k : -Math.sin(t * 14) * 0.08 * k,
      skiV: 8 * k,
      leftPolePitch: -26 + (reduced ? 0 : Math.sin(t * 16) * 14 * k),
      rightPolePitch: -26 - (reduced ? 0 : Math.sin(t * 16) * 14 * k),
    }
  }
  if (terrain === 'down') {
    return {
      visible: true,
      bodyPitch: 14,
      bodyRoll: 0,
      bodyDrop: 0,
      leftSkiZ: 0,
      rightSkiZ: 0,
      skiV: 0,
      leftPolePitch: -34,
      rightPolePitch: -34,
    }
  }
  if (terrain === 'up') {
    const step = !reduced && ski.speed > 0.15 ? Math.sin(t * 5.5) : 0
    return {
      visible: true,
      bodyPitch: 10,
      bodyRoll: 0,
      bodyDrop: 0,
      leftSkiZ: step * 0.1,
      rightSkiZ: -step * 0.1,
      skiV: 14,
      leftPolePitch: -14 + step * 18,
      rightPolePitch: -14 - step * 18,
    }
  }
  // Flats: kick-glide stride on a fresh push, settling into a clean glide posture.
  const kick = !reduced && ski.since < KICK_STRIDE ? Math.sin((1 - ski.since / KICK_STRIDE) * Math.PI) : 0
  const side = Math.floor(t * 1.4) % 2 === 0 ? 1 : -1
  const shuffle = !reduced && ski.speed > 0.15 && kick === 0 ? Math.sin(t * 5) * 0.05 : 0
  return {
    visible: true,
    bodyPitch: 8 + kick * 5,
    bodyRoll: 0,
    bodyDrop: 0,
    leftSkiZ: kick * 0.16 * side + shuffle,
    rightSkiZ: -kick * 0.16 * side - shuffle,
    skiV: 0,
    leftPolePitch: -18 + kick * 24 * -side - shuffle * 180,
    rightPolePitch: -18 + kick * 24 * side + shuffle * 180,
  }
}

export type DrawPrimitive = (
  parent: pc.Entity,
  type: 'box' | 'cylinder' | 'cone' | 'sphere' | 'capsule',
  hex: string,
  pos: readonly [number, number, number],
  size: readonly [number, number, number],
) => pc.Entity

export type SkisView = Readonly<{
  root: pc.Entity
  sync: (pose: SkiPose) => void
}>

// 1960s wooden cross-country skis (ash/hickory, pine-tar base, leather toe binding) and bamboo poles with round baskets.
const ASH = '#8a6642'
const PINE_TAR = '#3d2b1c'
const LEATHER = '#3a2a1e'
const BAMBOO = '#b59a6a'
const BASKET = '#4a3728'

export const attachSkis = (parent: pc.Entity, draw: DrawPrimitive): SkisView => {
  const root = new pc.Entity('skis')
  root.enabled = false
  parent.addChild(root)

  const makeSki = (name: string, x: number): pc.Entity => {
    const ski = new pc.Entity(name)
    ski.setLocalPosition(x, 0, 0)
    // Main wooden plank + dark pine-tar running base.
    draw(ski, 'box', ASH, [0, 0.02, 0.08], [0.075, 0.018, 1.84])
    draw(ski, 'box', PINE_TAR, [0, 0.008, 0.08], [0.074, 0.008, 1.82])
    // Upturned wooden tip.
    const tip = draw(ski, 'box', ASH, [0, 0.068, 1.07], [0.07, 0.014, 0.24])
    tip.setLocalEulerAngles(-24, 0, 0)
    // Simple 1960s leather toe-strap binding.
    draw(ski, 'box', LEATHER, [0, 0.042, 0.02], [0.082, 0.028, 0.14])
    root.addChild(ski)
    return ski
  }

  const makePole = (name: string, x: number): pc.Entity => {
    const pole = new pc.Entity(name)
    // Pivot at Wade's mittened hand height.
    pole.setLocalPosition(x, 1.06, 0.12)
    // Bamboo shaft extending downward from grip.
    draw(pole, 'cylinder', BAMBOO, [0, -0.58, 0], [0.018, 1.32, 0.018])
    // Leather grip & wrist loop at top.
    draw(pole, 'cylinder', LEATHER, [0, 0.02, 0], [0.028, 0.13, 0.028])
    // Classic 1960s round bamboo/leather snow basket near the tip.
    draw(pole, 'cylinder', BASKET, [0, -1.12, 0], [0.11, 0.015, 0.11])
    root.addChild(pole)
    return pole
  }

  const leftSki = makeSki('leftSki', -0.13)
  const rightSki = makeSki('rightSki', 0.13)
  const leftPole = makePole('leftPole', -0.36)
  const rightPole = makePole('rightPole', 0.36)

  return {
    root,
    sync: (p) => {
      root.enabled = p.visible
      if (!p.visible) return
      leftSki.setLocalPosition(-0.13, 0, p.leftSkiZ)
      rightSki.setLocalPosition(0.13, 0, p.rightSkiZ)
      leftSki.setLocalEulerAngles(0, -p.skiV, 0)
      rightSki.setLocalEulerAngles(0, p.skiV, 0)
      leftPole.setLocalEulerAngles(p.leftPolePitch, 0, -6)
      rightPole.setLocalEulerAngles(p.rightPolePitch, 0, 6)
    },
  }
}

// A plume of smoke (searchSmoke.ts) as one mesh: SHELLS tubes one inside another, each a share of its opacity, so it is
// thick in the middle and soft at the edge.
const RINGS = 40
const SIDES = 14
const SHELLS = [1, 0.88, 0.76, 0.64, 0.5, 0.36, 0.2] as const

export const buildPlume = (app: pc.Application, root: pc.Entity, plume: Plume): pc.Entity => {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  SHELLS.forEach((shell, s) => {
    const first = s * (RINGS + 1) * SIDES
    for (let j = 0; j <= RINGS; j++) {
      const ring = ringAt(plume, j / RINGS)
      const alpha = 1 - (1 - ring.opacity) ** (1 / SHELLS.length)
      for (let i = 0; i < SIDES; i++) {
        const a = (i / SIDES) * 2 * Math.PI
        positions.push(ring.x + Math.cos(a) * ring.r * shell, ring.y, ring.z + Math.sin(a) * ring.r * shell)
        normals.push(Math.cos(a), 0, Math.sin(a))
        colors.push(1, 1, 1, alpha)
        if (j === RINGS) continue
        const here = first + j * SIDES + i
        const next = first + j * SIDES + ((i + 1) % SIDES)
        indices.push(here, here + SIDES, next, next, here + SIDES, next + SIDES)
      }
    }
  })
  const mesh = new pc.Mesh(app.graphicsDevice)
  mesh.setPositions(positions)
  mesh.setNormals(normals)
  mesh.setColors(colors)
  mesh.setIndices(indices)
  mesh.update()
  const material = new pc.StandardMaterial()
  material.diffuse = new pc.Color().fromString(plume.color)
  material.gloss = 0
  material.opacityVertexColor = true
  material.opacityVertexColorChannel = 'a'
  material.blendType = pc.BLEND_NORMAL
  material.depthWrite = false
  material.useFog = !plume.over
  material.update()
  const e = new pc.Entity(plume.mark)
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows: false, receiveShadows: false })
  root.addChild(e)
  return e
}
