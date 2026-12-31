import * as pc from 'playcanvas'

// The town's people without a model of their own: low-poly figures of 1967, in work coats, trousers and boots, a hat
// where they would wear one. A figure is a list of parts, each a run of elliptical rings; the parts merge into one mesh
// with its colors on the vertices, so a person costs a draw call or a few, not one per part. The shapes are data and
// pure functions; figureEntity at the end puts them in the scene.

export type Look = Readonly<{ coat: string; skin: string; hair: string; height: number; hood?: boolean }>

// Standing, or sitting `seat` above the floor: on what is there, or on a stool of their own where nothing is.
export type Stance = Readonly<{ sit: false } | { sit: true; seat: number; stool?: boolean }>

export const STANDING: Stance = { sit: false }

// Wool, canvas and skin: no plastic sheen.
export const ROUGHNESS = 0.88

// The most saturated any of their colors gets, HSV.
export const MAX_SATURATION = 0.6

type Hat = 'cap' | 'fedora' | 'watchCap' | 'officer' | 'garrison' | 'scarf'

type Wear = Readonly<{ hat?: Hat; hatColor?: string; skirt?: true; long?: true; apron?: true; trousers?: string }>

const FATIGUES = '#4a5040'
const airman: Wear = { hat: 'garrison', hatColor: '#4a5236', trousers: FATIGUES }
const blues: Wear = { hat: 'garrison', hatColor: '#3a4862', trousers: '#3a4862' }

// What each person wears besides the coat and hair of their look, by id; anyone not here is bareheaded in trousers.
export const wears: Readonly<Record<string, Wear>> = {
  airmanJukebox: airman,
  airmanCounter: { trousers: FATIGUES },
  airmanPool: { trousers: FATIGUES },
  airman,
  airman1: airman,
  airman2: airman,
  airman3: airman,
  sergeant: airman,
  'lab-clerk': { trousers: '#3a4862' },
  'lab-airman': blues,
  'lab-sergeant': blues,
  'lab-duty': blues,
  cop: { hat: 'officer', hatColor: '#1f2740', trousers: '#1f2740' },
  pilotGray: { hat: 'cap', hatColor: '#4e4030' },
  miner: { hat: 'fedora', hatColor: '#4a4032' },
  reporter: { hat: 'fedora', hatColor: '#5c574a' },
  foreman: { hat: 'cap', hatColor: '#4a4a3e' },
  preacher: { hat: 'fedora', hatColor: '#1e1e22', trousers: '#24242a' },
  cabbie: { hat: 'cap', hatColor: '#33302a' },
  touristHusband: { hat: 'fedora', hatColor: '#9a8c6c' },
  touristWife: { hat: 'scarf', hatColor: '#c8b898', skirt: true, long: true },
  landlady: { skirt: true, long: true, apron: true },
  waitress: { skirt: true, long: true, apron: true },
  dottie: { skirt: true, long: true, apron: true },
  joan: { skirt: true, long: true },
  mother: { hat: 'scarf', hatColor: '#8a7a6a', skirt: true, long: true },
  daughter: { skirt: true, long: true },
  woman: { hat: 'scarf', hatColor: '#6a5a4a', long: true },
  oldWoman: { hat: 'scarf', hatColor: '#7a6a62', skirt: true, long: true },
  lucy: { long: true },
  cook: { apron: true },
  bartender: { apron: true, trousers: '#26262a' },
  nightBartender: { apron: true, trousers: '#26262a' },
  paperKid: { hat: 'cap', hatColor: '#5a5040' },
  father: { hat: 'cap', hatColor: '#4a463c' },
  dockHand: { hat: 'watchCap', hatColor: '#2e3440' },
  fisherman: { hat: 'fedora', hatColor: '#5c5a42' },
  regular: { hat: 'cap', hatColor: '#4a4236' },
  regular2: { hat: 'cap', hatColor: '#4a4a3e' },
  trucker: { hat: 'cap', hatColor: '#33363c' },
  drunk: { hat: 'watchCap', hatColor: '#3a3430' },
  cards2: { hat: 'fedora', hatColor: '#3e342a' },
  bushPilot: { hat: 'cap', hatColor: '#4a3e2c' },
  oldMan: { hat: 'cap', hatColor: '#4a463c' },
}

