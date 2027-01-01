import type { Prop } from './levels.ts'
import type { Vec } from './world.ts'

// Reusable pure-data 1967 Fairbanks vehicle builders (#599): well-proportioned 1960s American sedans (and wagons),
// bush/work pickup trucks, and Alaska State Trooper two-tone cruisers in canonical local coordinates
// (+z forward to nose, +x port/left, y = 0 ground).
//
// Art & performance rules (docs/art/README.md, docs/perf.md):
// - Matte roughness >= 0.35 on every surface (paint >= 0.50, glass/chrome >= 0.40, rubber >= 0.85, snow >= 0.82).
// - Desaturated period palette (< 65% HSV saturation) and Rec.709 shadow luma >= 16.
// - Zero real brand names, trademarks, or agency seals.
// - Compact prop count (<= 32 parts per vehicle, with small trim/lights/glass marked `flat` so shadow cost stays low).

export const MIN_ROUGHNESS = 0.35
export const MIN_MATTE_ROUGHNESS = 0.45
export const MAX_HSV_SATURATION = 0.65
export const MIN_LUMA = 16
export const MAX_VEHICLE_PARTS = 32

export type PeriodPaint = 'teal' | 'cream' | 'rustRed' | 'slateBlue' | 'forestGreen' | 'ochre' | 'charcoal'

export const PERIOD_PAINTS: Readonly<Record<PeriodPaint, string>> = {
  teal: '#4f6b69',
  cream: '#c9c0a8',
  rustRed: '#824940',
  slateBlue: '#4b5c6e',
  forestGreen: '#445849',
  ochre: '#8a7a5c',
  charcoal: '#3b4046',
}

const TRIM = {
  undercarriage: '#24272a',
  tire: '#262728',
  hubcap: '#a2a7a8',
  chrome: '#adb2b4',
  grille: '#2f3336',
  glass: '#3b4952',
  headlightOff: '#cfc8b4',
  headlightOn: '#efe0b8',
  taillight: '#9c423c',
  // Alaska State Trooper period two-tone: deep navy lower body with cream/gold upper doors & roof (unlettered).
  trooperNavy: '#2c3b4f',
  trooperCream: '#cfc4a2',
  beaconRed: '#a8443e',
  beaconAmber: '#b88b4a',
  bedFloor: '#434942',
  lumber: '#9a7a54',
  jerrycan: '#8a443a',
  tarp: '#6f7364',
  snow: '#dfe4e8',
  snowShade: '#cfd7df',
} as const

const R = {
  paint: 0.54,
  chrome: 0.42,
  glass: 0.40,
  rubber: 0.86,
  trim: 0.72,
  wood: 0.82,
  snow: 0.86,
} as const

export type Heading = 'north' | 'south' | 'east' | 'west'

// Transforms canonical local props (+z forward, +x port) into world coordinates at `at` facing `heading`.
export const placeVehicle = (props: readonly Prop[], at: Vec, heading: Heading): readonly Prop[] =>
  props.map((p): Prop => {
    const { x, z, w, d } = p.box
    const [rx, ry, rz] = p.rot ?? [0, 0, 0]
    if (heading === 'south') {
      return { ...p, box: { x: at.x + x, z: at.z + z, w, d } }
    }
    if (heading === 'north') {
      return {
        ...p,
        box: { x: at.x - x, z: at.z - z, w, d },
        ...(p.rot ? { rot: [-rx, ry, -rz] as const } : {}),
      }
    }
    if (heading === 'east') {
      return {
        ...p,
        box: { x: at.x + z, z: at.z - x, w: d, d: w },
        ...(p.rot ? { rot: [rz, ry, -rx] as const } : {}),
      }
    }
    // west: +z -> -x, +x -> +z
    return {
      ...p,
      box: { x: at.x - z, z: at.z + x, w: d, d: w },
      ...(p.rot ? { rot: [-rz, ry, rx] as const } : {}),
    }
  })

