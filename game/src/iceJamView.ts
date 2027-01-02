import * as pc from 'playcanvas'
import type { Game } from './prologue.ts'
import { shows } from './prologue.ts'
import type { SurfaceSpec } from './iceJam.ts'
import {
  BANK_FLORA,
  CUTBANK_SNAGS,
  D,
  EMBER_LIGHT,
  FUSE_TIP,
  ICE_JAM_MATERIALS,
  MELTWATER_PUDDLES,
  TILTED_SLABS,
  W,
  fuseEmber,
  pieces,
  riverDrift,
} from './iceJam.ts'

// Painterly breakup river & ice jam view (iceJam.ts, docs/art/targets/breakup-ice-jam.webp).
// Builds procedural cracked/silt-streaked ice, fast-flowing silty breakup water, dark meltwater puddles, tilted
// pressure slabs, weathered driftwood snags, a frost-heaved mud cutbank with spruce/willow silhouettes, and a warm
// animated fuse ember glow while `fuseLit` — merged into a handful of draw calls to stay well within budget.

export type IceJamView = Readonly<{
  sync: (g: Game, dt: number, reducedMotion: boolean) => void
  dispose: () => void
}>

type Rgb = readonly [number, number, number]

const rgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

const linear = (c: Rgb): Rgb => c.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as unknown as Rgb

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]

const shade = (c: Rgb, k: number): Rgb => [c[0] * k, c[1] * k, c[2] * k]

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const hash = (x: number, y: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return s - Math.floor(s)
}

const valueNoise = (x: number, y: number, period: number): number => {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const ux = fx * fx * (3 - 2 * fx)
  const uy = fy * fy * (3 - 2 * fy)
  const w = (n: number) => ((n % period) + period) % period
  const a = hash(w(ix), w(iy))
  const b = hash(w(ix + 1), w(iy))
  const c = hash(w(ix), w(iy + 1))
  const d = hash(w(ix + 1), w(iy + 1))
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy
}

// --- Mesh builder: vertex-colored, UV-mapped boxes, frustums, and organic puddles. ---

type Builder = { positions: number[]; normals: number[]; colors: number[]; uvs: number[]; indices: number[] }

const builder = (): Builder => ({ positions: [], normals: [], colors: [], uvs: [], indices: [] })

const tmpV = new pc.Vec3()
const tmpW = new pc.Vec3()
const tmpN = new pc.Vec3()

const quad = (
  b: Builder,
  m: pc.Mat4,
  corners: readonly (readonly [number, number, number])[],
  color: Rgb,
  uvScale = 0.25,
): void => {
  const base = b.positions.length / 3
  const p = corners.map(([x, y, z]) => m.transformPoint(new pc.Vec3(x, y, z), new pc.Vec3()))
  tmpN.cross(tmpV.sub2(p[1], p[0]), tmpW.sub2(p[2], p[0])).normalize()
  const lin = linear(color)
  const useVerticalUv = Math.abs(tmpN.y) < 0.55
  p.forEach((v) => {
    b.positions.push(v.x, v.y, v.z)
    b.normals.push(tmpN.x, tmpN.y, tmpN.z)
    b.colors.push(lin[0], lin[1], lin[2], 1)
    if (useVerticalUv) b.uvs.push((v.x + v.z) * uvScale, v.y * uvScale)
    else b.uvs.push(v.x * uvScale, v.z * uvScale)
  })
  b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
}

const at = (x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0): pc.Mat4 =>
  new pc.Mat4().setTRS(
    new pc.Vec3(x, y, z),
    new pc.Quat().setFromEulerAngles((pitch * 180) / Math.PI, (yaw * 180) / Math.PI, (roll * 180) / Math.PI),
    pc.Vec3.ONE,
  )

