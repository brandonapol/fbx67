import * as pc from 'playcanvas'
import type { Kind, Plant } from './campGround.ts'
import { EXTENT, GRID, SPECKS, SWARMS, WATER_Y, groundY, hash, heightmap, plants, speckAt, splatAt, sway } from './campGround.ts'
import { CACHE_BOX, CAMP_DRESSING, CRATES, DRESSING_KINDS, FIRE_RING, JERRY_CANS, LADDER_FOOT, MARKER_AT, STOVE_AT, TENT } from './camp.ts'
import type { CampDressing, DressingKind } from './camp.ts'
import type { Cast } from './characters.ts'
import { CURLY_HALF_ANGLE, CURLY_RANGE, curlyCampAnim, gaze } from './curly.ts'
import type { Game } from './prologue.ts'
import { curlyNow, hiding, seen } from './prologue.ts'
import type { Season } from './owensCamp.ts'
import { loadContainer, propUrl, spawnProp } from './props.ts'

// The survey camp drawn for real (#49): the bar's terrain from its heightmap (campGround.ts), painted from splat
// weights; the camp's structures as one merged mesh; the spruce, willow, alder, fireweed and tussocks instanced, one
// draw per kind, swaying in the wind; a mosquito haze over the willow; the crates and jerry cans from the prop kit.
// Curly's head turns ahead of his body; Owen's hiding moves the floorboard, the cache hatch and the trenching tool.
// The ground cone is off unless the accessibility option keeps it (frontEnd.ts, Prefs.cone).

type Rgb = readonly [number, number, number]

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

// Vertex colors go to the shader as they are, in linear light: the palette's sRGB hex is converted on the way in.
const linear = (c: Rgb): Rgb => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as unknown as Rgb

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]

// --- A mesh builder: boxes and tapered prisms under a transform, with a color per face and metric UVs. ---

type Builder = { positions: number[]; normals: number[]; colors: number[]; uvs: number[]; indices: number[] }

const builder = (): Builder => ({ positions: [], normals: [], colors: [], uvs: [], indices: [] })

const tmpV = new pc.Vec3()
const tmpU = new pc.Vec3()
const tmpN = new pc.Vec3()

const quad = (b: Builder, m: pc.Mat4, corners: readonly (readonly [number, number, number])[], color: Rgb): void => {
  const base = b.positions.length / 3
  const p = corners.map(([x, y, z]) => m.transformPoint(new pc.Vec3(x, y, z), new pc.Vec3()))
  tmpV.sub2(p[1], p[0])
  tmpU.sub2(p[3], p[0])
  tmpN.cross(tmpV, new pc.Vec3().sub2(p[2], p[0])).normalize()
  const uLen = Math.max(0.05, tmpV.length())
  const vLen = Math.max(0.05, tmpU.length())
  const uv = [
    [0, 0],
    [uLen, 0],
    [uLen, vLen],
    [0, vLen],
  ] as const
  const lin = linear(color)
  p.forEach((v, i) => {
    b.positions.push(v.x, v.y, v.z)
    b.normals.push(tmpN.x, tmpN.y, tmpN.z)
    b.colors.push(lin[0], lin[1], lin[2], 1)
    b.uvs.push(uv[i][0], uv[i][1])
  })
  b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

// A frustum: bottom w x d, top scaled by `top`, height h, from y 0. top 1 is a box.
// under: how the bottom face is shaded against the color; a foliage tier's underside takes the light bounced up off
// the bar and is lighter, not darker.
const frustum = (b: Builder, m: pc.Mat4, w: number, h: number, d: number, color: Rgb, top = 1, under = 0.9): void => {
  const [x0, z0, x1, z1] = [w / 2, d / 2, (w / 2) * top, (d / 2) * top]
  const lo = [[-x0, 0, -z0], [x0, 0, -z0], [x0, 0, z0], [-x0, 0, z0]] as const
  const hi = [[-x1, h, -z1], [x1, h, -z1], [x1, h, z1], [-x1, h, z1]] as const
  const side = shade(color, 0.92)
  quad(b, m, [hi[0], hi[3], hi[2], hi[1]], color)
  quad(b, m, [lo[0], lo[1], lo[2], lo[3]], shade(color, under))
  quad(b, m, [lo[0], hi[0], hi[1], lo[1]], side)
  quad(b, m, [lo[1], hi[1], hi[2], lo[2]], color)
  quad(b, m, [lo[2], hi[2], hi[3], lo[3]], side)
  quad(b, m, [lo[3], hi[3], hi[0], lo[0]], color)
}

const at = (x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): pc.Mat4 =>
  new pc.Mat4().setTRS(new pc.Vec3(x, y, z), new pc.Quat().setFromEulerAngles((pitch * 180) / Math.PI, (yaw * 180) / Math.PI, (roll * 180) / Math.PI), pc.Vec3.ONE)

const box = (b: Builder, x: number, y: number, z: number, w: number, h: number, d: number, color: string | Rgb, yaw = 0, pitch = 0, roll = 0): void =>
  frustum(b, at(x, y, z, yaw, pitch, roll), w, h, d, typeof color === 'string' ? rgb(color) : color)

// Foliage normals are bent up: a crown takes light from the sky like the leaves in it, so a tier's underside is never
// a black band facing the ground.
const bentUp = (normals: readonly number[]): number[] =>
  Array.from({ length: normals.length / 3 }).flatMap((_, i) => {
    const n = new pc.Vec3(normals[i * 3], normals[i * 3 + 1] + 1.5, normals[i * 3 + 2]).normalize()
    return [n.x, n.y, n.z]
  })

const toMesh = (device: pc.GraphicsDevice, b: Builder, foliage = false): pc.Mesh => {
  const mesh = new pc.Mesh(device)
  const normals = foliage ? bentUp(b.normals) : b.normals
  mesh.setPositions(b.positions)
  mesh.setNormals(normals)
  mesh.setColors(b.colors, 4)
  mesh.setUvs(0, b.uvs)
  mesh.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(b.positions, normals, b.uvs, b.indices), 4)
  mesh.setIndices(b.indices)
  mesh.update()
  return mesh
}