// A dark rubber tire with a recessed metallic hubcap, axle along local X, resting cleanly on y = 0.
const wheelPair = (x: number, z: number, diameter = 0.68, tread = 0.24): readonly Prop[] => {
  const tireY = diameter / 2 - tread / 2
  const hubD = diameter * 0.48
  const hubY = diameter / 2 - 0.025
  return [
    {
      box: { x, z, w: diameter, d: diameter },
      h: tread,
      y: tireY,
      color: TRIM.tire,
      shape: 'cylinder',
      roughness: R.rubber,
      rot: [0, 0, 90],
    },
    {
      box: { x: x + Math.sign(x) * (tread / 2 + 0.008), z, w: hubD, d: hubD },
      h: 0.05,
      y: hubY,
      color: TRIM.hubcap,
      shape: 'cylinder',
      roughness: R.chrome,
      metalness: 0.25,
      flat: true,
      rot: [0, 0, 90],
    },
  ]
}

const fourWheels = (wheelX: number, wheelZ: number, diameter = 0.68, tread = 0.24): readonly Prop[] => [
  ...wheelPair(-wheelX, wheelZ, diameter, tread),
  ...wheelPair(wheelX, wheelZ, diameter, tread),
  ...wheelPair(-wheelX, -wheelZ, diameter, tread),
  ...wheelPair(wheelX, -wheelZ, diameter, tread),
]

const bumpersAndGrille = (halfL: number, width: number, yBumper = 0.3, yGrille = 0.56): readonly Prop[] => [
  // Chrome front bumper
  {
    box: { x: 0, z: halfL + 0.05, w: width + 0.04, d: 0.14 },
    h: 0.18,
    y: yBumper,
    color: TRIM.chrome,
    roughness: R.chrome,
    metalness: 0.3,
    flat: true,
  },
  // Chrome rear bumper
  {
    box: { x: 0, z: -halfL - 0.05, w: width + 0.04, d: 0.14 },
    h: 0.18,
    y: yBumper,
    color: TRIM.chrome,
    roughness: R.chrome,
    metalness: 0.3,
    flat: true,
  },
  // Front radiator grille
  {
    box: { x: 0, z: halfL + 0.015, w: width - 0.56, d: 0.05 },
    h: 0.26,
    y: yGrille,
    color: TRIM.grille,
    roughness: R.trim,
    flat: true,
  },
]

const headAndTailLights = (halfL: number, width: number, yHead = 0.62, yTail = 0.6, lightsOn = false): readonly Prop[] => {
  const headColor = lightsOn ? TRIM.headlightOn : TRIM.headlightOff
  return [-1, 1].flatMap((side): readonly Prop[] => [
    // Round 1960s sealed-beam headlight
    {
      box: { x: side * (width / 2 - 0.2), z: halfL + 0.025, w: 0.18, d: 0.18 },
      h: 0.06,
      y: yHead,
      color: headColor,
      shape: 'cylinder',
      roughness: R.glass,
      ...(lightsOn ? { glow: true } : {}),
      flat: true,
      rot: [90, 0, 0],
    },
    // Red period taillight
    {
      box: { x: side * (width / 2 - 0.2), z: -halfL - 0.015, w: 0.22, d: 0.05 },
      h: 0.14,
      y: yTail,
      color: TRIM.taillight,
      roughness: R.glass,
      ...(lightsOn ? { glow: true } : {}),
      flat: true,
    },
  ])
}

// --- 1967 American Sedan (and Station Wagon variant) -----------------------------------------------------------------

export type SedanOptions = Readonly<{
  paint?: string
  length?: number
  width?: number
  solid?: boolean
  occludes?: boolean
  snowCap?: boolean
  lightsOn?: boolean
  wagon?: boolean
}>

