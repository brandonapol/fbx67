import * as pc from 'playcanvas'
import type { State } from '../../text-game/src/types.ts'
import type { Lighting } from './lighting.ts'
import { CENTER, SIZE, heightAt } from './skiing.ts'
import { SKYLINE_RINGS, ringAppearance, ringMeshData, skylineStyle, skylineTransform } from './skyline.ts'
import type { SpotterMaterialId } from './spotterPlane.ts'
import { SPOTTER_MATERIALS, SPOTTER_PARTS, spotterPose, spotterVisible } from './spotterPlane.ts'
import { vec } from './world.ts'

// The search's slope, skyline, and spotter plane drawn rough: the ground of skiing.ts (heightAt) as one grid mesh of
// snow, shaded by its own normals; the distant ridge shell (skyline.ts, docs/art/README.md "Beyond the play area") on
// the background layer; and the high-wing bush spotter plane circling Lucy's stamped X when nightSignal === 'stampX'
// (spotterPlane.ts). render.ts calls buildSlope, buildSkyline, and buildSpotterPlane when the space is the search.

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