const vertexMaterial = (
  opts: Readonly<{
    map?: pc.Texture
    normal?: pc.Texture
    glossMap?: pc.Texture
    bumpiness?: number
    tiling?: number
    gloss?: number
    twoSided?: boolean
  }> = {},
): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  m.diffuse = new pc.Color(1, 1, 1)
  m.diffuseVertexColor = true
  // Effective gloss is gloss * glossMap.g; kept <= 0.7 (roughness >= 0.3) per docs/art/README.md#materials.
  m.gloss = opts.gloss ?? 0.3
  m.metalness = 0
  m.useMetalness = true
  const tiling = opts.tiling ?? 1
  if (opts.map) {
    m.diffuseMap = opts.map
    m.diffuseMapTiling = new pc.Vec2(tiling, tiling)
  }
  if (opts.normal) {
    m.normalMap = opts.normal
    m.normalMapTiling = new pc.Vec2(tiling, tiling)
    m.bumpiness = opts.bumpiness ?? 0.35
  }
  if (opts.glossMap) {
    m.glossMap = opts.glossMap
    m.glossMapTiling = new pc.Vec2(tiling, tiling)
  }
  if (opts.twoSided) m.cull = pc.CULLFACE_NONE
  m.update()
  return m
}

const flat = (hex: string, opts: Readonly<{ opacity?: number; unlit?: boolean }> = {}): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  const [r, g, b] = rgb(hex)
  m.diffuse = new pc.Color(r, g, b)
  m.gloss = 0.1
  m.useMetalness = true
  if (opts.unlit) {
    m.useLighting = false
    m.emissive = new pc.Color(r, g, b)
  }
  if (opts.opacity !== undefined) {
    m.opacity = opts.opacity
    m.blendType = pc.BLEND_NORMAL
    m.depthWrite = false
  }
  m.update()
  return m
}

const meshEntity = (name: string, mesh: pc.Mesh, material: pc.Material, shadows: Readonly<{ cast: boolean; receive: boolean }>): pc.Entity => {
  const e = new pc.Entity(name)
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows: shadows.cast, receiveShadows: shadows.receive })
  return e
}

// --- The ground: the heightmap as a grid, its splat weights mixed into vertex colors over a grain texture. ---

const LAYER: Readonly<Record<'gravel' | 'sand' | 'moss' | 'silt', Rgb>> = {
  gravel: rgb('#6a6153'),
  sand: rgb('#726856'),
  moss: rgb('#434a28'),
  silt: rgb('#57493a'),
}

const rgbaTexture = (device: pc.GraphicsDevice, n: number, data: Uint8Array, name?: string): pc.Texture => {
  const tex = new pc.Texture(device, { name, width: n, height: n, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT })
  const px = tex.lock() as Uint8Array
  px.set(data)
  tex.unlock()
  return tex
}

// Seamless periodic value noise on a tiling integer grid of `fx` x `fy` cells.
const tileNoise2 = (u: number, v: number, fx: number, fy: number, seed: number): number => {
  const x = u * fx
  const y = v * fy
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const sx = xf * xf * (3 - 2 * xf)
  const sy = yf * yf * (3 - 2 * yf)
  const h = (ix: number, iy: number): number => hash(((ix % fx) + fx) % fx + seed * 37, ((iy % fy) + fy) % fy + seed * 19)
  const a = h(xi, yi)
  const b = h(xi + 1, yi)
  const c = h(xi, yi + 1)
  const d = h(xi + 1, yi + 1)
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy
}

const tileNoise = (u: number, v: number, freq: number, seed: number): number => tileNoise2(u, v, freq, freq, seed)

// Builds a tiling tangent-space RGBA normal map from a scalar heightfield [0, 1].
export const normalFromHeight = (height: Float32Array, n: number, strength: number): Uint8Array => {
  const out = new Uint8Array(n * n * 4)
  const atH = (i: number, j: number): number => height[(((j % n) + n) % n) * n + (((i % n) + n) % n)]!
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const dx = (atH(i + 1, j) - atH(i - 1, j)) * strength
      const dy = (atH(i, j + 1) - atH(i, j - 1)) * strength
      const len = Math.hypot(dx, dy, 1)
      const o = (j * n + i) * 4
      out[o] = Math.round(((-dx / len) * 0.5 + 0.5) * 255)
      out[o + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255)
      out[o + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255)
      out[o + 3] = 255
    }
  return out
}

// Builds a tiling gloss map (smoothness = 1 - roughness) within [lo, hi] from a [0, 1] field.
export const glossFromField = (field: Float32Array, n: number, lo: number, hi: number): Uint8Array => {
  const out = new Uint8Array(n * n * 4)
  for (let k = 0; k < n * n; k++) {
    const v = Math.round(255 * Math.max(0, Math.min(1, lo + (hi - lo) * field[k]!)))
    const o = k * 4
    out[o] = v
    out[o + 1] = v
    out[o + 2] = v
    out[o + 3] = 255
  }
  return out
}

type PbrSet = Readonly<{ normal: pc.Texture; gloss: pc.Texture }>
type GroundSet = Readonly<{ albedo: pc.Texture; normal: pc.Texture; gloss: pc.Texture }>

export type TerrainMaterialSpec = Readonly<{
  kind: 'cobble' | 'snow'
  bumpiness: number
  gloss: number
  glossRange: readonly [number, number]
}>

// Winter snowpack uses soft wind-drifted snow maps with matte roughness >= 0.80 (effective gloss <= 0.20)
// instead of summer gravel cobble pavers.
export const terrainMaterialSpec = (winter?: Season): TerrainMaterialSpec =>
  winter
    ? { kind: 'snow', bumpiness: 0.22, gloss: 0.18, glossRange: [0.2, 0.88] }
    : { kind: 'cobble', bumpiness: 0.45, gloss: 0.34, glossRange: [0.25, 0.75] }