export const sedan1967 = (opts: SedanOptions = {}): readonly Prop[] => {
  const paint = opts.paint ?? PERIOD_PAINTS.teal
  const L = opts.length ?? 4.8
  const W = opts.width ?? 1.84
  const halfL = L / 2
  const wheelZ = L * 0.305
  const wheelX = W / 2 - 0.13
  const cabL = opts.wagon ? L * 0.62 : L * 0.45
  const cabZ = opts.wagon ? -L * 0.14 : -L * 0.06
  const hoodZ = cabZ + cabL / 2 + (halfL - (cabZ + cabL / 2)) / 2
  const hoodL = Math.max(0.8, halfL - (cabZ + cabL / 2) - 0.12)

  return [
    // Lower body & fenders (carries solid collision footprint matching W x L when solid is requested).
    {
      box: { x: 0, z: 0, w: W, d: L },
      h: 0.68,
      y: 0.34,
      color: paint,
      roughness: R.paint,
      ...(opts.solid ? { solid: true } : {}),
      ...(opts.occludes ? { occludes: true } : {}),
    },
    // Dark recessed wheel-arch sill / chassis skirt
    {
      box: { x: 0, z: 0, w: W - 0.16, d: L - 0.32 },
      h: 0.2,
      y: 0.22,
      color: TRIM.undercarriage,
      roughness: R.rubber,
      flat: true,
    },
    // Tapered cabin roof panel
    {
      box: { x: 0, z: cabZ, w: W - 0.3, d: cabL - 0.12 },
      h: 0.12,
      y: 1.44,
      color: paint,
      roughness: R.paint,
    },
    // Dark tinted greenhouse core (reads as side & rear glass framed by pillars)
    {
      box: { x: 0, z: cabZ, w: W - 0.26, d: cabL - 0.18 },
      h: 0.46,
      y: 0.99,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
    },
    // Raked front windshield
    {
      box: { x: 0, z: cabZ + cabL / 2 + 0.06, w: W - 0.34, d: 0.06 },
      h: 0.56,
      y: 0.96,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
      rot: [-28, 0, 0],
    },
    // Sloped rear glass
    {
      box: { x: 0, z: cabZ - cabL / 2 - 0.04, w: W - 0.34, d: 0.06 },
      h: 0.52,
      y: 0.96,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
      rot: [opts.wagon ? 14 : 26, 0, 0],
    },
    ...fourWheels(wheelX, wheelZ, 0.68, 0.24),
    ...bumpersAndGrille(halfL, W, 0.3, 0.56),
    ...headAndTailLights(halfL, W, 0.62, 0.6, opts.lightsOn),
    ...(opts.snowCap
      ? [
          {
            box: { x: 0, z: cabZ, w: W - 0.36, d: cabL - 0.22 },
            h: 0.07,
            y: 1.56,
            color: TRIM.snow,
            roughness: R.snow,
            flat: true,
          },
          {
            box: { x: 0, z: hoodZ, w: W - 0.24, d: hoodL },
            h: 0.05,
            y: 1.02,
            color: TRIM.snow,
            roughness: R.snow,
            flat: true,
          },
        ]
      : []),
  ]
}

// --- 1967 Fairbanks Bush / Work Pickup Truck -------------------------------------------------------------------------

export type PickupLoad = 'none' | 'lumber' | 'jerrycan' | 'tarp' | 'snow'

export type PickupOptions = Readonly<{
  paint?: string
  length?: number
  width?: number
  solid?: boolean
  occludes?: boolean
  snowCap?: boolean
  lightsOn?: boolean
  load?: PickupLoad
}>

