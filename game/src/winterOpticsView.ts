import * as pc from 'playcanvas'
import type { Mark, Prop, Space } from './levels.ts'
import type { Lighting, Time } from './lighting.ts'
import type { LightPillar, SunDogsSpec, Vec3 } from './winterOptics.ts'
import {
  DIAMOND_DUST_COUNT,
  SKY_OPTICS_RADIUS,
  SPINDRIFT_COUNT,
  diamondDustStep,
  hexToRgb,
  lightPillarsFor,
  spindriftActive,
  spindriftStep,
  sunDogsSpec,
  winterOpticsActive,
} from './winterOptics.ts'

// PlayCanvas renderer for Fairbanks deep-winter atmospheric optics (winterOptics.ts, #573):
// - Sky-dome pass on skylineLayer (sun dogs + 22° halo + parhelic streak: at most 3 draw calls).
// - World-pass crossed vertical light pillars (1 merged draw call).
// - World-pass instanced diamond dust glints (1 draw call) and blowing spindrift ribbons (1 draw call).
// Total added draw calls: <= 5 in winter day, <= 3 in winter night, 0 indoors or outside winter/snow.

export type WinterOpticsView = Readonly<{
  setLighting: (l: Lighting) => void
  syncMarks: (active: (mark: Mark) => boolean) => void
  sync: (camEye: Vec3, groundY: number, t: number, reduced: boolean) => void
  dispose: () => void
}>

const makeTexture = (device: pc.GraphicsDevice, name: string, width: number, height: number, fill: (u: number, v: number) => readonly [number, number, number, number]): pc.Texture => {
  const px = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width
      const [r, g, b, a] = fill(u, v)
      const i = (y * width + x) * 4
      px[i] = Math.round(Math.max(0, Math.min(1, r)) * 255)
      px[i + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255)
      px[i + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255)
      px[i + 3] = Math.round(Math.max(0, Math.min(1, a)) * 255)
    }
  }
  return new pc.Texture(device, {
    name,
    width,
    height,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: false,
    minFilter: pc.FILTER_LINEAR,
    magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE,
    addressV: pc.ADDRESS_CLAMP_TO_EDGE,
    levels: [px],
  })
}

const additiveMaterial = (
  tex: pc.Texture,
  tintHex: string,
  opacity: number,
  opts: Readonly<{ depthTest?: boolean; useFog?: boolean; vertexColor?: boolean }> = {},
): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  const [r, g, b] = hexToRgb(tintHex)
  m.diffuse = new pc.Color(0, 0, 0)
  m.emissive = opts.vertexColor ? new pc.Color(1, 1, 1) : new pc.Color(r, g, b)
  m.emissiveMap = tex
  m.emissiveVertexColor = opts.vertexColor ?? false
  m.opacityMap = tex
  m.opacityMapChannel = 'a'
  m.opacity = opacity
  m.useLighting = false
  m.useFog = opts.useFog ?? true
  m.blendType = pc.BLEND_ADDITIVEALPHA
  m.depthWrite = false
  m.depthTest = opts.depthTest ?? true
  m.cull = pc.CULLFACE_NONE
  m.update()
  return m
}

// Soft vertical-tapered column texture: cleanly fades to 0 at top (v=1) and bottom (v=0),
// with horizontal Gaussian falloff and subtle upward taper.
const pillarTexture = (device: pc.GraphicsDevice): pc.Texture =>
  makeTexture(device, 'winter-pillar', 32, 64, (u, v) => {
    // v = 0 bottom (lamp), v = 1 top of column
    const bottomFade = Math.min(1, v / 0.14)
    const topFade = Math.pow(Math.max(0, 1 - v), 1.65)
    const vertical = bottomFade * topFade
    const halfWidth = 0.45 * (1 - 0.35 * v)
    const dx = Math.abs(u - 0.5) / Math.max(0.05, halfWidth)
    const horiz = Math.exp(-dx * dx * 3.2) * Math.max(0, 1 - dx)
    const a = vertical * horiz
    return [1, 1, 1, a]
  })