// Cobbles: each texel takes the nearest of a jittered grid of stone centers (wrapping, so the texture tiles), lit on
// its upper side and dark in the cracks between, each stone its own shade, over a fine grit; height drives normal and
// roughness breakup so the gravel bar is never flat plastic.
const cobbleMaps = (device: pc.GraphicsDevice): GroundSet => {
  const n = 128
  const albedo = new Uint8Array(n * n * 4)
  const height = new Float32Array(n * n)
  const smooth = new Float32Array(n * n)
  const cells = 12
  const size = n / cells
  const center = (ci: number, cj: number): readonly [number, number] => {
    const [wi, wj] = [((ci % cells) + cells) % cells, ((cj % cells) + cells) % cells]
    return [(ci + 0.2 + 0.6 * hash(wi, wj)) * size, (cj + 0.2 + 0.6 * hash(wj + 17, wi)) * size]
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [ci, cj] = [Math.floor(i / size), Math.floor(j / size)]
      const near = [-1, 0, 1]
        .flatMap((a) => [-1, 0, 1].map((b) => [ci + a, cj + b] as const))
        .map(([a, b]) => {
          const [cx, cy] = center(a, b)
          return { d: Math.hypot(i - cx, j - cy), cy, a, b }
        })
        .sort((p, q) => p.d - q.d)
      const edge = near[1].d - near[0].d
      const stoneHash = hash(((near[0].a % cells) + cells) % cells, ((near[0].b % cells) + cells) % cells)
      const tone = 0.8 + 0.18 * stoneHash
      const top = j < near[0].cy ? 0.06 : -0.04
      const crack = edge < 1.2 ? 0.78 : 1
      const grit = 0.05 * hash(i, j)
      const v = Math.round(255 * Math.max(0, Math.min(1, (tone + top + grit) * crack)))
      const k = j * n + i
      const o = k * 4
      albedo[o] = v
      albedo[o + 1] = v
      albedo[o + 2] = Math.round(v * 0.97)
      albedo[o + 3] = 255
      const dome = Math.min(1, edge / (size * 0.45))
      height[k] = dome * 0.75 + grit * 2.5
      smooth[k] = Math.max(0, Math.min(1, dome * 0.65 + 0.35 * stoneHash - grit * 2))
    }
  const [lo, hi] = terrainMaterialSpec().glossRange
  return {
    albedo: rgbaTexture(device, n, albedo, 'cobble-albedo'),
    normal: rgbaTexture(device, n, normalFromHeight(height, n, 2.4), 'cobble-normal'),
    gloss: rgbaTexture(device, n, glossFromField(smooth, n, lo, hi), 'cobble-gloss'),
  }
}

// Wind-drifted interior snowpack: gentle anisotropic sastrugi ripples and fine crystalline grain with zero stone
// cracks, paired with a matte roughness range (>= 0.80) and faint ice-crystal sparkle breakup.
export const buildSnowFields = (n = 128): Readonly<{ albedo: Uint8Array; height: Float32Array; smooth: Float32Array }> => {
  const albedo = new Uint8Array(n * n * 4)
  const height = new Float32Array(n * n)
  const smooth = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [u, v] = [i / n, j / n]
      const drift = tileNoise2(u, v, 2, 6, 11)
      const ripple = tileNoise2(u, v, 5, 14, 12)
      const grain = tileNoise2(u, v, 24, 24, 13)
      const h = 0.55 * drift + 0.3 * ripple + 0.15 * grain
      const sparkle = hash(i + 31, j + 47) > 0.96 ? 1 : 0
      const k = j * n + i
      height[k] = h
      smooth[k] = Math.max(0, Math.min(1, 0.35 * drift + 0.35 * (1 - ripple) + 0.15 * grain + 0.15 * sparkle))
      const tone = 0.93 + 0.065 * h + 0.005 * sparkle
      const o = k * 4
      albedo[o] = Math.round(255 * Math.min(1, tone * 0.97))
      albedo[o + 1] = Math.round(255 * Math.min(1, tone * 0.985))
      albedo[o + 2] = Math.round(255 * Math.min(1, tone))
      albedo[o + 3] = 255
    }
  return { albedo, height, smooth }
}

const snowMaps = (device: pc.GraphicsDevice): GroundSet => {
  const n = 128
  const { albedo, height, smooth } = buildSnowFields(n)
  const [lo, hi] = terrainMaterialSpec({ snow: '#dfe3e6', ice: '#b4c4cc' }).glossRange
  return {
    albedo: rgbaTexture(device, n, albedo, 'snow-albedo'),
    normal: rgbaTexture(device, n, normalFromHeight(height, n, 0.9), 'snow-normal'),
    gloss: rgbaTexture(device, n, glossFromField(smooth, n, lo, hi), 'snow-gloss'),
  }
}

// Painterly grain/wear PBR breakup for structures, props and foliage: subtle multi-octave normal and roughness variation
// so no world geometry reads as flat untextured plastic (docs/art/README.md#materials).
export const buildSurfaceFields = (n = 128): Readonly<{ height: Float32Array; smooth: Float32Array }> => {
  const height = new Float32Array(n * n)
  const smooth = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [u, v] = [i / n, j / n]
      const broad = tileNoise(u, v, 4, 1)
      const stroke = tileNoise(u, v, 12, 2)
      const fine = tileNoise(u, v, 28, 3)
      const grainH = 0.45 * broad + 0.35 * stroke + 0.2 * fine
      const k = j * n + i
      height[k] = grainH
      // Wear patches vary roughness across the surface without ever dropping into glossy plastic.
      smooth[k] = Math.max(0, Math.min(1, 0.55 * broad + 0.3 * (1 - stroke) + 0.15 * fine))
    }
  return { height, smooth }
}

const surfaceMaps = (device: pc.GraphicsDevice): PbrSet => {
  const n = 128
  const { height, smooth } = buildSurfaceFields(n)
  return {
    normal: rgbaTexture(device, n, normalFromHeight(height, n, 1.8)),
    gloss: rgbaTexture(device, n, glossFromField(smooth, n, 0.35, 0.85)),
  }
}

// Creek surface PBR breakup: stretched gentle flow ripples in summer, wind-scoured frost grain on winter ice.
const waterMaps = (device: pc.GraphicsDevice, winter: boolean): PbrSet => {
  const n = 128
  const height = new Float32Array(n * n)
  const smooth = new Float32Array(n * n)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [u, v] = [i / n, j / n]
      const a = winter ? tileNoise(u, v, 6, 7) : tileNoise(u, v, 4, 5)
      const b = winter ? tileNoise(u, v, 18, 8) : tileNoise(u, v, 12, 6)
      const k = j * n + i
      height[k] = 0.6 * a + 0.4 * b
      smooth[k] = 0.5 * a + 0.5 * (1 - b)
    }
  return {
    normal: rgbaTexture(device, n, normalFromHeight(height, n, winter ? 1.4 : 1.1)),
    gloss: rgbaTexture(device, n, glossFromField(smooth, n, 0.72, 0.96)),
  }
}

// In winter the snow lies over every layer, thinnest where the bar's relief shows through.
const SNOW_COVER = 0.88