export const pickup1967 = (opts: PickupOptions = {}): readonly Prop[] => {
  const paint = opts.paint ?? PERIOD_PAINTS.rustRed
  const L = opts.length ?? 5.0
  const W = opts.width ?? 1.88
  const halfL = L / 2
  const wheelZ = L * 0.31
  const wheelX = W / 2 - 0.14
  const hoodL = L * 0.27
  const cabL = L * 0.27
  const bedL = L * 0.44
  const hoodZ = halfL - hoodL / 2 - 0.04
  const cabZ = hoodZ - hoodL / 2 - cabL / 2 + 0.02
  const bedZ = -halfL + bedL / 2 + 0.06
  const effectiveLoad: PickupLoad = opts.load ?? (opts.snowCap ? 'snow' : 'none')

  const cargoProps: readonly Prop[] =
    effectiveLoad === 'lumber'
      ? [
          {
            box: { x: -0.22, z: bedZ - 0.12, w: 0.54, d: bedL + 0.18 },
            h: 0.26,
            y: 0.66,
            color: TRIM.lumber,
            roughness: R.wood,
            flat: true,
          },
        ]
      : effectiveLoad === 'jerrycan'
        ? [
            {
              box: { x: 0.38, z: bedZ + 0.45, w: 0.34, d: 0.22 },
              h: 0.44,
              y: 0.66,
              color: TRIM.jerrycan,
              roughness: R.paint,
              flat: true,
            },
            {
              box: { x: -0.24, z: bedZ + 0.35, w: 0.62, d: 0.52 },
              h: 0.36,
              y: 0.66,
              color: TRIM.lumber,
              roughness: R.wood,
              flat: true,
            },
          ]
        : effectiveLoad === 'tarp'
          ? [
              {
                box: { x: 0, z: bedZ + 0.05, w: W - 0.42, d: bedL - 0.32 },
                h: 0.32,
                y: 0.66,
                color: TRIM.tarp,
                roughness: R.wood,
                flat: true,
              },
            ]
          : effectiveLoad === 'snow'
            ? [
                {
                  box: { x: 0, z: bedZ, w: W - 0.34, d: bedL - 0.24 },
                  h: 0.18,
                  y: 0.66,
                  color: TRIM.snowShade,
                  roughness: R.snow,
                  flat: true,
                },
              ]
            : []

  return [
    // Lower chassis & front fenders (carries solid collision footprint W x L when solid is requested).
    {
      box: { x: 0, z: 0, w: W, d: L },
      h: 0.26,
      y: 0.36,
      color: TRIM.undercarriage,
      roughness: R.rubber,
      ...(opts.solid ? { solid: true } : {}),
      ...(opts.occludes ? { occludes: true } : {}),
    },
    // Front hood & cab lower body
    {
      box: { x: 0, z: (hoodZ + cabZ) / 2 + 0.05, w: W - 0.04, d: hoodL + cabL },
      h: 0.54,
      y: 0.58,
      color: paint,
      roughness: R.paint,
    },
    // Tall pickup cab roof
    {
      box: { x: 0, z: cabZ, w: W - 0.22, d: cabL - 0.06 },
      h: 0.12,
      y: 1.66,
      color: paint,
      roughness: R.paint,
    },
    // Dark tinted cab glass greenhouse
    {
      box: { x: 0, z: cabZ, w: W - 0.24, d: cabL - 0.14 },
      h: 0.56,
      y: 1.1,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
    },
    // Raked front windshield
    {
      box: { x: 0, z: cabZ + cabL / 2 + 0.04, w: W - 0.32, d: 0.05 },
      h: 0.6,
      y: 1.08,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
      rot: [-18, 0, 0],
    },
    // Open pickup bed floor
    {
      box: { x: 0, z: bedZ, w: W - 0.18, d: bedL },
      h: 0.1,
      y: 0.58,
      color: TRIM.bedFloor,
      roughness: R.trim,
      flat: true,
    },
    // Left and right bed side walls + rails
    ...[-1, 1].flatMap((side): readonly Prop[] => [
      {
        box: { x: side * (W / 2 - 0.09), z: bedZ, w: 0.14, d: bedL },
        h: 0.48,
        y: 0.62,
        color: paint,
        roughness: R.paint,
      },
      {
        box: { x: side * (W / 2 - 0.09), z: bedZ, w: 0.06, d: bedL - 0.12 },
        h: 0.06,
        y: 1.1,
        color: TRIM.chrome,
        roughness: R.chrome,
        metalness: 0.25,
        flat: true,
      },
    ]),
    // Rear tailgate
    {
      box: { x: 0, z: -halfL + 0.09, w: W - 0.1, d: 0.1 },
      h: 0.48,
      y: 0.62,
      color: paint,
      roughness: R.paint,
    },
    ...cargoProps,
    ...fourWheels(wheelX, wheelZ, 0.74, 0.26),
    ...bumpersAndGrille(halfL, W, 0.34, 0.66),
    ...headAndTailLights(halfL, W, 0.72, 0.68, opts.lightsOn),
    ...(opts.snowCap
      ? [
          {
            box: { x: 0, z: cabZ, w: W - 0.28, d: cabL - 0.14 },
            h: 0.07,
            y: 1.78,
            color: TRIM.snow,
            roughness: R.snow,
            flat: true,
          },
          {
            box: { x: 0, z: hoodZ, w: W - 0.2, d: hoodL - 0.12 },
            h: 0.05,
            y: 1.12,
            color: TRIM.snow,
            roughness: R.snow,
            flat: true,
          },
        ]
      : []),
  ]
}

// --- 1967 Alaska State Trooper Cruiser (unlettered two-tone navy & cream/gold) ---------------------------------------

export type TrooperCruiserOptions = Readonly<{
  length?: number
  width?: number
  solid?: boolean
  occludes?: boolean
  snowCap?: boolean
  beaconColor?: 'red' | 'amber'
  lightsOn?: boolean
}>