const TROUSERS = ['#3a3c40', '#4a4336', '#3a4250', '#52483a'] as const
const BOOTS = '#2c241e'
const SHIRT = '#a89c88'
const APRON = '#c9c2ae'
const STOCKING = '#8a705c'
const DARK = '#14140f'

const pick = <T>(xs: readonly T[], id: string): T => xs[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % xs.length]!

// A color as 0..1 channels, its saturation held under MAX_SATURATION at the same value, and shaded.
export const worn = (hex: string, shade = 1): readonly [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255)
  const [hi, lo] = [Math.max(...rgb), Math.min(...rgb)]
  const k = hi > 0 && (hi - lo) / hi > MAX_SATURATION ? (MAX_SATURATION * hi) / (hi - lo) : 1
  const [r, g, b] = rgb.map((c) => (hi - (hi - c) * k) * shade)
  return [r!, g!, b!]
}

type Point = readonly [number, number, number]
// A ring's center, its half width across the body and its half depth along `depth`.
type Ring = readonly [at: Point, rx: number, rz: number]

export type Joint = 'body' | 'head' | 'leftLeg' | 'rightLeg'

export type Part = Readonly<{ name: string; joint: Joint; color: readonly [number, number, number]; rings: readonly Ring[]; level?: true }>

const HIP = 0.5
const NECK = 0.835

// Where a joint turns, in the figure's own frame.
export const pivotOf = (joint: Joint, height: number, stance: Stance = STANDING): Point =>
  joint === 'body' ? [0, 0, 0] : [0, (joint === 'head' ? NECK : HIP) * height - dropOf(height, stance), 0]

const dropOf = (h: number, stance: Stance): number => (stance.sit ? HIP * h - (stance.seat + 0.09) : 0)

// Below this a seat is a step or the ground, and the legs lie out ahead instead of hanging from the knee.
const LOW_SEAT = 0.4
const WOOD = '#4a3020'