const terrain = (device: pc.GraphicsDevice, winter?: Season): pc.Mesh => {
  const h = heightmap()
  const { x0, x1, z0, z1 } = EXTENT
  const dx = (x1 - x0) / (GRID - 1)
  const dz = (z1 - z0) / (GRID - 1)
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const y = (i: number, j: number): number => h[Math.max(0, Math.min(GRID - 1, j)) * GRID + Math.max(0, Math.min(GRID - 1, i))]
  for (let j = 0; j < GRID; j++)
    for (let i = 0; i < GRID; i++) {
      const x = x0 + dx * i
      const z = z0 + dz * j
      positions.push(x, y(i, j), z)
      const n = new pc.Vec3(-(y(i + 1, j) - y(i - 1, j)) / (2 * dx), 1, -(y(i, j + 1) - y(i, j - 1)) / (2 * dz)).normalize()
      normals.push(n.x, n.y, n.z)
      const s = splatAt(x, z)
      const bare = [0, 1, 2].map((k) => s.gravel * LAYER.gravel[k] + s.sand * LAYER.sand[k] + s.moss * LAYER.moss[k] + s.silt * LAYER.silt[k]) as unknown as Rgb
      const c = linear(winter ? mix(bare, rgb(winter.snow), SNOW_COVER) : bare)
      colors.push(c[0], c[1], c[2], 1)
      uvs.push(x / 3, z / 3)
    }
  for (let j = 0; j < GRID - 1; j++)
    for (let i = 0; i < GRID - 1; i++) {
      const a = j * GRID + i
      indices.push(a, a + GRID, a + 1, a + 1, a + GRID, a + GRID + 1)
    }
  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setNormals(normals)
  mesh.setColors(colors, 4)
  mesh.setUvs(0, uvs)
  mesh.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(positions, normals, uvs, indices), 4)
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

// --- The camp's structures, merged into one mesh. ---

const canvas = '#a39a80'
const canvasShade = '#8a826c'
const weathered = '#584836'
const darkWood = '#5e4c3a'
const stove = '#403c38'

const structures = (b: Builder, winter = false): void => {
  const { x, z, w, d, wall, ridge } = TENT
  const g0 = groundY(x, z)
  // The wall tent: four walls, the gable ends, the two roof slopes with a little overhang; the door flap tied back.
  box(b, x, g0, z - d / 2, w, wall, 0.04, canvasShade)
  box(b, x - w / 2, g0, z, 0.04, wall, d, canvasShade)
  box(b, x + w / 2, g0, z, 0.04, wall, d, canvas)
  box(b, x - w / 4 - 0.35, g0, z + d / 2, w / 2 - 0.7, wall, 0.04, canvas)
  box(b, x + w / 4 + 0.35, g0, z + d / 2, w / 2 - 0.7, wall, 0.04, canvas)
  box(b, x, g0, z + d / 2 + 0.25, 0.5, 1.2, 0.04, canvasShade, 0, -0.5)
  const slope = Math.atan2(ridge - wall, w / 2)
  const half = Math.hypot(w / 2, ridge - wall) + 0.15
  ;[-1, 1].forEach((side) => {
    const m = at(x + (side * w) / 4, g0 + (wall + ridge) / 2 - 0.03, z, 0, 0, -side * slope)
    frustum(b, m, half, 0.04, d + 0.3, rgb(side < 0 ? canvasShade : canvas))
  })
  ;[-1, 1].forEach((end) =>
    Array.from({ length: 5 }).forEach((_, i) => {
      const k = (i + 0.5) / 5
      box(b, x, g0 + wall + (ridge - wall) * (k - 0.1), z + (end * d) / 2, w * (1 - k), (ridge - wall) / 5, 0.04, canvasShade)
    }),
  )
  // The ridge pole sticking out at the ends, and in summer the stove and its pipe out through the roof (in winter the
  // stove is kicked over outside the door, owensCamp.ts).
  box(b, x, g0 + ridge, z, 0.08, 0.08, d + 0.6, darkWood)
  if (!winter) {
    box(b, STOVE_AT.x, g0, STOVE_AT.z, 0.55, 0.5, 0.75, stove)
    box(b, STOVE_AT.x + 0.15, g0 + 0.5, STOVE_AT.z - 0.2, 0.12, ridge, 0.12, '#3a3836')
    box(b, STOVE_AT.x + 0.15, g0 + ridge + 0.5, STOVE_AT.z - 0.2, 0.2, 0.08, 0.2, '#3a3836')
  }
  // The floor: planks inside the door, one of them loose behind the stove (drawn on its own, campView sync).
  Array.from({ length: 6 }).forEach((_, i) => box(b, x - w / 2 + 0.3 + i * 0.6, g0 + 0.01, z, 0.56, 0.03, d - 0.1, i % 2 ? '#7a6248' : '#6e5840'))
  // Guy-line stakes.
  ;[-1, 1].forEach((sx) => [-1, 1].forEach((sz) => box(b, x + sx * (w / 2 + 0.6), g0, z + sz * (d / 2 - 0.3), 0.05, 0.3, 0.05, darkWood)))

  // The meat cache: four poles, tin collars against the martens, the box with its shake roof, the ladder.
  const c = CACHE_BOX
  const gc = groundY(c.x, c.z)
  ;[-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      box(b, c.x + sx * (c.w / 2 - 0.1), gc, c.z + sz * (c.d / 2 - 0.1), 0.16, c.legs + 0.1, 0.16, weathered)
      box(b, c.x + sx * (c.w / 2 - 0.1), gc + 1.0, c.z + sz * (c.d / 2 - 0.1), 0.2, 0.35, 0.2, '#9a9a94')
    }),
  )
  box(b, c.x, gc + c.legs, c.z, c.w + 0.1, 0.08, c.d + 0.1, darkWood)
  box(b, c.x, gc + c.legs + 0.08, c.z, c.w, c.h - 0.2, c.d, weathered)
  ;[-1, 1].forEach((side) => box(b, c.x + (side * c.w) / 4, gc + c.legs + c.h - 0.18, c.z, c.w / 2 + 0.35, 0.06, c.d + 0.4, '#5a4a38', 0, 0, -side * 0.45))
  box(b, c.x, gc + c.legs + 0.2, c.z - c.d / 2 - 0.01, 0.62, 0.66, 0.03, '#584634')
  // Leaning from its foot to the hatch's sill on the cache's south face.
  const lean = Math.atan2(c.z - c.d / 2 - LADDER_FOOT.z, c.legs + 0.25)
  ;[-1, 1].forEach((side) => box(b, LADDER_FOOT.x + side * 0.22, gc, LADDER_FOOT.z, 0.07, c.legs + 0.25, 0.07, '#7a6650', 0, lean))
  Array.from({ length: 6 }).forEach((_, i) => {
    const y = 0.3 * (i + 1)
    box(b, LADDER_FOOT.x, gc + y, LADDER_FOOT.z + Math.tan(lean) * y, 0.5, 0.04, 0.05, '#7a6650')
  })

  // The survey marker: the iron pipe with its brass cap, a lath stake with red flagging, a mound of turned earth.
  const gm = groundY(MARKER_AT.x, MARKER_AT.z)
  box(b, MARKER_AT.x, gm - 0.05, MARKER_AT.z, 0.08, 0.5, 0.08, '#5a5550')
  box(b, MARKER_AT.x, gm + 0.45, MARKER_AT.z, 0.13, 0.04, 0.13, '#c9a640')
  box(b, MARKER_AT.x + 0.35, gm, MARKER_AT.z + 0.1, 0.04, 1.3, 0.02, '#cbb894', 0.3)
  box(b, MARKER_AT.x + 0.35, gm + 1.1, MARKER_AT.z + 0.1, 0.02, 0.18, 0.12, '#b8322a', 0.3)
  frustum(b, at(MARKER_AT.x, gm - 0.08, MARKER_AT.z + 0.6, 0.2), 0.9, 0.14, 0.6, rgb('#5a4a36'), 0.5)

  // The fire ring: stones, two charred logs, a grate, and the stumps they sit on.
  const gf = groundY(FIRE_RING.x, FIRE_RING.z)
  Array.from({ length: 11 }).forEach((_, i) => {
    const a = (i / 11) * Math.PI * 2
    const s = 0.16 + 0.06 * hash(i, 4.2)
    box(b, FIRE_RING.x + Math.cos(a) * 0.55, gf - 0.02, FIRE_RING.z + Math.sin(a) * 0.55, s * 1.4, s, s, shade(rgb('#8a8478'), 0.8 + 0.3 * hash(i, 1)), a)
  })
  box(b, FIRE_RING.x, gf, FIRE_RING.z, 0.7, 0.04, 0.7, '#2a2420')
  box(b, FIRE_RING.x - 0.1, gf + 0.02, FIRE_RING.z, 0.12, 0.1, 0.8, '#1e1a16', 0.6)
  box(b, FIRE_RING.x + 0.1, gf + 0.02, FIRE_RING.z, 0.12, 0.1, 0.8, '#26201a', -0.5)
  box(b, FIRE_RING.x, gf + 0.25, FIRE_RING.z, 0.5, 0.02, 0.4, '#3a3634')
  ;[[1.4, 0.2], [-1.2, 0.6], [0.3, -1.3]].forEach(([dx, dz], i) => box(b, FIRE_RING.x + dx, gf, FIRE_RING.z + dz, 0.4, 0.42, 0.4, i % 2 ? '#7a6248' : '#6e5840'))
  // A coffee pot on the grate.
  box(b, FIRE_RING.x + 0.1, gf + 0.27, FIRE_RING.z, 0.14, 0.2, 0.14, '#5c6a70', 0, 0, 0)
}