export const trooperCruiser1967 = (opts: TrooperCruiserOptions = {}): readonly Prop[] => {
  const L = opts.length ?? 4.9
  const W = opts.width ?? 1.86
  const halfL = L / 2
  const wheelZ = L * 0.305
  const wheelX = W / 2 - 0.13
  const cabL = L * 0.46
  const cabZ = -L * 0.06
  const hoodZ = cabZ + cabL / 2 + (halfL - (cabZ + cabL / 2)) / 2
  const hoodL = Math.max(0.85, halfL - (cabZ + cabL / 2) - 0.12)
  const beaconHex = opts.beaconColor === 'amber' ? TRIM.beaconAmber : TRIM.beaconRed

  return [
    // Deep navy lower hull & fenders (solid collision footprint W x L when solid is requested).
    {
      box: { x: 0, z: 0, w: W, d: L },
      h: 0.68,
      y: 0.34,
      color: TRIM.trooperNavy,
      roughness: R.paint,
      ...(opts.solid ? { solid: true } : {}),
      ...(opts.occludes ? { occludes: true } : {}),
    },
    // Cream/gold period two-tone mid-door contrast panel (zero real seals or lettering).
    {
      box: { x: 0, z: cabZ, w: W + 0.02, d: cabL + 0.14 },
      h: 0.48,
      y: 0.44,
      color: TRIM.trooperCream,
      roughness: R.paint,
      flat: true,
    },
    // Dark recessed wheel-arch sill
    {
      box: { x: 0, z: 0, w: W - 0.16, d: L - 0.32 },
      h: 0.2,
      y: 0.22,
      color: TRIM.undercarriage,
      roughness: R.rubber,
      flat: true,
    },
    // Cream/gold cruiser roof
    {
      box: { x: 0, z: cabZ, w: W - 0.3, d: cabL - 0.12 },
      h: 0.12,
      y: 1.44,
      color: TRIM.trooperCream,
      roughness: R.paint,
    },
    // Dark tinted greenhouse glass
    {
      box: { x: 0, z: cabZ, w: W - 0.26, d: cabL - 0.18 },
      h: 0.46,
      y: 0.99,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
    },
    // Raked front windshield & rear glass
    {
      box: { x: 0, z: cabZ + cabL / 2 + 0.06, w: W - 0.34, d: 0.06 },
      h: 0.56,
      y: 0.96,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
      rot: [-28, 0, 0],
    },
    {
      box: { x: 0, z: cabZ - cabL / 2 - 0.04, w: W - 0.34, d: 0.06 },
      h: 0.52,
      y: 0.96,
      color: TRIM.glass,
      roughness: R.glass,
      flat: true,
      rot: [26, 0, 0],
    },
    // Roof beacon base + red/amber dome
    {
      box: { x: 0, z: cabZ + 0.05, w: 0.24, d: 0.24 },
      h: 0.06,
      y: 1.56,
      color: TRIM.chrome,
      shape: 'cylinder',
      roughness: R.chrome,
      metalness: 0.3,
      flat: true,
    },
    {
      box: { x: 0, z: cabZ + 0.05, w: 0.2, d: 0.2 },
      h: 0.18,
      y: 1.62,
      color: beaconHex,
      shape: 'cylinder',
      roughness: R.glass,
      glow: true,
      flat: true,
    },
    // Front push-bumper bar over chrome bumper
    {
      box: { x: 0, z: halfL + 0.13, w: W * 0.52, d: 0.08 },
      h: 0.34,
      y: 0.36,
      color: TRIM.grille,
      roughness: R.trim,
      flat: true,
    },
    // Rear-quarter whip antenna
    {
      box: { x: -(W / 2 - 0.12), z: -halfL + 0.34, w: 0.03, d: 0.03 },
      h: 1.2,
      y: 1.0,
      color: TRIM.chrome,
      shape: 'cylinder',
      roughness: R.chrome,
      flat: true,
    },
    ...fourWheels(wheelX, wheelZ, 0.68, 0.24),
    ...bumpersAndGrille(halfL, W, 0.3, 0.56),
    ...headAndTailLights(halfL, W, 0.62, 0.6, opts.lightsOn),
    ...(opts.snowCap
      ? [
          {
            box: { x: 0, z: cabZ, w: W - 0.38, d: cabL - 0.24 },
            h: 0.06,
            y: 1.55,
            color: TRIM.snow,
            roughness: R.snow,
            flat: true,
          },
          {
            box: { x: 0, z: hoodZ, w: W - 0.24, d: hoodL },
            h: 0.05,
            y: 1.02,
            color: TRIM.snow,
            roughness: R.snow,
            flat: true,
          },
        ]
      : []),
  ]
}