// The parts of a person, feet at y 0, facing +z, their left at +x.
export const partsOf = (id: string, look: Look, stance: Stance = STANDING): readonly Part[] => {
  const h = look.height
  const wear = wears[id] ?? {}
  const drop = dropOf(h, stance)
  // Children are narrower, and their heads larger for their height.
  const w = 0.1 + 0.9 * (h / 1.75)
  const y = (k: number): number => k * h - drop
  const coat = worn(look.coat)
  const legs = wear.skirt ? worn(STOCKING) : worn(wear.trousers ?? pick(TROUSERS, id))
  const part = (name: string, joint: Joint, color: Part['color'], ...rings: Ring[]): Part => ({ name, joint, color, rings })
  const both = <T>(f: (side: 1 | -1) => readonly T[]): readonly T[] => [...f(-1), ...f(1)]

  const leg = (side: 1 | -1): readonly Part[] => {
    const x = side * 0.095 * w
    const joint: Joint = side > 0 ? 'leftLeg' : 'rightLeg'
    const name = side > 0 ? 'left' : 'right'
    const thin = wear.skirt ? 0.75 : 1
    const [hip, knee, ankle]: readonly Point[] = !stance.sit
      ? [[x, y(HIP + 0.02), 0], [x, y(0.27), 0.01], [x, y(0.07), 0]]
      : stance.seat < LOW_SEAT
        ? [[x, y(HIP), 0], [x * 1.3, y(HIP) + 0.05, 0.23 * h], [x * 1.5, stance.seat + 0.07 * h, 0.43 * h]]
        : [[x, y(HIP), 0], [x * 1.2, y(HIP) - 0.01, 0.24 * h], [x * 1.2, Math.max(0.07 * h, y(HIP) - 0.21 * h), 0.25 * h]]
    const toe = ankle![2]
    const sole = ankle![1] - 0.07 * h
    return [
      part(`${name}Thigh`, joint, legs, [hip!, 0.076 * w * thin, 0.082 * w * thin], [knee!, 0.066 * w * thin, 0.07 * w * thin]),
      part(`${name}Shin`, joint, legs, [knee!, 0.066 * w * thin, 0.07 * w * thin], [ankle!, 0.056 * w * thin, 0.06 * w * thin]),
      { ...part(`${name}Boot`, joint, worn(BOOTS), [[x, sole, toe + 0.045], 0.056 * w, 0.135 * w], [[x, sole + 0.045 * h, toe + 0.03], 0.054 * w, 0.115 * w], [[x, sole + 0.1 * h, toe], 0.06 * w, 0.064 * w]), level: true },
    ]
  }

  const arm = (side: 1 | -1): readonly Part[] => {
    const name = side > 0 ? 'left' : 'right'
    const at = (x: number, ky: number, z: number): Point => [side * x * w, y(ky), z * h]
    const [shoulder, elbow, wrist, tip] = stance.sit
      ? [at(0.2, 0.795, 0), at(0.25, 0.635, 0.03), at(0.16, 0.61, 0.17), at(0.13, 0.612, 0.215)]
      : [at(0.2, 0.795, 0), at(0.255, 0.635, -0.01), at(0.26, 0.495, 0.035), at(0.255, 0.445, 0.045)]
    return [
      part(`${name}UpperArm`, 'body', coat, [shoulder!, 0.06 * w, 0.068 * w], [elbow!, 0.054 * w, 0.058 * w]),
      part(`${name}Forearm`, 'body', coat, [elbow!, 0.054 * w, 0.058 * w], [wrist!, 0.044 * w, 0.047 * w]),
      part(`${name}Hand`, 'body', worn(look.skin, 0.95), [wrist!, 0.03 * w, 0.036 * w], [tip!, 0.026 * w, 0.032 * w]),
    ]
  }

  const torso: readonly Part[] = [
    // A coat hem below the hips, the waist, the chest, and shoulders sloping up to the collar.
    part('coat', 'body', coat, [[0, y(stance.sit ? 0.485 : 0.45), 0], 0.2 * w, 0.15 * w], [[0, y(0.6), 0], 0.165 * w, 0.12 * w], [[0, y(0.73), 0.005], 0.195 * w, 0.13 * w], [[0, y(0.795), 0], 0.205 * w, 0.105 * w], [[0, y(0.835), -0.005], 0.085 * w, 0.075 * w]),
    part('collar', 'body', worn(look.coat, 0.8), [[0, y(0.81), 0], 0.1 * w, 0.09 * w], [[0, y(0.85), -0.012], 0.078 * w, 0.075 * w]),
    part('shirt', 'body', worn(SHIRT), [[0, y(0.75), 0.112 * w], 0.012, 0.02], [[0, y(0.815), 0.075 * w], 0.045 * w, 0.02]),
    ...(wear.skirt
      ? [
          stance.sit
            ? part('skirt', 'body', worn(look.coat, 0.85), [[0, y(HIP) - 0.01, 0], 0.18 * w, 0.115 * w], [[0, y(HIP) - 0.015, 0.25 * h], 0.17 * w, 0.09 * w])
            : part('skirt', 'body', worn(look.coat, 0.85), [[0, y(0.29), 0], 0.215 * w, 0.18 * w], [[0, y(0.46), 0], 0.18 * w, 0.13 * w]),
        ]
      : []),
    ...(wear.apron && !stance.sit ? [part('apron', 'body', worn(APRON), [[0, y(0.36), 0.15 * w], 0.14 * w, 0.045], [[0, y(0.6), 0.105 * w], 0.125 * w, 0.025]) ] : []),
  ]

  // The head: from the neck up, measured in its own height.
  const tall = 0.08 + 0.083 * h
  const up = (k: number): number => y(0.86) + k * tall
  const r = tall * 0.36
  const hat = (color: string): readonly Part[] => {
    const c = worn(color)
    const shape = (name: string, ...rings: Ring[]): Part => part(name, 'head', c, ...rings)
    const crown = (from: number, to: number, wide: number, top: number): Part =>
      shape('hat', [[0, up(from), -0.01], r * wide, r * wide * 1.12], [[0, up((from + to) / 2), -0.01], r * wide, r * wide * 1.1], [[0, up(to), -0.01], r * top, r * top * 1.1])
    const visor = shape('visor', [[0, up(0.69), r * 0.95], r * 0.72, r * 0.62], [[0, up(0.73), r * 0.9], r * 0.7, r * 0.55])
    switch (wear.hat) {
      case 'cap':
        return [crown(0.68, 1.06, 1.12, 0.72), visor]
      case 'officer':
        return [crown(0.7, 0.86, 1.1, 1.14), shape('top', [[0, up(0.86), 0], r * 1.14, r * 1.25], [[0, up(0.98), 0.01], r * 1.4, r * 1.5], [[0, up(1.06), 0.01], r * 1.1, r * 1.2]), visor]
      case 'fedora':
        return [shape('brim', [[0, up(0.7), 0], r * 1.75, r * 1.9], [[0, up(0.74), 0], r * 1.7, r * 1.85]), crown(0.72, 1.16, 1.12, 0.8)]
      case 'watchCap':
        return [crown(0.62, 1.1, 1.14, 0.55)]
      case 'garrison':
        return [shape('hat', [[0, up(0.74), 0], r * 1.05, r * 1.2], [[0, up(1.13), 0], r * 0.22, r * 1.15])]
      case 'scarf':
        return [
          shape('hat', [[0, up(-0.02), -r * 0.35], r * 0.75, r * 0.75], [[0, up(0.4), -r * 0.3], r * 1.18, r * 1.05], [[0, up(0.8), -r * 0.15], r * 1.14, r * 1.12], [[0, up(1.05), -r * 0.1], r * 0.55, r * 0.6]),
          shape('knot', [[0, up(-0.08), r * 0.55], r * 0.35, r * 0.25], [[0, up(0.06), r * 0.6], r * 0.4, r * 0.3]),
        ]
      case undefined:
        return []
    }
  }
  // Someone whose hood hides the face (skin in the coat's own color) shows only the dark inside it.
  const hidden = look.hood === true && look.skin === look.coat
  const skin = hidden ? worn(DARK) : worn(look.skin)
  const hair = worn(look.hair)
  const head: readonly Part[] = [
    part('neck', 'head', skin, [[0, y(0.82), 0], 0.058 * w, 0.058 * w], [[0, up(0.2), 0], 0.052 * w, 0.055 * w]),
    part('head', 'head', skin, [[0, up(0), r * 0.35], r * 0.42, r * 0.45], [[0, up(0.18), r * 0.15], r * 0.78, r * 0.9], [[0, up(0.5), 0], r, r * 1.15], [[0, up(0.8), -r * 0.05], r * 0.92, r * 1.08], [[0, up(1), -r * 0.1], r * 0.45, r * 0.55]),
    part('nose', 'head', skin, [[0, up(0.36), r * 1.16], r * 0.17, r * 0.22], [[0, up(0.58), r * 1.08], r * 0.09, r * 0.1]),
    ...both((side) => [part('eye', 'head', worn(DARK), [[side * r * 0.4, up(0.53), r * 1.02], r * 0.12, r * 0.06], [[side * r * 0.4, up(0.59), r * 1.01], r * 0.12, r * 0.06])]),
    ...(look.hood
      ? [
          part('hood', 'head', coat, [[0, y(0.8), -r * 0.35], r * 1.5, r * 1.2], [[0, up(0.3), -r * 0.55], r * 1.4, r * 1.25], [[0, up(0.75), -r * 0.4], r * 1.35, r * 1.35], [[0, up(1.02), -r * 0.2], r * 1.0, r * 1.25], [[0, up(1.18), -r * 0.3], r * 0.4, r * 0.5]),
          part('peak', 'head', worn(look.coat, 0.85), [[0, up(0.8), r * 0.75], r * 1.15, r * 0.6], [[0, up(0.98), r * 0.65], r * 0.9, r * 0.55]),
        ]
      : [
          part('hair', 'head', hair, [[0, up(wear.long ? -0.05 : 0.28), -r * 0.5], r * (wear.long ? 0.95 : 0.8), r * 0.7], [[0, up(0.55), -r * 0.35], r * 1.06, r * 0.95], [[0, up(0.7), -r * 0.2], r * 1.07, r * 1.18], [[0, up(0.77), -r * 0.08], r * 1.06, r * 1.26], [[0, up(0.95), -r * 0.12], r * 0.82, r * 0.98], [[0, up(1.05), -r * 0.12], r * 0.45, r * 0.55]),
          ...hat(wear.hatColor ?? look.hair),
        ]),
  ]
  const stool = stance.sit && stance.stool ? [part('stool', 'body', worn(WOOD), [[0, 0, 0], 0.16, 0.16], [[0, stance.seat - 0.05, 0], 0.16, 0.16], [[0, stance.seat, 0], 0.19, 0.19])] : []
  return [...stool, ...both(leg), ...torso, ...both(arm), ...head.map((p) => ({ ...p, level: true as const }))]
}