const frustum = (
  b: Builder,
  m: pc.Mat4,
  w: number,
  h: number,
  d: number,
  color: Rgb,
  top = 1,
  sideColor = shade(color, 0.9),
  under = 0.85,
  uvScale = 0.25,
): void => {
  const [x0, z0, x1, z1] = [w / 2, d / 2, (w / 2) * top, (d / 2) * top]
  const lo = [[-x0, 0, -z0], [x0, 0, -z0], [x0, 0, z0], [-x0, 0, z0]] as const
  const hi = [[-x1, h, -z1], [x1, h, -z1], [x1, h, z1], [-x1, h, z1]] as const
  quad(b, m, [hi[0], hi[3], hi[2], hi[1]], color, uvScale)
  quad(b, m, [lo[0], lo[1], lo[2], lo[3]], shade(color, under), uvScale)
  quad(b, m, [lo[0], hi[0], hi[1], lo[1]], sideColor, uvScale)
  quad(b, m, [lo[1], hi[1], hi[2], lo[2]], mix(color, sideColor, 0.5), uvScale)
  quad(b, m, [lo[2], hi[2], hi[3], lo[3]], sideColor, uvScale)
  quad(b, m, [lo[3], hi[3], hi[0], lo[0]], mix(color, sideColor, 0.5), uvScale)
}

const bentUp = (normals: readonly number[]): number[] =>
  Array.from({ length: normals.length / 3 }).flatMap((_, i) => {
    const n = new pc.Vec3(normals[i * 3], normals[i * 3 + 1] + 1.4, normals[i * 3 + 2]).normalize()
    return [n.x, n.y, n.z]
  })

const toMesh = (device: pc.GraphicsDevice, b: Builder, foliage = false): pc.Mesh => {
  const mesh = new pc.Mesh(device)
  mesh.setPositions(b.positions)
  mesh.setNormals(foliage ? bentUp(b.normals) : b.normals)
  mesh.setColors(b.colors, 4)
  mesh.setUvs(0, b.uvs)
  mesh.setIndices(b.indices)
  mesh.update()
  return mesh
}

// --- Procedural painterly textures (albedo + tangent-space normal map from height field). ---

const heightToNormal = (device: pc.GraphicsDevice, heights: Float32Array, n: number, strength: number, name: string): pc.Texture => {
  const tex = new pc.Texture(device, {
    name,
    width: n,
    height: n,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
  })
  const px = tex.lock() as Uint8Array
  const atH = (x: number, y: number): number => heights[((y + n) % n) * n + ((x + n) % n)]
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const dx = (atH(i + 1, j) - atH(i - 1, j)) * strength
      const dy = (atH(i, j + 1) - atH(i, j - 1)) * strength
      const inv = 1 / Math.hypot(dx, dy, 1)
      const o = (j * n + i) * 4
      px[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255)
      px[o + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255)
      px[o + 2] = Math.round((inv * 0.5 + 0.5) * 255)
      px[o + 3] = 255
    }
  }
  tex.unlock()
  return tex
}

type TexturePair = Readonly<{ albedo: pc.Texture; normal: pc.Texture }>