// --- Plants, instanced. Each kind is a small vertex-colored mesh, unit size; the instance scales and turns it. ---

export const buildPlantGeometry = (kind: Kind, winter?: Season): Builder => {
  const b = builder()
  if (kind === 'spruce') {
    // Black spruce: a spindly trunk, short drooping tiers, a clump at the top. In winter each bough tier carries
    // a snow-loaded upper cap over frost-dulled needles so the trees sit in the deep-winter snowpack.
    box(b, 0, 0, 0, 0.12, 5.2, 0.12, '#3a2e24')
    const snowCap = winter ? mix(rgb(winter.snow), rgb('#eef3f7'), 0.35) : undefined
    Array.from({ length: 7 }).forEach((_, i) => {
      const y = 0.6 + i * 0.62
      const r = 1.0 - i * 0.12
      const needle = mix(rgb('#38462e'), rgb('#455539'), (i % 3) / 2)
      frustum(b, at(0, y, 0, i * 0.7), r, 0.7, r, winter ? mix(needle, rgb(winter.snow), 0.18) : needle, 0.15, 1.3)
      if (snowCap) frustum(b, at(0, y + 0.32, 0, i * 0.7), r * 0.72, 0.36, r * 0.72, snowCap, 0.18, 0.92)
    })
    frustum(b, at(0, 4.9, 0), 0.45, 0.6, 0.45, winter ? mix(rgb('#2a3622'), rgb(winter.snow), 0.25) : rgb('#2a3622'), 0.2)
    if (snowCap) frustum(b, at(0, 5.18, 0), 0.34, 0.32, 0.34, snowCap, 0.2, 0.92)
  } else if (kind === 'willow' || kind === 'alder') {
    const tall = kind === 'alder' ? 2.6 : 1.6
    const leaf = kind === 'alder' ? ['#36462a', '#3e4e30'] : ['#43562e', '#4c6036']
    Array.from({ length: 6 }).forEach((_, i) => {
      const a = (i / 6) * Math.PI * 2
      const lean = 0.25 + 0.15 * (i % 2)
      box(b, Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15, 0.04, tall * 0.6, 0.04, '#5a4a3a', a, lean)
      frustum(b, at(Math.cos(a) * 0.45, tall * 0.35, Math.sin(a) * 0.45, a, lean * 0.6), 0.75, tall * 0.65, 0.6, rgb(leaf[i % 2]), 0.35)
    })
  } else if (kind === 'fireweed') {
    Array.from({ length: 4 }).forEach((_, i) => {
      const a = (i / 4) * Math.PI * 2 + 0.4
      const h = 0.8 + 0.25 * (i % 2)
      box(b, Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12, 0.03, h, 0.03, '#56602e', a, 0.08)
      frustum(b, at(Math.cos(a) * 0.12, h * 0.35, Math.sin(a) * 0.12, a), 0.16, h * 0.4, 0.05, rgb('#4a5a2a'), 0.6)
      frustum(b, at(Math.cos(a) * 0.14, h * 0.8, Math.sin(a) * 0.14, a), 0.06, h * 0.24, 0.06, rgb(i % 2 ? '#9a4a6e' : '#a85a80'), 0.3)
    })
  } else {
    frustum(b, at(0, 0, 0), 0.55, 0.22, 0.5, rgb('#55552f'), 0.6)
    Array.from({ length: 5 }).forEach((_, i) => {
      const a = (i / 5) * Math.PI * 2
      box(b, Math.cos(a) * 0.12, 0.15, Math.sin(a) * 0.12, 0.03, 0.32, 0.12, i % 2 ? '#716e42' : '#615f37', a, 0.5)
    })
  }
  return b
}