const SIDES = 10

type Vec3 = readonly [number, number, number]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(...v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

export type Shape = Readonly<{ positions: readonly number[]; colors: readonly number[]; indices: readonly number[] }>

// Parts merged into one closed-ended run of triangles each, about a pivot. A ring lies square to the part's own run,
// its width kept level, or flat to the floor in a level part (a boot, the head and hat).
export const shapeOf = (parts: readonly Part[], pivot: Point = [0, 0, 0]): Shape => {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  parts.forEach((p) => {
    const [first, last] = [p.rings[0]![0], p.rings.at(-1)![0]]
    const run = p.level ? ([0, 1, 0] as const) : unit([last[0] - first[0], last[1] - first[1], last[2] - first[2]])
    const depth = unit(cross([1, 0, 0], run))
    const across = cross(run, depth)
    const base = positions.length / 3
    const put = (v: Vec3): void => {
      positions.push(v[0] - pivot[0], v[1] - pivot[1], v[2] - pivot[2])
      // The engine reads vertex colors as linear light.
      colors.push(...p.color.map((c) => c ** 2.2), 1)
    }
    p.rings.forEach(([c, rx, rz]) => {
      for (let i = 0; i < SIDES; i++) {
        const a = (i / SIDES) * 2 * Math.PI
        const [u, v] = [Math.cos(a) * rx, Math.sin(a) * rz]
        put([c[0] + across[0] * u + depth[0] * v, c[1] + across[1] * u + depth[1] * v, c[2] + across[2] * u + depth[2] * v])
      }
    })
    // The ends have rims of their own, so the light on the sides does not bend round into them.
    const rim = (ring: number, center: Point): number => {
      const at = positions.length / 3
      positions.push(...positions.slice((base + ring * SIDES) * 3, (base + (ring + 1) * SIDES) * 3))
      colors.push(...colors.slice((base + ring * SIDES) * 4, (base + (ring + 1) * SIDES) * 4))
      put(center)
      return at
    }
    const [bottom, top] = [rim(0, first), rim(p.rings.length - 1, last)]
    for (let i = 0; i < SIDES; i++) {
      const j = (i + 1) % SIDES
      p.rings.slice(1).forEach((_, k) => {
        const [lo, hi] = [base + k * SIDES, base + (k + 1) * SIDES]
        indices.push(lo + i, hi + i, lo + j, lo + j, hi + i, hi + j)
      })
      indices.push(bottom + SIDES, bottom + i, bottom + j, top + SIDES, top + j, top + i)
    }
  })
  return { positions, colors, indices }
}

// One material a figure, for all of its meshes: its colors are on the vertices.
export const figureMaterial = (): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  m.diffuse = new pc.Color(1, 1, 1)
  m.diffuseVertexColor = true
  m.gloss = 1 - ROUGHNESS
  m.metalness = 0
  m.useMetalness = true
  m.update()
  return m
}

// One mesh of these parts, turning about its pivot.
export const figureEntity = (device: pc.GraphicsDevice, name: string, parts: readonly Part[], m: pc.Material, pivot: Point = [0, 0, 0]): pc.Entity => {
  const s = shapeOf(parts, pivot)
  const mesh = new pc.Mesh(device)
  mesh.setPositions([...s.positions])
  mesh.setNormals(pc.calculateNormals([...s.positions], [...s.indices]))
  mesh.setColors([...s.colors])
  mesh.setIndices([...s.indices])
  mesh.update()
  const e = new pc.Entity(name)
  e.addComponent('render', { castShadows: true, receiveShadows: true, meshInstances: [new pc.MeshInstance(mesh, m)] })
  e.setLocalPosition(...pivot)
  return e
}