// Cracked, silt-streaked grey-blue breakup ice with painterly brush breakup.
const buildIceTextures = (device: pc.GraphicsDevice): TexturePair => {
  const n = 128
  const albedo = new pc.Texture(device, {
    name: 'iceJam-ice-albedo',
    width: n,
    height: n,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
  })
  const px = albedo.lock() as Uint8Array
  const heights = new Float32Array(n * n)
  const cells = 7
  const size = n / cells
  const cellCenter = (ci: number, cj: number): readonly [number, number] => {
    const wi = ((ci % cells) + cells) % cells
    const wj = ((cj % cells) + cells) % cells
    return [(ci + 0.18 + 0.64 * hash(wi, wj)) * size, (cj + 0.18 + 0.64 * hash(wj + 19, wi + 7)) * size]
  }
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const ci = Math.floor(i / size)
      const cj = Math.floor(j / size)
      let d1 = 1e9
      let d2 = 1e9
      let cellTone = 0.5
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const [cx, cy] = cellCenter(ci + a, cj + b)
          const d = Math.hypot(i - cx, j - cy)
          if (d < d1) {
            d2 = d1
            d1 = d
            cellTone = hash(((ci + a + cells) % cells), ((cj + b + cells) % cells))
          } else if (d < d2) {
            d2 = d
          }
        }
      }
      const edge = d2 - d1
      const crack = edge < 1.35 ? 0.68 + 0.24 * (edge / 1.35) : 1
      const stroke = valueNoise(i * 0.16, j * 0.06, n) * 0.6 + valueNoise(i * 0.32, j * 0.22, n) * 0.4
      const siltMask = clamp01((valueNoise(i * 0.08 + 5, j * 0.14 + 2, n) - 0.56) * 2.6)
      const base = (0.84 + 0.12 * cellTone + 0.08 * (stroke - 0.5)) * crack
      // Cool pale grey-blue ice blended with warm earthy river-silt streaks along cracks and low spots.
      const r = clamp01(base * (0.94 - 0.06 * siltMask) + 0.04 * siltMask)
      const g = clamp01(base * (0.98 - 0.08 * siltMask))
      const b = clamp01(base * (1.02 - 0.18 * siltMask))
      const o = (j * n + i) * 4
      px[o] = Math.round(r * 255)
      px[o + 1] = Math.round(g * 255)
      px[o + 2] = Math.round(b * 255)
      px[o + 3] = 255
      heights[j * n + i] = clamp01(0.55 + 0.2 * (stroke - 0.5) - (1 - crack) * 0.75)
    }
  }
  albedo.unlock()
  return { albedo, normal: heightToNormal(device, heights, n, 2.4, 'iceJam-ice-normal') }
}

// Fast-flowing silty breakup water: slate-brown current ribbons, dark eddies, pale foam wisps.
const buildWaterTextures = (device: pc.GraphicsDevice): TexturePair => {
  const n = 128
  const albedo = new pc.Texture(device, {
    name: 'iceJam-water-albedo',
    width: n,
    height: n,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
  })
  const px = albedo.lock() as Uint8Array
  const heights = new Float32Array(n * n)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      // Stretched along X (east-west river current) for rushing breakup flow.
      const flow = valueNoise(i * 0.05, j * 0.24, n) * 0.55 + valueNoise(i * 0.12 + 9, j * 0.44 + 3, n) * 0.45
      const eddy = valueNoise(i * 0.18 + 13, j * 0.18 + 7, n)
      const foam = clamp01((flow * 0.7 + eddy * 0.3 - 0.71) * 4.5)
      const baseR = 0.22 + 0.11 * flow + 0.34 * foam
      const baseG = 0.26 + 0.11 * flow + 0.34 * foam
      const baseB = 0.27 + 0.1 * flow + 0.33 * foam
      const o = (j * n + i) * 4
      px[o] = Math.round(clamp01(baseR) * 255)
      px[o + 1] = Math.round(clamp01(baseG) * 255)
      px[o + 2] = Math.round(clamp01(baseB) * 255)
      px[o + 3] = 255
      heights[j * n + i] = clamp01(flow * 0.7 + eddy * 0.3)
    }
  }
  albedo.unlock()
  return { albedo, normal: heightToNormal(device, heights, n, 2.2, 'iceJam-water-normal') }
}

// Weathered waterlogged wood/mud grain for driftwood snags and the frost-heaved cutbank.
const buildGrainTextures = (device: pc.GraphicsDevice, name: string, stretchX: number, stretchY: number): TexturePair => {
  const n = 128
  const albedo = new pc.Texture(device, {
    name: `${name}-albedo`,
    width: n,
    height: n,
    format: pc.PIXELFORMAT_RGBA8,
    mipmaps: true,
    addressU: pc.ADDRESS_REPEAT,
    addressV: pc.ADDRESS_REPEAT,
  })
  const px = albedo.lock() as Uint8Array
  const heights = new Float32Array(n * n)
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const grain = valueNoise(i * stretchX, j * stretchY, n) * 0.65 + valueNoise(i * stretchX * 2.2, j * stretchY * 2.2, n) * 0.35
      const v = clamp01(0.74 + 0.32 * grain)
      const o = (j * n + i) * 4
      px[o] = Math.round(v * 255)
      px[o + 1] = Math.round(v * 0.97 * 255)
      px[o + 2] = Math.round(v * 0.93 * 255)
      px[o + 3] = 255
      heights[j * n + i] = grain
    }
  }
  albedo.unlock()
  return { albedo, normal: heightToNormal(device, heights, n, 2.0, `${name}-normal`) }
}