// Parhelion sprite: subtle inner warm-amber edge (toward sun, u < 0.5) blending to outer pale-ice tail (u > 0.5).
const parhelionTexture = (device: pc.GraphicsDevice, innerHex: string, outerHex: string): pc.Texture => {
  const inner = hexToRgb(innerHex)
  const outer = hexToRgb(outerHex)
  return makeTexture(device, 'winter-parhelion', 64, 64, (u, v) => {
    const dx = (u - 0.42) * 2.1
    const dy = (v - 0.5) * 1.45
    const r2 = dx * dx + dy * dy
    const core = Math.exp(-r2 * 4.2)
    const tail = u > 0.42 ? Math.exp(-(dy * dy) * 12) * Math.max(0, 1 - (u - 0.42) / 0.56) * 0.45 : 0
    const a = Math.min(1, core + tail)
    const k = Math.max(0, Math.min(1, (u - 0.25) / 0.5))
    return [
      inner[0] + (outer[0] - inner[0]) * k,
      inner[1] + (outer[1] - inner[1]) * k,
      inner[2] + (outer[2] - inner[2]) * k,
      a,
    ]
  })
}

// Radial soft glint for suspended diamond dust crystals.
const glintTexture = (device: pc.GraphicsDevice): pc.Texture =>
  makeTexture(device, 'winter-glint', 32, 32, (u, v) => {
    const dx = (u - 0.5) * 2
    const dy = (v - 0.5) * 2
    const r = Math.hypot(dx, dy)
    const core = Math.exp(-r * r * 7.5)
    const cross = (Math.exp(-Math.abs(dx) * 9) * Math.exp(-dy * dy * 3) + Math.exp(-Math.abs(dy) * 9) * Math.exp(-dx * dx * 3)) * 0.22
    const a = Math.max(0, Math.min(1, (core + cross) * Math.max(0, 1 - r)))
    return [1, 1, 1, a]
  })

// Soft horizontal wisp for low blowing snow spindrift ribbons.
const spindriftTexture = (device: pc.GraphicsDevice): pc.Texture =>
  makeTexture(device, 'winter-spindrift', 64, 32, (u, v) => {
    const endFade = Math.sin(Math.PI * u)
    const vFade = Math.sin(Math.PI * v) * Math.pow(Math.max(0, 1 - v), 0.5)
    const wisp = 0.65 + 0.35 * Math.sin(u * Math.PI * 5 + v * 4)
    return [1, 1, 1, Math.max(0, Math.min(1, endFade * vFade * wisp))]
  })

// Soft 1D band texture for the 22° halo ring and parhelic streak.
const bandTexture = (device: pc.GraphicsDevice): pc.Texture =>
  makeTexture(device, 'winter-band', 32, 32, (u, v) => {
    const across = Math.sin(Math.PI * v)
    const along = Math.pow(Math.sin(Math.PI * u), 0.45)
    return [1, 1, 1, across * across * along]
  })

// Orthonormal basis around a unit direction `dir`: returns [right, up].
const basisOf = (dir: Vec3): readonly [Vec3, Vec3] => {
  const upRef: Vec3 = Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]
  const rx = upRef[1] * dir[2] - upRef[2] * dir[1]
  const ry = upRef[2] * dir[0] - upRef[0] * dir[2]
  const rz = upRef[0] * dir[1] - upRef[1] * dir[0]
  const rl = Math.hypot(rx, ry, rz) || 1
  const right: Vec3 = [rx / rl, ry / rl, rz / rl]
  const ux = dir[1] * right[2] - dir[2] * right[1]
  const uy = dir[2] * right[0] - dir[0] * right[2]
  const uz = dir[0] * right[1] - dir[1] * right[0]
  return [right, [ux, uy, uz]]
}