const plantMesh = (device: pc.GraphicsDevice, kind: Kind, winter?: Season): pc.Mesh => toMesh(device, buildPlantGeometry(kind, winter), true)

type Instanced = Readonly<{ kind: Kind; plants: readonly Plant[]; data: Float32Array; vb: pc.VertexBuffer; swaying: boolean }>

const writePlant = (data: Float32Array, i: number, p: Plant, lean: readonly [number, number], m: pc.Mat4, q: pc.Quat, s: pc.Vec3, v: pc.Vec3): void => {
  q.setFromEulerAngles((lean[0] * 180) / Math.PI, (p.yaw * 180) / Math.PI, (lean[1] * 180) / Math.PI)
  m.setTRS(v.set(p.x, p.y - 0.05, p.z), q, s.set(p.scale, p.scale, p.scale))
  data.set(m.data, i * 16)
}

const instanced = (device: pc.GraphicsDevice, root: pc.Entity, kind: Kind, material: pc.Material, winter?: Season): Instanced => {
  const list = plants[kind]
  const data = new Float32Array(list.length * 16)
  const [m, q, s, v] = [new pc.Mat4(), new pc.Quat(), new pc.Vec3(), new pc.Vec3()]
  list.forEach((p, i) => writePlant(data, i, p, [0, 0], m, q, s, v))
  const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), list.length, { usage: pc.BUFFER_DYNAMIC, data })
  const mi = new pc.MeshInstance(plantMesh(device, kind, winter), material)
  mi.setInstancing(vb, false)
  const e = new pc.Entity(kind)
  e.addComponent('render', { meshInstances: [mi], castShadows: kind !== 'tussock', receiveShadows: true })
  root.addChild(e)
  return { kind, plants: list, data, vb, swaying: kind !== 'tussock' }
}

// --- Camp dressing props, instanced per kind (docs/art/README.md#density). ---

const dressingMesh = (device: pc.GraphicsDevice, kind: DressingKind): pc.Mesh => {
  const b = builder()
  if (kind === 'drum') {
    box(b, 0, 0, 0, 0.56, 0.88, 0.56, '#6f3628')
    box(b, 0, 0.24, 0, 0.59, 0.05, 0.59, '#4f2b22')
    box(b, 0, 0.6, 0, 0.59, 0.05, 0.59, '#4f2b22')
    box(b, 0.14, 0.88, 0.1, 0.08, 0.04, 0.08, '#4e4a44')
  } else if (kind === 'jerrycan') {
    box(b, 0, 0, 0, 0.18, 0.42, 0.34, '#555c3c')
    box(b, 0, 0.42, 0, 0.14, 0.04, 0.24, '#464c34')
    box(b, 0, 0.42, 0.12, 0.06, 0.06, 0.06, '#4a4640')
  } else if (kind === 'lantern') {
    frustum(b, at(0, 0, 0), 0.18, 0.12, 0.18, rgb('#3f5742'), 0.82)
    box(b, 0, 0.12, 0, 0.12, 0.04, 0.12, '#9e8648')
    box(b, 0, 0.16, 0, 0.12, 0.12, 0.12, '#c6bfa8')
    frustum(b, at(0, 0.28, 0), 0.17, 0.06, 0.17, rgb('#3c4f3e'), 0.55)
  } else if (kind === 'cookware') {
    frustum(b, at(0, 0, 0), 0.26, 0.15, 0.26, rgb('#3c3a38'), 1.06)
    box(b, 0, 0.15, 0, 0.28, 0.03, 0.28, '#4a4642')
    box(b, 0.19, 0.11, 0, 0.14, 0.025, 0.03, '#343230')
  } else if (kind === 'stake') {
    box(b, 0, 0, 0, 0.05, 0.72, 0.03, '#bfa986', 0, 0.06)
    box(b, 0.02, 0.56, 0.03, 0.03, 0.14, 0.1, '#9c4338', 0.2, 0.06)
  } else if (kind === 'firewood') {
    // Five split spruce logs stacked in two tiers.
    ;[-0.12, 0, 0.12].forEach((z, i) => box(b, 0, 0, z, 0.52, 0.12, 0.11, i % 2 ? '#594736' : '#6c5640', (i - 1) * 0.03))
    ;[-0.06, 0.06].forEach((z, i) => box(b, 0.01, 0.12, z, 0.48, 0.12, 0.11, i ? '#8f7758' : '#634f3c', (i - 0.5) * 0.05))
  } else if (kind === 'coreBox') {
    box(b, 0, 0, 0, 0.68, 0.14, 0.34, '#846c4c')
    box(b, 0, 0.11, 0, 0.62, 0.05, 0.28, '#5a4834')
    ;[-0.08, 0.08].forEach((z) => box(b, 0, 0.12, z, 0.56, 0.04, 0.07, '#6f6e68'))
  } else if (kind === 'stool') {
    ;[-0.14, 0.14].forEach((x) => {
      box(b, x, 0, 0, 0.04, 0.44, 0.04, '#7a6246', 0, 0.32)
      box(b, x, 0, 0, 0.04, 0.44, 0.04, '#7a6246', 0, -0.32)
    })
    box(b, 0, 0.41, 0, 0.38, 0.035, 0.34, '#9a8e74')
  } else if (kind === 'washbasin') {
    frustum(b, at(0, 0, 0), 0.3, 0.15, 0.3, rgb('#84888a'), 1.32)
    box(b, 0, 0.14, 0, 0.4, 0.02, 0.4, '#989c9e')
  } else {
    // tarpBundle: rolled canvas tarp with two rope ties.
    box(b, 0, 0, 0, 0.64, 0.24, 0.26, '#7a785c')
    box(b, 0, 0.03, 0.11, 0.62, 0.18, 0.05, '#68664e')
    ;[-0.18, 0.18].forEach((x) => box(b, x, 0, 0, 0.04, 0.26, 0.28, '#9c8c6c'))
  }
  return toMesh(device, b)
}