const makeMaterial = (
  spec: SurfaceSpec,
  textures?: TexturePair,
  opts: Readonly<{ vertexColor?: boolean; tiling?: readonly [number, number]; opacity?: number; bumpiness?: number }> = {},
): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  const [r, g, b] = rgb(spec.color)
  m.diffuse = opts.vertexColor ? new pc.Color(1, 1, 1) : new pc.Color(r, g, b)
  m.diffuseVertexColor = opts.vertexColor ?? false
  m.useMetalness = true
  m.metalness = spec.metalness
  m.gloss = clamp01(1 - spec.roughness)
  if (textures) {
    m.diffuseMap = textures.albedo
    m.normalMap = textures.normal
    m.bumpiness = opts.bumpiness ?? 0.65
    const [tu, tv] = opts.tiling ?? [1, 1]
    m.diffuseMapTiling = new pc.Vec2(tu, tv)
    m.normalMapTiling = new pc.Vec2(tu, tv)
  }
  if (spec.emissive) {
    const [er, eg, eb] = rgb(spec.emissive)
    m.emissive = new pc.Color(er, eg, eb)
    m.emissiveIntensity = 1.6
  }
  if (opts.opacity !== undefined) {
    m.opacity = opts.opacity
    m.blendType = pc.BLEND_NORMAL
    m.depthWrite = false
  }
  m.update()
  return m
}

const meshEntity = (name: string, mesh: pc.Mesh, material: pc.Material, castShadows: boolean, receiveShadows = true): pc.Entity => {
  const e = new pc.Entity(name)
  e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, material)], castShadows, receiveShadows })
  return e
}

// --- Geometry builders for each merged visual layer. ---

const buildPansMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  const pans = [...pieces.southPans, ...pieces.northPans]
  pans.forEach((p, idx) => {
    const topColor = rgb(p.color)
    // Cooler blue-grey fractured thickness along pan edges, matching breakup-ice-jam.webp.
    const edgeColor = mix(topColor, rgb('#7f9aa6'), 0.42)
    frustum(b, at(p.box.x, p.y ?? 0, p.box.z), p.box.w, p.h, p.box.d, topColor, 0.992, edgeColor, 0.82, 0.22)
    // Subtle broken ice shelf lip along the pan rim for layered breakup thickness.
    const lipShift = idx % 2 === 0 ? 0.14 : -0.14
    frustum(b, at(p.box.x + lipShift, (p.y ?? 0) + 0.01, p.box.z), p.box.w * 0.94, p.h * 0.55, p.box.d * 0.94, mix(topColor, rgb('#b6c5cc'), 0.3), 1, edgeColor, 0.85, 0.25)
  })
  return toMesh(device, b)
}

const buildPuddlesMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  MELTWATER_PUDDLES.forEach((p, idx) => {
    const c = rgb(p.color)
    const rim = mix(c, rgb('#4d5e62'), 0.35)
    // Irregular overlapping pair of flat quads to soften puddle silhouettes.
    const m1 = at(p.x, p.y, p.z, p.yaw)
    const m2 = at(p.x + (idx % 2 ? 0.22 : -0.18), p.y + 0.002, p.z + 0.14, p.yaw + 0.55)
    const hw = p.w / 2
    const hd = p.d / 2
    quad(b, m1, [[-hw, 0, -hd * 0.8], [-hw * 0.85, 0, hd], [hw, 0, hd * 0.85], [hw * 0.9, 0, -hd]], c, 0.4)
    quad(b, m2, [[-hw * 0.72, 0, -hd * 0.7], [-hw * 0.65, 0, hd * 0.75], [hw * 0.75, 0, hd * 0.62], [hw * 0.68, 0, -hd * 0.72]], rim, 0.4)
  })
  return toMesh(device, b)
}

const buildSlabsMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  // Base solid heaved slabs given faceted/tapered breakup profiles.
  pieces.heavedSlabs.forEach((p, i) => {
    const c = rgb(p.color)
    const side = mix(c, rgb('#7894a2'), 0.46)
    const tilt = i % 2 === 0 ? 0.1 : -0.09
    frustum(b, at(p.box.x, (p.y ?? 0) - 0.05, p.box.z, tilt * 1.6, tilt, -tilt * 0.7), p.box.w, p.h, p.box.d, c, 0.72, side, 0.8, 0.28)
  })
  // Jagged tilted pressure slabs piled around the dynamite crate, cutbank toe, and channel margins.
  TILTED_SLABS.forEach((s) => {
    const c = rgb(s.color)
    const side = mix(c, rgb('#728f9e'), 0.48)
    frustum(b, at(s.x, s.y, s.z, s.yaw, s.pitch, s.roll), s.w, s.h, s.d, c, 0.84, side, 0.8, 0.3)
  })
  return toMesh(device, b)
}

const buildDriftwoodMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  // Anchored drift logs bridging the open lead.
  pieces.driftLogs.forEach((p, i) => {
    const c = rgb(p.color)
    const side = shade(c, 0.86)
    frustum(b, at(p.box.x, p.y ?? 0, p.box.z, (i - 1.5) * 0.03), p.box.w, p.h, p.box.d, c, 0.82, side, 0.78, 0.5)
  })
  // Weathered driftwood trunks and upturned root snags along the cutbank and lead.
  CUTBANK_SNAGS.forEach((s, idx) => {
    const c = rgb(s.color)
    const pale = mix(c, rgb('#84725c'), 0.32)
    frustum(b, at(s.x, s.y, s.z, s.yaw, s.pitch, s.roll), s.radius * 2, s.radius * 1.8, s.len, c, 0.65, shade(c, 0.85), 0.8, 0.6)
    // Root claws / broken limbs branching off one end of the snag.
    for (let k = 0; k < s.branches; k++) {
      const a = s.yaw + (k - (s.branches - 1) / 2) * 0.62
      const bx = s.x + Math.sin(s.yaw) * (s.len * 0.42)
      const bz = s.z + Math.cos(s.yaw) * (s.len * 0.42)
      const bLen = 0.65 + 0.35 * hash(idx, k)
      frustum(b, at(bx, s.y + 0.08, bz, a, 0.35 + 0.15 * k, (k % 2 ? 1 : -1) * 0.25), s.radius * 0.85, s.radius * 0.85, bLen, pale, 0.4, shade(pale, 0.86), 0.85, 0.8)
    }
  })
  return toMesh(device, b)
}

const buildCutbankMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  const mud = rgb(ICE_JAM_MATERIALS.cutbank.color)
  const mudLight = rgb('#5f4d3c')
  const silt = rgb('#6c5945')
  const snow = rgb('#cdd4d7')
  const grass = rgb('#7b6c4a')
  // Main eroded bluff face with tapered top so it reads as a steep cutbank rather than a sheer wall.
  frustum(b, at(0, 0, -14.2), W, 4.8, 3.6, mudLight, 0.9, mud, 0.82, 0.2)
  // Frost-heaved mud slump shelves along the lower face.
  const slumps = [
    [-15, -12.6, 8.5, 2.0, 1.3],
    [-4.5, -12.5, 13.0, 2.4, 1.2],
    [9.5, -12.6, 13.5, 2.6, 1.3],
    [18.5, -12.7, 7.0, 1.9, 1.2],
  ] as const
  slumps.forEach(([x, z, w, h, d], i) => {
    frustum(b, at(x, 0, z, (i % 2 ? 1 : -1) * 0.03), w, h, d, i % 2 ? silt : mudLight, 0.72, mud, 0.84, 0.24)
  })
  // Spring snow crust and dry sedge/grass patches along the upper rim.
  frustum(b, at(0, 4.78, -14.9), W, 0.28, 2.2, snow, 0.96, mix(snow, silt, 0.35), 0.88, 0.22)
  for (let x = -18; x <= 18; x += 4.5) {
    const gx = x + (hash(x, 3) - 0.5) * 1.4
    frustum(b, at(gx, 4.76, -13.3, hash(x, 7) * 0.4), 2.4, 0.22, 1.1, grass, 0.75, silt, 0.85, 0.4)
  }
  return toMesh(device, b)
}

const buildFloraMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  const bark = rgb('#4a3d31')
  const willowBark = rgb('#655442')
  const willowTip = rgb('#7b694f')
  const spruceDark = rgb('#2f3d2b')
  const spruceMid = rgb('#3b4c34')
  BANK_FLORA.forEach((f, idx) => {
    if (f.kind === 'spruce') {
      // Frost-heaved leaning spruce trunk + 6 irregular drooping bough tiers.
      frustum(b, at(f.x, f.y - 0.1, f.z, f.yaw, 0, f.lean), 0.2, f.h * 0.92, 0.2, bark, 0.35, shade(bark, 0.88), 0.9, 0.5)
      for (let tier = 0; tier < 6; tier++) {
        const k = tier / 5
        const ty = f.y + f.h * (0.18 + k * 0.72)
        const tx = f.x - Math.sin(f.lean) * (ty - f.y)
        const r = f.r * (1.05 - k * 0.78)
        const th = f.h * (0.24 - k * 0.02)
        const col = mix(spruceDark, spruceMid, (tier + idx) % 2 === 0 ? 0.25 : 0.75)
        frustum(b, at(tx, ty, f.z, f.yaw + tier * 0.85, 0, f.lean * 0.8), r * 2, th, r * 2, col, 0.18, shade(col, 0.92), 1.15, 0.4)
      }
    } else {
      // Multi-stemmed bare/budding spring willow & alder silhouette along the bluff rim.
      const stems = 4
      for (let s = 0; s < stems; s++) {
        const sa = f.yaw + (s / stems) * Math.PI * 2
        const pitch = 0.22 + 0.16 * hash(idx, s)
        const roll = f.lean + (s % 2 ? 0.16 : -0.14)
        const sh = f.h * (0.72 + 0.28 * hash(s, idx))
        frustum(b, at(f.x, f.y - 0.05, f.z, sa, pitch, roll), 0.11, sh, 0.11, willowBark, 0.32, shade(willowBark, 0.88), 0.9, 0.6)
        // Upper twig cluster silhouette.
        const tx = f.x + Math.sin(sa) * sh * 0.24
        const tz = f.z + Math.cos(sa) * sh * 0.24
        frustum(b, at(tx, f.y + sh * 0.76, tz, sa + 0.5, pitch * 0.6, roll * 0.6), f.r * 0.85, sh * 0.34, f.r * 0.85, willowTip, 0.55, willowBark, 1.05, 0.6)
      }
    }
  })
  return toMesh(device, b, true)
}

const buildWaterPlane = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  const hw = (W + 40) / 2
  const hd = (D + 40) / 2
  const c = rgb(ICE_JAM_MATERIALS.leadWater.color)
  quad(b, at(0, 0.02, 0), [[-hw, 0, -hd], [-hw, 0, hd], [hw, 0, hd], [hw, 0, -hd]], c, 0.12)
  return toMesh(device, b)
}

const buildFoamMesh = (device: pc.GraphicsDevice): pc.Mesh => {
  const b = builder()
  const foam = rgb('#9ea9ab')
  // Subtle foam ribbons trailing downstream from the drift logs and along the open lead edges.
  const ribbons = [
    [-12, 0.032, 2.95, 7.5, 0.38, 0.02],
    [-3.5, 0.032, 1.12, 8.2, 0.35, -0.02],
    [4.2, 0.032, 2.85, 6.8, 0.36, 0.03],
    [7.2, 0.032, 1.65, 3.6, 0.44, -0.06],
    [7.4, 0.032, 2.45, 3.2, 0.42, 0.05],
    [11.8, 0.032, 1.85, 5.4, 0.38, -0.03],
  ] as const
  ribbons.forEach(([x, y, z, w, d, yaw]) => {
    quad(b, at(x, y, z, yaw), [[-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, 0, -d / 2]], foam, 0.4)
  })
  return toMesh(device, b)
}