// Builds a single merged mesh containing both parhelia quads on the sky dome (1 draw call).
const buildParheliaMesh = (device: pc.GraphicsDevice, spec: SunDogsSpec): pc.Mesh => {
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const r = SKY_OPTICS_RADIUS

  const pushDog = (dir: Vec3, sizeDeg: number, flipU: boolean): void => {
    const base = positions.length / 3
    const [right, up] = basisOf(dir)
    const half = r * Math.tan((sizeDeg * Math.PI) / 180)
    const cx = dir[0] * r
    const cy = dir[1] * r
    const cz = dir[2] * r
    const corners: readonly (readonly [number, number, number, number])[] = [
      [-1, -1, flipU ? 1 : 0, 0],
      [1, -1, flipU ? 0 : 1, 0],
      [1, 1, flipU ? 0 : 1, 1],
      [-1, 1, flipU ? 1 : 0, 1],
    ]
    for (const [sx, sy, u, v] of corners) {
      positions.push(
        cx + (right[0] * sx + up[0] * sy) * half,
        cy + (right[1] * sx + up[1] * sy) * half,
        cz + (right[2] * sx + up[2] * sy) * half,
      )
      uvs.push(u, v)
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }

  // Inner warm side faces the sun: left parhelion has sun to its right (+right), right has sun to its left (-right).
  pushDog(spec.left.dir, spec.left.sizeDeg, true)
  pushDog(spec.right.dir, spec.right.sizeDeg, false)

  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setUvs(0, uvs)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

// Builds the 22° circular ice-crystal halo ring on the sky dome (1 draw call).
const buildHaloMesh = (device: pc.GraphicsDevice, spec: SunDogsSpec): pc.Mesh => {
  const segs = 48
  const r = SKY_OPTICS_RADIUS
  const [right, up] = basisOf(spec.halo.centerDir)
  const rad0 = ((spec.halo.radiusDeg - spec.halo.thicknessDeg * 0.5) * Math.PI) / 180
  const rad1 = ((spec.halo.radiusDeg + spec.halo.thicknessDeg * 0.5) * Math.PI) / 180
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const pointAt = (theta: number, ang: number): Vec3 => {
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const ct = Math.cos(theta)
    const st = Math.sin(theta)
    return [
      (spec.halo.centerDir[0] * ca + (right[0] * ct + up[0] * st) * sa) * r,
      (spec.halo.centerDir[1] * ca + (right[1] * ct + up[1] * st) * sa) * r,
      (spec.halo.centerDir[2] * ca + (right[2] * ct + up[2] * st) * sa) * r,
    ]
  }

  for (let i = 0; i <= segs; i++) {
    const theta = (i / segs) * Math.PI * 2
    const p0 = pointAt(theta, rad0)
    const p1 = pointAt(theta, rad1)
    positions.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2])
    // Keep u near 0.5 so the full ring has uniform soft radial profile from bandTexture's v falloff.
    uvs.push(0.5, 0, 0.5, 1)
  }
  for (let i = 0; i < segs; i++) {
    const v = i * 2
    indices.push(v, v + 2, v + 3, v, v + 3, v + 1)
  }

  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setUvs(0, uvs)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

// Builds a faint horizontal parhelic streak arc at the sun's elevation (1 draw call).
const buildParhelicStreakMesh = (device: pc.GraphicsDevice, spec: SunDogsSpec): pc.Mesh => {
  const segs = 24
  const r = SKY_OPTICS_RADIUS
  const halfSpan = (spec.parhelicStreak.spanDeg * 0.5 * Math.PI) / 180
  const baseAz = (spec.parhelicStreak.azimuthDeg * Math.PI) / 180
  const elev = (spec.parhelicStreak.elevationDeg * Math.PI) / 180
  const halfThick = (1.1 * Math.PI) / 180
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  const dirAt = (a: number, e: number): Vec3 => [
    Math.sin(a) * Math.cos(e) * r,
    Math.sin(e) * r,
    -Math.cos(a) * Math.cos(e) * r,
  ]

  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const a = baseAz + (u * 2 - 1) * halfSpan
    const lo = dirAt(a, elev - halfThick)
    const hi = dirAt(a, elev + halfThick)
    positions.push(lo[0], lo[1], lo[2], hi[0], hi[1], hi[2])
    uvs.push(u, 0, u, 1)
  }
  for (let i = 0; i < segs; i++) {
    const v = i * 2
    indices.push(v, v + 2, v + 3, v, v + 3, v + 1)
  }

  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setUvs(0, uvs)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

// Builds one merged mesh of crossed vertical quads for all outdoor light pillars (1 draw call).
const buildPillarsMesh = (device: pc.GraphicsDevice, pillars: readonly LightPillar[]): pc.Mesh => {
  const positions: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const indices: number[] = []

  for (const p of pillars) {
    const [r, g, b] = hexToRgb(p.color)
    const hw = p.width * 0.5
    const planes: readonly (readonly [number, number])[] = [
      [1, 0],
      [0, 1],
    ]
    for (const [dx, dz] of planes) {
      const base = positions.length / 3
      const x0 = p.at[0] - dx * hw
      const z0 = p.at[2] - dz * hw
      const x1 = p.at[0] + dx * hw
      const z1 = p.at[2] + dz * hw
      const y0 = p.at[1] - 0.15
      const y1 = p.at[1] + p.height
      positions.push(x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0)
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1)
      // Scale vertex RGB by per-pillar opacity so one additive material carries all pillars cleanly.
      const cr = r * p.opacity
      const cg = g * p.opacity
      const cb = b * p.opacity
      colors.push(cr, cg, cb, 1, cr, cg, cb, 1, cr, cg, cb, 1, cr, cg, cb, 1)
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
  }

  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setUvs(0, uvs)
  mesh.setColors(colors, 4)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

// Crossed unit quad mesh for instanced diamond dust glints or blowing snow ribbons.
const crossedQuadMesh = (device: pc.GraphicsDevice, verticalOnly: boolean): pc.Mesh => {
  const positions = verticalOnly
    ? [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]
    : [
        -0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0,
        0, -0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0, 0.5, -0.5,
      ]
  const uvs = verticalOnly ? [0, 0, 1, 0, 1, 1, 0, 1] : [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1]
  const indices = verticalOnly ? [0, 1, 2, 0, 2, 3] : [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]
  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setUvs(0, uvs)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

export const buildWinterOptics = (
  app: pc.Application,
  root: pc.Entity,
  skyLayer: pc.Layer,
  space: Space,
  time: Time,
  initialLighting: Lighting,
  props: readonly Prop[],
): WinterOpticsView | undefined => {
  if (!winterOpticsActive(time.season, time.clock, space.interior)) return undefined

  const device = app.graphicsDevice
  const opticsRoot = new pc.Entity('winterOptics')
  root.addChild(opticsRoot)

  const materials: pc.Material[] = []
  const textures: pc.Texture[] = []
  const meshes: pc.Mesh[] = []
  const vbs: pc.VertexBuffer[] = []

  const keepMat = <M extends pc.Material>(m: M): M => {
    materials.push(m)
    return m
  }
  const keepTex = (t: pc.Texture): pc.Texture => {
    textures.push(t)
    return t
  }
  const keepMesh = (m: pc.Mesh): pc.Mesh => {
    meshes.push(m)
    return m
  }

  const bandTex = keepTex(bandTexture(device))
  const pillarTex = keepTex(pillarTexture(device))
  const glintTex = keepTex(glintTexture(device))
  const driftTex = keepTex(spindriftTexture(device))

  // Sky-dome container: centered on camEye every frame so the 22° halo and sun dogs sit at infinity.
  const skyRoot = new pc.Entity('winterSkyOptics')
  opticsRoot.addChild(skyRoot)

  let currentLighting = initialLighting
  let skyEntities: pc.Entity[] = []
  let skyMats: pc.StandardMaterial[] = []
  let skyMeshes: pc.Mesh[] = []
  let skyTextures: pc.Texture[] = []
  let pillarEntities: pc.Entity[] = []
  let pillarMats: pc.StandardMaterial[] = []
  let pillarMeshes: pc.Mesh[] = []
  let whilePillars: (readonly [pc.Entity, Mark])[] = []

  const clearSky = (): void => {
    skyEntities.forEach((e) => e.destroy())
    skyMats.forEach((m) => m.destroy())
    skyMeshes.forEach((m) => m.destroy())
    skyTextures.forEach((t) => t.destroy())
    skyEntities = []
    skyMats = []
    skyMeshes = []
    skyTextures = []
  }

  const clearPillars = (): void => {
    pillarEntities.forEach((e) => e.destroy())
    pillarMats.forEach((m) => m.destroy())
    pillarMeshes.forEach((m) => m.destroy())
    pillarEntities = []
    pillarMats = []
    pillarMeshes = []
    whilePillars = []
  }

  const rebuildSkyAndPillars = (l: Lighting): void => {
    clearSky()
    clearPillars()

    const dogs = sunDogsSpec(l, time.season, space.interior)
    if (dogs) {
      const dogTex = parhelionTexture(device, dogs.left.innerColor, dogs.left.outerColor)
      skyTextures.push(dogTex)

      const addSkyPart = (name: string, mesh: pc.Mesh, mat: pc.StandardMaterial, order: number): void => {
        const mi = new pc.MeshInstance(mesh, mat)
        mi.cull = false
        mi.drawOrder = order
        const e = new pc.Entity(name)
        e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false, layers: [skyLayer.id] })
        skyRoot.addChild(e)
        skyEntities.push(e)
        skyMeshes.push(mesh)
        skyMats.push(mat)
      }

      addSkyPart(
        'parhelicStreak',
        buildParhelicStreakMesh(device, dogs),
        additiveMaterial(bandTex, dogs.parhelicStreak.color, dogs.parhelicStreak.opacity, { depthTest: false, useFog: false }),
        10,
      )
      addSkyPart(
        'iceHalo22',
        buildHaloMesh(device, dogs),
        additiveMaterial(bandTex, dogs.halo.color, dogs.halo.opacity, { depthTest: false, useFog: false }),
        11,
      )
      addSkyPart(
        'sunDogs',
        buildParheliaMesh(device, dogs),
        additiveMaterial(dogTex, '#ffffff', dogs.left.opacity, { depthTest: false, useFog: false }),
        12,
      )
    }

    const pillars = lightPillarsFor(space, l, time.season, props)
    if (pillars.length > 0) {
      const grouped = new Map<Mark | undefined, LightPillar[]>()
      for (const p of pillars) {
        const list = grouped.get(p.while)
        if (list) list.push(p)
        else grouped.set(p.while, [p])
      }
      for (const [mark, group] of grouped) {
        const mesh = buildPillarsMesh(device, group)
        const mat = additiveMaterial(pillarTex, '#ffffff', 1, { depthTest: true, useFog: true, vertexColor: true })
        const mi = new pc.MeshInstance(mesh, mat)
        const entity = new pc.Entity(mark ? `lightPillars:${mark}` : 'lightPillars')
        entity.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false })
        if (mark) {
          entity.enabled = false
          whilePillars.push([entity, mark])
        }
        opticsRoot.addChild(entity)
        pillarEntities.push(entity)
        pillarMats.push(mat)
        pillarMeshes.push(mesh)
      }
    }
  }

  // Instanced diamond dust glints (1 draw call).
  const dustData = new Float32Array(DIAMOND_DUST_COUNT * 16)
  const dustVb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), DIAMOND_DUST_COUNT, {
    usage: pc.BUFFER_DYNAMIC,
    data: dustData,
  })
  vbs.push(dustVb)
  const dustMesh = keepMesh(crossedQuadMesh(device, false))
  const dustMat = keepMat(additiveMaterial(glintTex, '#e8ddd0', 0.35, { depthTest: true, useFog: true }))
  const dustMi = new pc.MeshInstance(dustMesh, dustMat)
  dustMi.setInstancing(dustVb, false)
  dustMi.cull = false
  const dustEntity = new pc.Entity('diamondDust')
  dustEntity.addComponent('render', { meshInstances: [dustMi], castShadows: false, receiveShadows: false })
  opticsRoot.addChild(dustEntity)

  // Instanced blowing snow spindrift ribbons on exposed snowfields only (1 draw call when present, 0 elsewhere).
  const hasSpindrift = spindriftActive(space.id, time.season, time.clock, space.interior)
  let driftData: Float32Array | undefined
  let driftVb: pc.VertexBuffer | undefined
  let driftMat: pc.StandardMaterial | undefined
  let driftEntity: pc.Entity | undefined
  if (hasSpindrift) {
    driftData = new Float32Array(SPINDRIFT_COUNT * 16)
    driftVb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), SPINDRIFT_COUNT, {
      usage: pc.BUFFER_DYNAMIC,
      data: driftData,
    })
    vbs.push(driftVb)
    const driftMesh = keepMesh(crossedQuadMesh(device, true))
    driftMat = keepMat(additiveMaterial(driftTex, '#e4dad6', 0.2, { depthTest: true, useFog: true }))
    const driftMi = new pc.MeshInstance(driftMesh, driftMat)
    driftMi.setInstancing(driftVb, false)
    driftMi.cull = false
    driftEntity = new pc.Entity('spindrift')
    driftEntity.addComponent('render', { meshInstances: [driftMi], castShadows: false, receiveShadows: false })
    opticsRoot.addChild(driftEntity)
  }

  const [m4, q, s, v] = [new pc.Mat4(), new pc.Quat(), new pc.Vec3(), new pc.Vec3()]
  let lastDustKey = ''
  let lastDriftKey = ''

  const setLighting = (l: Lighting): void => {
    currentLighting = l
    rebuildSkyAndPillars(l)
  }

  const syncMarks = (active: (mark: Mark) => boolean): void => {
    for (const [entity, mark] of whilePillars) {
      entity.enabled = active(mark)
    }
  }

  const sync = (camEye: Vec3, groundY: number, t: number, reduced: boolean): void => {
    skyRoot.setLocalPosition(camEye[0], camEye[1], camEye[2])

    const dust = diamondDustStep(camEye, t, currentLighting, time.season, space.interior, time.clock, reduced)
    dustEntity.enabled = dust.active
    if (dust.active) {
      const key = `${dust.color}|${dust.opacity.toFixed(3)}`
      if (key !== lastDustKey) {
        lastDustKey = key
        const [r, g, b] = hexToRgb(dust.color)
        dustMat.emissive.set(r, g, b)
        dustMat.opacity = dust.opacity
        dustMat.update()
      }
      q.set(0, 0, 0, 1)
      dust.glints.forEach((glint, i) => {
        const sc = glint.scale * (0.4 + 0.6 * (glint.alpha / Math.max(0.01, dust.opacity)))
        m4.setTRS(v.set(glint.pos[0], glint.pos[1], glint.pos[2]), q, s.set(sc, sc, sc))
        dustData.set(m4.data, i * 16)
      })
      dustVb.setData(dustData)
    }

    if (driftEntity && driftMat && driftVb && driftData) {
      const drift = spindriftStep(space.id, camEye, groundY, t, currentLighting, time.season, space.interior, time.clock, reduced)
      driftEntity.enabled = drift.active
      if (drift.active) {
        const key = `${drift.color}|${drift.opacity.toFixed(3)}`
        if (key !== lastDriftKey) {
          lastDriftKey = key
          const [r, g, b] = hexToRgb(drift.color)
          driftMat.emissive.set(r, g, b)
          driftMat.opacity = drift.opacity
          driftMat.update()
        }
        drift.ribbons.forEach((rib, i) => {
          q.setFromEulerAngles(0, (rib.yawRad * 180) / Math.PI, 0)
          m4.setTRS(v.set(rib.pos[0], rib.pos[1], rib.pos[2]), q, s.set(rib.length, rib.height, 1))
          driftData.set(m4.data, i * 16)
        })
        driftVb.setData(driftData)
      }
    }
  }

  const dispose = (): void => {
    clearSky()
    clearPillars()
    opticsRoot.destroy()
    vbs.forEach((vb) => vb.destroy())
    meshes.forEach((m) => m.destroy())
    materials.forEach((m) => m.destroy())
    textures.forEach((t) => t.destroy())
  }

  rebuildSkyAndPillars(initialLighting)
  return { setLighting, syncMarks, sync, dispose }
}