const instancedDressing = (device: pc.GraphicsDevice, root: pc.Entity, kind: DressingKind, list: readonly CampDressing[], material: pc.Material): void => {
  if (list.length === 0) return
  const data = new Float32Array(list.length * 16)
  const [m, q, s, v] = [new pc.Mat4(), new pc.Quat(), new pc.Vec3(), new pc.Vec3()]
  list.forEach((p, i) => {
    q.setFromEulerAngles(0, (p.yaw * 180) / Math.PI, 0)
    m.setTRS(v.set(p.at.x, groundY(p.at.x, p.at.z) - 0.01, p.at.z), q, s.set(p.scale, p.scale, p.scale))
    data.set(m.data, i * 16)
  })
  const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), list.length, { usage: pc.BUFFER_STATIC, data })
  const mi = new pc.MeshInstance(dressingMesh(device, kind), material)
  mi.setInstancing(vb, false)
  const e = new pc.Entity(`dressing_${kind}`)
  e.addComponent('render', { meshInstances: [mi], castShadows: true, receiveShadows: true })
  root.addChild(e)
}

// --- The mosquito haze: specks over the willow. ---

const specks = (device: pc.GraphicsDevice, root: pc.Entity, material: pc.Material): Readonly<{ data: Float32Array; vb: pc.VertexBuffer }> => {
  const n = SWARMS.length * SPECKS
  const data = new Float32Array(n * 16)
  const vb = new pc.VertexBuffer(device, pc.VertexFormat.getDefaultInstancingFormat(device), n, { usage: pc.BUFFER_DYNAMIC, data })
  const b = builder()
  box(b, 0, 0, 0, 0.02, 0.012, 0.02, '#1a1a18')
  const mi = new pc.MeshInstance(toMesh(device, b), material)
  mi.setInstancing(vb, false)
  const e = new pc.Entity('mosquitoes')
  e.addComponent('render', { meshInstances: [mi], castShadows: false, receiveShadows: false })
  root.addChild(e)
  return { data, vb }
}

// The sight fan for the accessibility option: Curly's range and half-angle on the ground.
const fan = (device: pc.GraphicsDevice, range: number, half: number, steps = 18): pc.Mesh => {
  const points = Array.from({ length: steps + 1 }, (_, i) => -half + (2 * half * i) / steps)
  const positions = [0, 0.06, 0, ...points.flatMap((a) => [Math.sin(a) * range, 0.06, Math.cos(a) * range])]
  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setNormals(Array.from({ length: positions.length / 3 }).flatMap(() => [0, 1, 0]))
  mesh.setIndices(points.slice(1).flatMap((_, i) => [0, i + 1, i + 2]))
  mesh.update()
  return mesh
}

// The crate and jerry can glTFs from the prop kit, loaded once per app and placed when they arrive.
const kit = new WeakMap<pc.Application, Promise<readonly [pc.Asset, pc.Asset]>>()

const loadKit = (app: pc.Application, base: string): Promise<readonly [pc.Asset, pc.Asset]> => {
  const had = kit.get(app)
  if (had) return had
  const p = Promise.all([loadContainer(app, propUrl(base, 'crate')), loadContainer(app, propUrl(base, 'jerrycan'))] as const)
  kit.set(app, p)
  return p
}

export type CampView = Readonly<{
  sync: (g: Game, curly: pc.Entity | undefined, cast: Cast, cone: boolean, reduced?: boolean) => void
  dispose: () => void
}>

const HEAD_BONE = 'Head'

const heads = new WeakMap<pc.Entity, pc.GraphNode | null>()

const headOf = (e: pc.Entity): pc.GraphNode | null => {
  if (!heads.has(e)) heads.set(e, e.findByName(HEAD_BONE))
  return heads.get(e) ?? null
}