export const buildIceJam = (app: pc.Application, root: pc.Entity): IceJamView => {
  const device = app.graphicsDevice
  const iceTex = buildIceTextures(device)
  const waterTex = buildWaterTextures(device)
  const woodTex = buildGrainTextures(device, 'iceJam-wood', 0.08, 0.35)
  const mudTex = buildGrainTextures(device, 'iceJam-mud', 0.22, 0.14)

  const waterMat = makeMaterial(ICE_JAM_MATERIALS.leadWater, waterTex, { vertexColor: false, tiling: [1, 1], bumpiness: 0.75 })
  const foamMat = makeMaterial({ color: '#a8b3b5', roughness: 0.62, metalness: 0 }, waterTex, { vertexColor: true, tiling: [1.4, 1.4], opacity: 0.38, bumpiness: 0.2 })
  const panMat = makeMaterial(ICE_JAM_MATERIALS.icePan, iceTex, { vertexColor: true, tiling: [1, 1], bumpiness: 0.7 })
  const slabMat = makeMaterial(ICE_JAM_MATERIALS.pressureSlab, iceTex, { vertexColor: true, tiling: [1, 1], bumpiness: 0.8 })
  const puddleMat = makeMaterial(ICE_JAM_MATERIALS.meltwaterPuddle, waterTex, { vertexColor: true, tiling: [1.2, 1.2], bumpiness: 0.35 })
  const woodMat = makeMaterial(ICE_JAM_MATERIALS.driftwood, woodTex, { vertexColor: true, tiling: [1, 1], bumpiness: 0.8 })
  const mudMat = makeMaterial(ICE_JAM_MATERIALS.cutbank, mudTex, { vertexColor: true, tiling: [1, 1], bumpiness: 0.85 })
  const floraMat = makeMaterial(ICE_JAM_MATERIALS.foliage, woodTex, { vertexColor: true, tiling: [1, 1], bumpiness: 0.45 })

  const meshes = [
    buildWaterPlane(device),
    buildFoamMesh(device),
    buildPansMesh(device),
    buildPuddlesMesh(device),
    buildSlabsMesh(device),
    buildDriftwoodMesh(device),
    buildCutbankMesh(device),
    buildFloraMesh(device),
  ]

  const group = new pc.Entity('iceJam-visuals')
  const waterEntity = meshEntity('iceJam-water', meshes[0], waterMat, false, true)
  const foamEntity = meshEntity('iceJam-foam', meshes[1], foamMat, false, false)
  group.addChild(waterEntity)
  group.addChild(foamEntity)
  group.addChild(meshEntity('iceJam-pans', meshes[2], panMat, false, true))
  group.addChild(meshEntity('iceJam-puddles', meshes[3], puddleMat, false, true))
  group.addChild(meshEntity('iceJam-slabs', meshes[4], slabMat, true, true))
  group.addChild(meshEntity('iceJam-driftwood', meshes[5], woodMat, true, true))
  group.addChild(meshEntity('iceJam-cutbank', meshes[6], mudMat, true, true))
  group.addChild(meshEntity('iceJam-flora', meshes[7], floraMat, true, true))

  // Animated warm fuse ember core, soft halo, rising smoke wisp, and warm local omni light (active only while `fuseLit`).
  const emberMat = makeMaterial(ICE_JAM_MATERIALS.ember)
  const haloMat = makeMaterial(ICE_JAM_MATERIALS.ember, undefined, { opacity: 0.34 })
  const smokeMat = makeMaterial({ color: '#a5adb0', roughness: 0.9, metalness: 0 }, undefined, { opacity: 0.42 })

  const emberCore = new pc.Entity('fuse-ember-core')
  emberCore.addComponent('render', { type: 'sphere', castShadows: false, receiveShadows: false })
  if (emberCore.render) emberCore.render.material = emberMat
  emberCore.setLocalPosition(FUSE_TIP[0], FUSE_TIP[1], FUSE_TIP[2])
  emberCore.setLocalScale(0.11, 0.11, 0.11)
  emberCore.enabled = false
  group.addChild(emberCore)

  const emberHalo = new pc.Entity('fuse-ember-halo')
  emberHalo.addComponent('render', { type: 'sphere', castShadows: false, receiveShadows: false })
  if (emberHalo.render) emberHalo.render.material = haloMat
  emberHalo.setLocalPosition(FUSE_TIP[0], FUSE_TIP[1], FUSE_TIP[2])
  emberHalo.setLocalScale(0.26, 0.26, 0.26)
  emberHalo.enabled = false
  group.addChild(emberHalo)

  const smokeWisp = new pc.Entity('fuse-smoke-wisp')
  smokeWisp.addComponent('render', { type: 'cylinder', castShadows: false, receiveShadows: false })
  if (smokeWisp.render) smokeWisp.render.material = smokeMat
  smokeWisp.setLocalPosition(FUSE_TIP[0], FUSE_TIP[1] + 0.48, FUSE_TIP[2])
  smokeWisp.setLocalScale(0.16, 0.85, 0.16)
  smokeWisp.enabled = false
  group.addChild(smokeWisp)

  const emberLight = new pc.Entity('fuse-ember-light')
  const [er, eg, eb] = rgb(EMBER_LIGHT.color)
  emberLight.addComponent('light', {
    type: 'omni',
    color: new pc.Color(er, eg, eb),
    intensity: EMBER_LIGHT.intensity,
    range: EMBER_LIGHT.range,
    castShadows: false,
  })
  emberLight.setLocalPosition(FUSE_TIP[0], FUSE_TIP[1] + (EMBER_LIGHT.offsetY ?? 0.18), FUSE_TIP[2])
  emberLight.enabled = false
  group.addChild(emberLight)

  root.addChild(group)

  const materials = [waterMat, foamMat, panMat, slabMat, puddleMat, woodMat, mudMat, floraMat, emberMat, haloMat, smokeMat]
  const textures = [iceTex.albedo, iceTex.normal, waterTex.albedo, waterTex.normal, woodTex.albedo, woodTex.normal, mudTex.albedo, mudTex.normal]

  const sync = (g: Game, _dt: number, reducedMotion: boolean): void => {
    const drift = riverDrift(g.t, reducedMotion)
    waterMat.diffuseMapOffset.set(-drift.u, drift.v)
    waterMat.normalMapOffset.set(-drift.u * 1.15, -drift.v)
    waterMat.update()
    foamMat.diffuseMapOffset.set(-drift.u * 1.35, drift.v * 0.5)
    foamMat.opacity = 0.32 + drift.ripple * 0.08
    foamMat.update()

    const ember = fuseEmber(g.t, shows(g, 'fuseLit'), reducedMotion)
    emberCore.enabled = ember.active
    emberHalo.enabled = ember.active
    smokeWisp.enabled = ember.active
    emberLight.enabled = ember.active
    if (ember.active) {
      const s = 0.11 * ember.scale
      const hs = 0.26 * ember.scale
      emberCore.setLocalScale(s, s, s)
      emberHalo.setLocalScale(hs, hs, hs)
      emberMat.emissiveIntensity = ember.intensity
      emberMat.update()
      if (emberLight.light) emberLight.light.intensity = ember.intensity * 1.15
      smokeWisp.setLocalPosition(FUSE_TIP[0] + ember.smokeOffset * 0.18, FUSE_TIP[1] + 0.48 + ember.smokeOffset * 0.22, FUSE_TIP[2])
    }
  }

  const dispose = (): void => {
    group.destroy()
    meshes.forEach((m) => m.destroy())
    materials.forEach((m) => m.destroy())
    textures.forEach((t) => t.destroy())
  }

  return { sync, dispose }
}
