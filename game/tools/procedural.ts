// Procedural building kit: pure functions from parameters to a glTF document. No randomness, so the same
// parameters always give the same bytes. Units are meters, +y up, the street front faces -z.
import { Document } from '@gltf-transform/core'
import type { Material, Texture } from '@gltf-transform/core'

type V3 = readonly [number, number, number]

export type MaterialId = 'siding' | 'trim' | 'roof' | 'glass' | 'awning' | 'metal' | 'concrete' | 'body' | 'rubber'

// One piece is a hexahedron: four bottom corners then the four top corners above them, counterclockwise from below
// starting at the front-left. Boxes and roof slabs are both pieces.
export type Piece = Readonly<{ material: MaterialId; corners: readonly [V3, V3, V3, V3, V3, V3, V3, V3] }>

export type Opening = Readonly<{ kind: 'door' | 'window'; x: number; width: number; sill: number; height: number }>

export type FalseFront = Readonly<{
  width: number
  depth: number
  wallHeight: number
  roofPitchDegrees: number
  frontHeight: number
  wall: number
  openings: readonly Opening[]
}>

export type BrickBlock = Readonly<{
  width: number
  depth: number
  groundHeight: number
  upperHeight: number
  parapetHeight: number
  wall: number
  openings: readonly Opening[]
  upperOpenings: readonly Opening[]
  awning?: Readonly<{ x: number; width: number; height: number; projection: number; drop: number }>
}>

export type PowerPole = Readonly<{
  height: number
  radius: number
  crossarmWidth: number
  lampArm?: Readonly<{ height: number; reach: number }>
}>

export type CurbBay = Readonly<{
  width: number
  depth: number
  curbHeight: number
  meterX?: number
  pluginX?: number
}>

export type VehicleStyle = 'sedan' | 'pickup' | 'wagon'

export type Vehicle = Readonly<{
  style: VehicleStyle
  length: number
  width: number
  bodyHeight: number
  cabinHeight: number
  wheelRadius: number
}>

export type Surface = Readonly<{ baseColor: readonly [number, number, number]; roughness: number; metallic: number }>

export type Textures = Readonly<{ baseColor: Uint8Array; normal: Uint8Array; orm: Uint8Array; mimeType: string; tileMeters: number }>

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2])
  return [a[0] / l, a[1] / l, a[2] / l]
}