// `winter` is the season laid over the camp in Act 3 (owensCamp.ts): snow on the ground, ice on the creek, and no
// willow, alder, fireweed or tussocks above the snow, no mosquitoes and no Curly's sight.
export const buildCamp = (app: pc.Application, root: pc.Entity, base: string, winter?: Season): CampView => {
  const device = app.graphicsDevice
  const materials: pc.Material[] = []
  const keep = <M extends pc.Material>(m: M): M => {
    materials.push(m)
    return m
  }
  const textures: pc.Texture[] = []

  const groundSpec = terrainMaterialSpec(winter)
  const groundPbr = groundSpec.kind === 'snow' ? snowMaps(device) : cobbleMaps(device)
  const surface = surfaceMaps(device)
  const creekPbr = waterMaps(device, Boolean(winter))
  textures.push(groundPbr.albedo, groundPbr.normal, groundPbr.gloss, surface.normal, surface.gloss, creekPbr.normal, creekPbr.gloss)

  const ground = meshEntity(
    'terrain',
    terrain(device, winter),
    keep(
      vertexMaterial({
        map: groundPbr.albedo,
        normal: groundPbr.normal,
        glossMap: groundPbr.gloss,
        bumpiness: groundSpec.bumpiness,
        gloss: groundSpec.gloss,
        tiling: 1,
      }),
    ),
    { cast: false, receive: true },
  )
  root.addChild(ground)

  const water = new pc.Entity('creek')
  water.addComponent('render', { type: 'plane', castShadows: false, receiveShadows: true })
  const wm = keep(winter ? flat(winter.ice) : flat('#46616a', { opacity: 0.82 }))
  wm.gloss = winter ? 0.88 : 0.78
  wm.normalMap = creekPbr.normal
  wm.normalMapTiling = new pc.Vec2(24, 2)
  wm.bumpiness = winter ? 0.28 : 0.22
  wm.glossMap = creekPbr.gloss
  wm.glossMapTiling = new pc.Vec2(24, 2)
  wm.update()
  if (water.render) water.render.material = wm
  water.setLocalPosition(5, WATER_Y, 10.4)
  water.setLocalScale(150, 1, 6.2)
  root.addChild(water)

  const campMat = keep(vertexMaterial({ normal: surface.normal, glossMap: surface.gloss, bumpiness: 0.35, gloss: 0.32, tiling: 1 }))
  const b = builder()
  structures(b, Boolean(winter))
  root.addChild(meshEntity('camp', toMesh(device, b), campMat, { cast: true, receive: true }))

  DRESSING_KINDS.forEach((kind) =>
    instancedDressing(
      device,
      root,
      kind,
      CAMP_DRESSING.filter((p) => p.kind === kind),
      campMat,
    ),
  )

  const leaf = keep(vertexMaterial({ normal: surface.normal, glossMap: surface.gloss, bumpiness: 0.25, gloss: 0.22, twoSided: true }))
  // In winter the willow, alder, fireweed and tussocks are bare and under the snow: only the spruce stand out of it.
  const kinds: readonly Kind[] = winter ? ['spruce'] : ['spruce', 'willow', 'alder', 'fireweed', 'tussock']
  const groves = kinds.map((k) => instanced(device, root, k, leaf, winter))
  const haze = winter ? undefined : specks(device, root, campMat)

  // What moves when Owen hides: the loose floorboard behind the stove, the cache's hatch, the trenching tool.
  const part = (name: string, w: number, h: number, d: number, hex: string, pivot: readonly [number, number, number], offset: readonly [number, number, number]): pc.Entity => {
    const e = new pc.Entity(name)
    const pb = builder()
    box(pb, offset[0], offset[1], offset[2], w, h, d, hex)
    e.addComponent('render', { meshInstances: [new pc.MeshInstance(toMesh(device, pb), campMat)], castShadows: true, receiveShadows: true })
    e.setLocalPosition(pivot[0], pivot[1], pivot[2])
    root.addChild(e)
    return e
  }
  const gt = groundY(TENT.x, TENT.z)
  const board = part('floorboard', 0.5, 0.035, 0.7, '#7e664c', [STOVE_AT.x - 0.1, gt + 0.03, STOVE_AT.z + 0.35], [0, 0, -0.35])
  const gc = groundY(CACHE_BOX.x, CACHE_BOX.z)
  const hatch = part('hatch', 0.6, 0.64, 0.03, '#5a4836', [CACHE_BOX.x - 0.3, gc + CACHE_BOX.legs + 0.2, CACHE_BOX.z - CACHE_BOX.d / 2 - 0.03], [0.3, 0, 0])
  const shovel = new pc.Entity('trenching tool')
  const sb = builder()
  box(sb, 0, 0, 0, 0.035, 0.6, 0.035, '#5a4a36')
  box(sb, 0, -0.18, 0, 0.16, 0.2, 0.02, '#4a5040')
  shovel.addComponent('render', { meshInstances: [new pc.MeshInstance(toMesh(device, sb), campMat)], castShadows: true, receiveShadows: true })
  root.addChild(shovel)

  const cone = new pc.Entity('sight')
  const coneMats = [keep(flat('#e8e2c8', { opacity: 0.12, unlit: true })), keep(flat('#ffe9a8', { opacity: 0.3, unlit: true })), keep(flat('#ff4a3a', { opacity: 0.45, unlit: true }))] as const
  cone.addComponent('render', { meshInstances: [new pc.MeshInstance(fan(device, CURLY_RANGE, CURLY_HALF_ANGLE), coneMats[0])], castShadows: false })
  root.addChild(cone)

  const alive = { on: true }
  loadKit(app, base).then(
    ([crate, can]) => {
      if (!alive.on) return
      CRATES.forEach((c, i) => {
        const e = spawnProp(crate, `crate${i}`)
        e.setLocalPosition(c.at.x, groundY(c.at.x, c.at.z) + (i === 2 ? 0.45 : 0), c.at.z)
        e.setLocalEulerAngles(0, (c.yaw * 180) / Math.PI, 0)
        root.addChild(e)
      })
      JERRY_CANS.forEach((c, i) => {
        const e = spawnProp(can, `jerrycan${i}`)
        e.setLocalPosition(c.at.x, groundY(c.at.x, c.at.z), c.at.z)
        e.setLocalEulerAngles(0, (c.yaw * 180) / Math.PI, 0)
        root.addChild(e)
      })
    },
    (err: unknown) => console.warn('camp props did not load', err),
  )

  const [m4, q, s, v] = [new pc.Mat4(), new pc.Quat(), new pc.Vec3(), new pc.Vec3()]
  const turn = new pc.Quat()

  const sync = (gm: Game, curly: pc.Entity | undefined, cast: Cast, coneOn: boolean, reduced = false): void => {
    const t = gm.t
    groves.forEach((gr) => {
      if (!gr.swaying) return
      gr.plants.forEach((p, i) => writePlant(gr.data, i, p, reduced ? [0, 0] : sway(p, gr.kind, t), m4, q, s, v))
      gr.vb.setData(gr.data)
    })
    if (haze) {
      const ht = reduced ? 0 : t
      SWARMS.forEach((_, sw) =>
        Array.from({ length: SPECKS }).forEach((__, i) => {
          const [x, y, z] = speckAt(sw, i, ht)
          m4.setTranslate(x, y, z)
          haze.data.set(m4.data, (sw * SPECKS + i) * 16)
        }),
      )
      haze.vb.setData(haze.data)
    }

    const pose = curlyNow(gm)
    if (curly) {
      curly.setLocalPosition(pose.at.x, groundY(pose.at.x, pose.at.z), pose.at.z)
      curly.setLocalEulerAngles(0, (pose.heading * 180) / Math.PI, 0)
      const anim = curlyCampAnim(pose, reduced)
      cast.play(curly, anim.clip, anim.rate)
      // His head turns ahead of his body: applied over the clip's pose, after the animation has run this frame.
      const head = headOf(curly)
      if (head && Math.abs(pose.head) > 1e-3) {
        turn.setFromEulerAngles(0, (pose.head * 180) / Math.PI, 0)
        head.setRotation(turn.mul(head.getRotation()))
      }
    }

    cone.enabled = coneOn && !winter
    if (cone.enabled) {
      cone.setLocalPosition(pose.at.x, groundY(pose.at.x, pose.at.z), pose.at.z)
      cone.setLocalEulerAngles(0, (gaze(pose) * 180) / Math.PI, 0)
      const mi = cone.render?.meshInstances[0]
      if (mi) mi.material = !pose.eyes ? coneMats[0] : seen(gm) ? coneMats[2] : coneMats[1]
    }

    const h = hiding(gm)
    board.setLocalEulerAngles(h?.spot === 'stove' ? -70 * h.tool : 0, 0, 0)
    hatch.setLocalEulerAngles(0, h?.spot === 'cache' ? -100 * h.tool : 0, 0)
    shovel.enabled = h?.spot === 'marker'
    if (h?.spot === 'marker') {
      const k = h.tool
      shovel.setLocalPosition(MARKER_AT.x + 0.15, groundY(MARKER_AT.x, MARKER_AT.z + 0.55) + 0.35 + 0.15 * k, MARKER_AT.z + 0.55)
      shovel.setLocalEulerAngles(-25 - 30 * k, 0, 0)
    }
  }

  const dispose = (): void => {
    alive.on = false
    materials.forEach((m) => m.destroy())
    textures.forEach((x) => x.destroy())
  }

  return { sync, dispose }
}
