import * as pc from 'playcanvas'
import type { Lighting } from './lighting.ts'
import { CENTER, SIZE, heightAt } from './skiing.ts'
import { SKYLINE_RINGS, ringAppearance, ringMeshData, skylineStyle, skylineTransform } from './skyline.ts'
import { vec } from './world.ts'

// The search's slope and skyline drawn rough: the ground of skiing.ts (heightAt) as one grid mesh of snow, shaded by
// its own normals, and the distant ridge shell (skyline.ts, docs/art/README.md "Beyond the play area") on the
// background layer. render.ts calls buildSlope and buildSkyline when the space is the search.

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