export const box = (material: MaterialId, min: V3, max: V3): Piece => {
  const [x0, y0, z0] = min
  const [x1, y1, z1] = max
  return {
    material,
    corners: [
      [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
      [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1],
    ],
  }
}

// Axis-aligned bottom rectangle at y0 tapering linearly to an axis-aligned top rectangle at y1; every side face is a
// planar trapezoid with outward normals.
const taperBox = (
  material: MaterialId,
  y0: number,
  y1: number,
  bottom: readonly [number, number, number, number],
  top: readonly [number, number, number, number],
): Piece => {
  const [bx0, bx1, bz0, bz1] = bottom
  const [tx0, tx1, tz0, tz1] = top
  return {
    material,
    corners: [
      [bx0, y0, bz0], [bx1, y0, bz0], [bx1, y0, bz1], [bx0, y0, bz1],
      [tx0, y1, tz0], [tx1, y1, tz0], [tx1, y1, tz1], [tx0, y1, tz1],
    ],
  }
}

// Face corner indices, each counterclockwise seen from outside.
const FACES = [
  [0, 1, 2, 3], // bottom
  [4, 7, 6, 5], // top
  [0, 4, 5, 1], // front
  [3, 2, 6, 7], // back
  [0, 3, 7, 4], // left
  [1, 5, 6, 2], // right
] as const

// Tangent frame for world-space UVs: on walls u runs along the wall and v up it, so planks stay level and line up
// across pieces; on near-flat faces u runs along x.
const frame = (n: V3): readonly [V3, V3] => {
  const up: V3 = [0, 1, 0]
  const t = Math.abs(dot(n, up)) < 0.9 ? norm(cross(up, n)) : norm(cross(n, [0, 0, 1]))
  return [t, cross(n, t)]
}

export type Geometry = Readonly<{
  positions: Float32Array
  normals: Float32Array
  tangents: Float32Array
  uvs: Float32Array
  indices: Uint16Array
}>

export const geometry = (pieces: readonly Piece[], tileMeters: number): Geometry => {
  const quads = pieces.flatMap((p) =>
    FACES.map((f) => {
      const q = f.map((i) => p.corners[i])
      const n = norm(cross(sub(q[1], q[0]), sub(q[2], q[0])))
      const [t, b] = frame(n)
      return { q, n, t, uv: q.map((c) => [dot(c, t) / tileMeters, -dot(c, b) / tileMeters] as const) }
    }),
  )
  return {
    positions: new Float32Array(quads.flatMap((x) => x.q.flat())),
    normals: new Float32Array(quads.flatMap((x) => [x.n, x.n, x.n, x.n].flat())),
    tangents: new Float32Array(quads.flatMap((x) => Array.from({ length: 4 }, () => [...x.t, 1]).flat())),
    uvs: new Float32Array(quads.flatMap((x) => x.uv.flat())),
    indices: new Uint16Array(quads.flatMap((_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k))),
  }
}

export const ridgeHeight = (b: FalseFront): number => b.wallHeight + (b.width / 2) * Math.tan((b.roofPitchDegrees * Math.PI) / 180)

// Splits the front wall around its openings: a full-height column between openings, and a piece below and above
// each one. Glass and doors sit 5 cm behind the wall face.
const frontWall = (b: FalseFront): Piece[] => {
  const sorted = [...b.openings].sort((p, q) => p.x - q.x)
  const edges = [0, ...sorted.flatMap((o) => [o.x, o.x + o.width]), b.width]
  const columns = Array.from({ length: edges.length / 2 }, (_, i) => [edges[i * 2], edges[i * 2 + 1]] as const)
    .filter(([a, c]) => c > a)
    .map(([a, c]) => box('siding', [a, 0, 0], [c, b.frontHeight, b.wall]))
  const around = sorted.flatMap((o) => [
    ...(o.sill > 0 ? [box('siding', [o.x, 0, 0], [o.x + o.width, o.sill, b.wall])] : []),
    box('siding', [o.x, o.sill + o.height, 0], [o.x + o.width, b.frontHeight, b.wall]),
    box(o.kind === 'window' ? 'glass' : 'trim', [o.x, o.sill, b.wall - 0.07], [o.x + o.width, o.sill + o.height, b.wall - 0.05]),
    box('trim', [o.x - 0.08, o.sill + o.height, -0.04], [o.x + o.width + 0.08, o.sill + o.height + 0.12, 0]),
  ])
  return [...columns, ...around]
}

const roof = (b: FalseFront): Piece[] => {
  const ridge = ridgeHeight(b)
  const slab = 0.12
  const eave = 0.3
  const drop = (eave * (ridge - b.wallHeight)) / (b.width / 2)
  const z0 = b.wall
  const z1 = b.depth + eave
  const half = (x0: number, x1: number): Piece => {
    const [ya, yb] = x0 < x1 ? [b.wallHeight - drop, ridge] : [ridge, b.wallHeight - drop]
    return {
      material: 'roof',
      corners: [
        [x0, ya, z0], [x1, yb, z0], [x1, yb, z1], [x0, ya, z1],
        [x0, ya + slab, z0], [x1, yb + slab, z0], [x1, yb + slab, z1], [x0, ya + slab, z1],
      ],
    }
  }
  return [half(-eave, b.width / 2), half(b.width / 2, b.width + eave)]
}

export const falseFrontPieces = (b: FalseFront): Piece[] => {
  if (ridgeHeight(b) + 0.12 >= b.frontHeight) throw new Error(`false front ${b.frontHeight} m must hide the ridge at ${ridgeHeight(b).toFixed(2)} m`)
  b.openings.forEach((o) => {
    if (o.x < 0.2 || o.x + o.width > b.width - 0.2) throw new Error(`opening at x ${o.x} does not fit a ${b.width} m front`)
    if (o.sill + o.height > b.wallHeight) throw new Error(`opening at x ${o.x} is taller than the wall`)
  })
  const w = b.wall
  return [
    ...frontWall(b),
    box('siding', [0, 0, b.depth - w], [b.width, b.wallHeight, b.depth]),
    box('siding', [0, 0, w], [w, b.wallHeight, b.depth - w]),
    box('siding', [b.width - w, 0, w], [b.width, b.wallHeight, b.depth - w]),
    box('trim', [-0.1, b.frontHeight, -0.15], [b.width + 0.1, b.frontHeight + 0.18, w]),
    box('trim', [-0.05, 0, -0.05], [b.width + 0.05, 0.25, 0]),
    ...roof(b),
  ]
}

// Splits a horizontal band [y0, y1] of the front wall around openings whose sill/height are local to that band.
const wallBand = (width: number, wall: number, y0: number, y1: number, openings: readonly Opening[]): Piece[] => {
  const sorted = [...openings].sort((p, q) => p.x - q.x)
  const edges = [0, ...sorted.flatMap((o) => [o.x, o.x + o.width]), width]
  const columns = Array.from({ length: edges.length / 2 }, (_, i) => [edges[i * 2], edges[i * 2 + 1]] as const)
    .filter(([a, c]) => c > a)
    .map(([a, c]) => box('siding', [a, y0, 0], [c, y1, wall]))
  const around = sorted.flatMap((o) => [
    ...(o.sill > 0 ? [box('siding', [o.x, y0, 0], [o.x + o.width, y0 + o.sill, wall])] : []),
    ...(y0 + o.sill + o.height < y1 ? [box('siding', [o.x, y0 + o.sill + o.height, 0], [o.x + o.width, y1, wall])] : []),
    box(o.kind === 'window' ? 'glass' : 'trim', [o.x, y0 + o.sill, wall - 0.07], [o.x + o.width, y0 + o.sill + o.height, wall - 0.05]),
    box('trim', [o.x - 0.08, y0 + o.sill + o.height, -0.05], [o.x + o.width + 0.08, y0 + o.sill + o.height + 0.14, 0]),
    ...(o.kind === 'window' ? [box('trim', [o.x - 0.06, y0 + o.sill - 0.08, -0.05], [o.x + o.width + 0.06, y0 + o.sill, 0])] : []),
  ])
  return [...columns, ...around]
}

// Two-story 1967 Fairbanks downtown brick block: ground storefront, upper punched windows, parapet cornice, optional awning.
export const brickBlockPieces = (b: BrickBlock): Piece[] => {
  const storyTop = b.groundHeight + b.upperHeight
  const totalHeight = storyTop + b.parapetHeight
  if (b.parapetHeight < 0.3) throw new Error(`parapet ${b.parapetHeight} m must be at least 0.3 m`)
  const checkBand = (list: readonly Opening[], bandHeight: number, label: string) => {
    list.forEach((o) => {
      if (o.x < 0.25 || o.x + o.width > b.width - 0.25) throw new Error(`${label} opening at x ${o.x} does not fit a ${b.width} m front`)
      if (o.sill + o.height > bandHeight - 0.15) throw new Error(`${label} opening at x ${o.x} exceeds ${bandHeight} m story height`)
    })
  }
  checkBand(b.openings, b.groundHeight, 'ground')
  checkBand(b.upperOpenings, b.upperHeight, 'upper')
  const w = b.wall
  const awningPieces: Piece[] = b.awning
    ? [
        {
          material: 'awning',
          corners: [
            [b.awning.x, b.awning.height - b.awning.drop, -b.awning.projection],
            [b.awning.x + b.awning.width, b.awning.height - b.awning.drop, -b.awning.projection],
            [b.awning.x + b.awning.width, b.awning.height, 0],
            [b.awning.x, b.awning.height, 0],
            [b.awning.x, b.awning.height - b.awning.drop + 0.08, -b.awning.projection],
            [b.awning.x + b.awning.width, b.awning.height - b.awning.drop + 0.08, -b.awning.projection],
            [b.awning.x + b.awning.width, b.awning.height + 0.08, 0],
            [b.awning.x, b.awning.height + 0.08, 0],
          ],
        },
        box('awning', [b.awning.x, b.awning.height - b.awning.drop - 0.22, -b.awning.projection], [b.awning.x + b.awning.width, b.awning.height - b.awning.drop, -b.awning.projection + 0.04]),
      ]
    : []
  return [
    ...wallBand(b.width, w, 0, b.groundHeight, b.openings),
    ...wallBand(b.width, w, b.groundHeight, storyTop, b.upperOpenings),
    box('siding', [0, storyTop, 0], [b.width, totalHeight, w]),
    box('siding', [0, 0, b.depth - w], [b.width, storyTop, b.depth]),
    box('siding', [0, 0, w], [w, storyTop, b.depth - w]),
    box('siding', [b.width - w, 0, w], [b.width, storyTop, b.depth - w]),
    box('roof', [w, storyTop - 0.16, w], [b.width - w, storyTop, b.depth - w]),
    box('trim', [-0.14, totalHeight, -0.18], [b.width + 0.14, totalHeight + 0.22, w + 0.04]),
    box('trim', [-0.06, b.groundHeight - 0.1, -0.08], [b.width + 0.06, b.groundHeight + 0.08, 0]),
    box('trim', [-0.04, 0, -0.04], [b.width + 0.04, 0.28, 0]),
    ...awningPieces,
  ]
}

// 1967 street utility pole: square-milled timber pole, double crossarms with insulators, optional streetlight arm.
export const powerPolePieces = (p: PowerPole): Piece[] => {
  if (p.height < 5) throw new Error(`power pole height ${p.height} m must be at least 5 m`)
  const r = p.radius
  const armW = p.crossarmWidth / 2
  const armY1 = p.height - 0.45
  const armY2 = p.height - 1.1
  const insulators = (y: number): Piece[] =>
    [-armW + 0.18, -armW / 2, armW / 2, armW - 0.18].map((x) =>
      box('metal', [x - 0.04, y + 0.12, -0.04], [x + 0.04, y + 0.22, 0.04]),
    )
  const lamp: Piece[] = p.lampArm
    ? [
        box('metal', [-0.03, p.lampArm.height, -p.lampArm.reach], [0.03, p.lampArm.height + 0.06, -r]),
        box('trim', [-0.14, p.lampArm.height - 0.08, -p.lampArm.reach - 0.12], [0.14, p.lampArm.height + 0.02, -p.lampArm.reach + 0.14]),
        box('glass', [-0.08, p.lampArm.height - 0.18, -p.lampArm.reach - 0.06], [0.08, p.lampArm.height - 0.08, -p.lampArm.reach + 0.08]),
      ]
    : []
  return [
    box('siding', [-r, 0, -r], [r, p.height, r]),
    box('trim', [-armW, armY1, -r - 0.1], [armW, armY1 + 0.12, -r]),
    box('trim', [-armW, armY2, -r - 0.1], [armW, armY2 + 0.12, -r]),
    ...insulators(armY1),
    ...insulators(armY2),
    ...lamp,
  ]
}

// Concrete sidewalk bay with curb lip, optional parking meter, and optional winter block-heater plug-in post.
export const curbBayPieces = (c: CurbBay): Piece[] => {
  if (c.width <= 0 || c.depth <= 0) throw new Error('curb bay width and depth must be positive')
  const pieces: Piece[] = [
    box('concrete', [0, 0, 0], [c.width, c.curbHeight, c.depth]),
    box('trim', [0, 0, -0.14], [c.width, c.curbHeight + 0.02, 0]),
  ]
  if (c.meterX !== undefined) {
    const x = c.meterX
    pieces.push(
      box('metal', [x - 0.03, c.curbHeight, 0.28], [x + 0.03, c.curbHeight + 1.15, 0.34]),
      box('metal', [x - 0.07, c.curbHeight + 1.15, 0.25], [x + 0.07, c.curbHeight + 1.42, 0.37]),
    )
  }
  if (c.pluginX !== undefined) {
    const x = c.pluginX
    pieces.push(
      box('trim', [x - 0.06, c.curbHeight, 0.22], [x + 0.06, c.curbHeight + 1.05, 0.34]),
      box('metal', [x - 0.07, c.curbHeight + 0.72, 0.16], [x + 0.07, c.curbHeight + 0.94, 0.22]),
    )
  }
  return pieces
}

// 1950s-60s Fairbanks parked vehicle centered at (0, 0), resting on y = 0, facing +x (east at yawDeg 0, west at 180).
// Pure geometric silhouette with zero brand badges or text.
export const vehiclePieces = (v: Vehicle): Piece[] => {
  if (v.length < 3.5 || v.length > 6.0) throw new Error(`vehicle length ${v.length} m must be between 3.5 and 6.0 m`)
  if (v.width < 1.4 || v.width > 2.3) throw new Error(`vehicle width ${v.width} m must be between 1.4 and 2.3 m`)
  if (v.bodyHeight <= 0.4 || v.cabinHeight <= 0.35) throw new Error('vehicle bodyHeight and cabinHeight must be positive')
  if (v.wheelRadius < 0.25 || v.wheelRadius > 0.5) throw new Error(`vehicle wheelRadius ${v.wheelRadius} m out of range`)

  const hl = v.length / 2
  const hw = v.width / 2
  const r = v.wheelRadius
  const clearance = Math.max(0.22, r * 0.72)
  const beltY = clearance + v.bodyHeight
  const roofY = beltY + v.cabinHeight
  const axleX = hl - 0.85
  const tireW = 0.22

  // Four wheels touching y = 0, each with an outer steel hubcap.
  const wheels: Piece[] = [-axleX, axleX].flatMap((wx) =>
    [-1, 1].flatMap((side) => {
      const zOut = side * (hw - 0.02)
      const zIn = side * (hw - 0.02 - tireW)
      const z0 = Math.min(zIn, zOut)
      const z1 = Math.max(zIn, zOut)
      const capZ0 = side < 0 ? zOut - 0.02 : zOut
      const capZ1 = side < 0 ? zOut : zOut + 0.02
      return [
        box('rubber', [wx - r, 0, z0], [wx + r, r * 2, z1]),
        box('metal', [wx - r * 0.48, r * 0.52, capZ0], [wx + r * 0.48, r * 1.48, capZ1]),
      ]
    }),
  )

  // Front and rear steel bumpers, front grille, headlights and taillights.
  const hardware: Piece[] = [
    box('metal', [hl, clearance + 0.02, -hw + 0.04], [hl + 0.1, clearance + 0.2, hw - 0.04]),
    box('metal', [-hl - 0.1, clearance + 0.02, -hw + 0.04], [-hl, clearance + 0.2, hw - 0.04]),
    box('metal', [hl - 0.02, clearance + 0.24, -hw + 0.34], [hl + 0.03, beltY - 0.14, hw - 0.34]),
    box('glass', [hl - 0.02, beltY - 0.32, -hw + 0.14], [hl + 0.03, beltY - 0.12, -hw + 0.3]),
    box('glass', [hl - 0.02, beltY - 0.32, hw - 0.3], [hl + 0.03, beltY - 0.12, hw - 0.14]),
    box('trim', [-hl - 0.02, beltY - 0.3, -hw + 0.12], [-hl + 0.02, beltY - 0.1, -hw + 0.28]),
    box('trim', [-hl - 0.02, beltY - 0.3, hw - 0.28], [-hl + 0.02, beltY - 0.1, hw - 0.12]),
  ]

  if (v.style === 'pickup') {
    const cabBack = -0.25
    const cabFront = 0.72
    const bedWall = 0.12
    const bedFloorY = clearance + 0.24
    return [
      ...wheels,
      ...hardware,
      // Front hood and cab lower body.
      taperBox('body', clearance, beltY, [cabBack, hl, -hw, hw], [cabBack, hl - 0.06, -hw + 0.04, hw - 0.04]),
      // Cargo bed floor, side walls, tailgate, and timber stake rails.
      box('trim', [-hl + bedWall, clearance, -hw + bedWall], [cabBack, bedFloorY, hw - bedWall]),
      box('body', [-hl, clearance, -hw], [cabBack, beltY, -hw + bedWall]),
      box('body', [-hl, clearance, hw - bedWall], [cabBack, beltY, hw]),
      box('body', [-hl, clearance, -hw + bedWall], [-hl + bedWall, beltY, hw - bedWall]),
      box('trim', [-hl + 0.06, beltY, -hw + 0.02], [cabBack - 0.04, beltY + 0.1, -hw + 0.08]),
      box('trim', [-hl + 0.06, beltY, hw - 0.08], [cabBack - 0.04, beltY + 0.1, hw - 0.02]),
      // Two-door cab greenhouse and two-tone cab roof.
      taperBox('glass', beltY, roofY - 0.07, [cabBack + 0.04, cabFront, -hw + 0.08, hw - 0.08], [cabBack + 0.08, cabFront - 0.22, -hw + 0.18, hw - 0.18]),
      taperBox('trim', roofY - 0.07, roofY, [cabBack + 0.04, cabFront - 0.2, -hw + 0.16, hw - 0.16], [cabBack + 0.08, cabFront - 0.24, -hw + 0.2, hw - 0.2]),
    ]
  }

  if (v.style === 'wagon') {
    const cabBack = -hl + 0.22
    const cabFront = 0.72
    return [
      ...wheels,
      ...hardware,
      taperBox('body', clearance, beltY, [-hl, hl, -hw, hw], [-hl + 0.04, hl - 0.06, -hw + 0.04, hw - 0.04]),
      // Side beltline trim.
      box('trim', [-hl + 0.12, beltY - 0.2, -hw - 0.015], [hl - 0.12, beltY - 0.12, -hw + 0.02]),
      box('trim', [-hl + 0.12, beltY - 0.2, hw - 0.02], [hl - 0.12, beltY - 0.12, hw + 0.015]),
      // Long station-wagon greenhouse and two-tone roof.
      taperBox('glass', beltY, roofY - 0.07, [cabBack, cabFront, -hw + 0.07, hw - 0.07], [cabBack + 0.18, cabFront - 0.26, -hw + 0.17, hw - 0.17]),
      taperBox('trim', roofY - 0.07, roofY, [cabBack + 0.16, cabFront - 0.24, -hw + 0.15, hw - 0.15], [cabBack + 0.2, cabFront - 0.28, -hw + 0.19, hw - 0.19]),
      // Roof rack rails.
      box('metal', [cabBack + 0.35, roofY, -hw + 0.26], [cabFront - 0.45, roofY + 0.06, -hw + 0.31]),
      box('metal', [cabBack + 0.35, roofY, hw - 0.31], [cabFront - 0.45, roofY + 0.06, hw - 0.26]),
    ]
  }

  // Classic two-tone 1950s-60s sedan.
  const cabBack = -1.15
  const cabFront = 0.65
  return [
    ...wheels,
    ...hardware,
    taperBox('body', clearance, beltY, [-hl, hl, -hw, hw], [-hl + 0.06, hl - 0.08, -hw + 0.04, hw - 0.04]),
    // Chrome side trim strips.
    box('metal', [-hl + 0.15, beltY - 0.18, -hw - 0.015], [hl - 0.15, beltY - 0.12, -hw + 0.02]),
    box('metal', [-hl + 0.15, beltY - 0.18, hw - 0.02], [hl - 0.15, beltY - 0.12, hw + 0.015]),
    // Raked cabin greenhouse and two-tone roof cap.
    taperBox('glass', beltY, roofY - 0.07, [cabBack, cabFront, -hw + 0.07, hw - 0.07], [cabBack + 0.28, cabFront - 0.28, -hw + 0.18, hw - 0.18]),
    taperBox('trim', roofY - 0.07, roofY, [cabBack + 0.25, cabFront - 0.25, -hw + 0.16, hw - 0.16], [cabBack + 0.3, cabFront - 0.3, -hw + 0.21, hw - 0.21]),
  ]
}

const materialFor = (doc: Document, id: MaterialId, s: Surface, tex: Textures | undefined): Material => {
  const m = doc.createMaterial(id).setBaseColorFactor([...s.baseColor, 1]).setRoughnessFactor(s.roughness).setMetallicFactor(s.metallic)
  if (id !== 'siding' || !tex) return m
  const texture = (name: string, image: Uint8Array): Texture => doc.createTexture(name).setImage(image).setMimeType(tex.mimeType)
  const orm = texture('siding_arm', tex.orm)
  return m
    .setBaseColorTexture(texture('siding_diff', tex.baseColor))
    .setNormalTexture(texture('siding_nor', tex.normal))
    .setOcclusionTexture(orm)
    .setMetallicRoughnessTexture(orm)
}

// One node, one mesh, one primitive per material in use.
export const buildDocument = (
  name: string,
  pieces: readonly Piece[],
  surfaces: Readonly<Partial<Record<MaterialId, Surface>>>,
  tex?: Textures,
): Document => {
  const doc = new Document()
  const buffer = doc.createBuffer()
  const mesh = doc.createMesh(name)
  const ids = [...new Set(pieces.map((p) => p.material))]
  ids.forEach((id) => {
    const surface = surfaces[id]
    if (!surface) throw new Error(`${name}: missing surface definition for material ${id}`)
    const g = geometry(pieces.filter((p) => p.material === id), tex?.tileMeters ?? 1)
    const acc = (type: 'VEC2' | 'VEC3' | 'VEC4' | 'SCALAR', array: Float32Array | Uint16Array) =>
      doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
    mesh.addPrimitive(
      doc.createPrimitive()
        .setAttribute('POSITION', acc('VEC3', g.positions))
        .setAttribute('NORMAL', acc('VEC3', g.normals))
        .setAttribute('TANGENT', acc('VEC4', g.tangents))
        .setAttribute('TEXCOORD_0', acc('VEC2', g.uvs))
        .setIndices(acc('SCALAR', g.indices))
        .setMaterial(materialFor(doc, id, surface, tex)),
    )
  })
  doc.createScene(name).addChild(doc.createNode(name).setMesh(mesh))
  return doc
}
