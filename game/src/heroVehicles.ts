import type { Prop } from './levels.ts'
import type { Vec } from './world.ts'

// Period-plausible 1967 hero story vehicle silhouettes (#546): pure Prop assemblies in canonical local coordinates
// (+z forward to nose, +x port/left, y up from ground) with a cardinal placement helper for world-space spaces.
//
// Palette & material rules (docs/art/README.md):
// - Matte roughness >= 0.45 on every part (no glossy plastic sheen).
// - Desaturated albedo palette (< 65% HSV saturation).
// - Zero real brand badges, trademarks, or logos.
// - Solid collision boxes preserve each space's existing walkability footprint.

export const MIN_MATTE_ROUGHNESS = 0.45
export const MAX_HSV_SATURATION = 0.65

// Shared weathered 1967 material tones (all < 65% HSV saturation).
const PALETTE = {
  // Bush aircraft
  cream: '#d8d1bc',
  rustBand: '#96493d',
  jakeRed: '#a45042',
  alloy: '#b4b8b8',
  alloyDark: '#8b9090',
  strut: '#62645f',
  cowlDark: '#41423f',
  propDark: '#2f302e',
  propTip: '#c8be9d',
  skiDark: '#3c3d3a',
  skiRunner: '#7d7a72',
  // Glass & trim
  glass: '#4b5a63',
  chromeGrey: '#a7acad',
  grilleDark: '#303436',
  tire: '#262728',
  hubcap: '#9a9e9f',
  wheelWell: '#1e2022',
  headlight: '#d8cfb8',
  taillight: '#9e4742',
  // Police cruisers & pickup
  pdBlack: '#282c32',
  pdWhite: '#d5d8da',
  trooperNavy: '#2d3b4d',
  trooperWhite: '#dadad4',
  beaconRed: '#a8443e',
  beaconBlue: '#4a6ab5',
  pickupGreen: '#59674e',
  pickupBed: '#464e40',
  exhaust: '#dfe4e6',
} as const

// Matte roughness tiers (all >= MIN_MATTE_ROUGHNESS = 0.45).
const R = {
  paint: 0.56,
  metal: 0.48,
  glass: 0.46,
  rubber: 0.86,
  trim: 0.72,
  exhaust: 0.9,
} as const

export type Heading = 'south' | 'north' | 'east' | 'west'

// Transforms canonical local props (+z forward, +x port) into a world-space cardinal heading at `at`.
// Local rotations use single-axis rx (pitch) or rz (roll); cardinal yaw maps them cleanly into world Euler angles.
export const placeProps = (props: readonly Prop[], at: Vec, heading: Heading): readonly Prop[] =>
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

// A wheel cylinder oriented along the local X axle (for +z forward vehicles), resting cleanly on y = 0.
const wheel = (x: number, z: number, diameter = 0.72, tread = 0.26): readonly Prop[] => {
  const y = diameter / 2 - tread / 2
  const hubD = diameter * 0.46
  const hubY = diameter / 2 - 0.03
  return [
    {
      box: { x, z, w: diameter, d: diameter },
      h: tread,
      y,
      color: PALETTE.tire,
      shape: 'cylinder',
      roughness: R.rubber,
      rot: [0, 0, 90],
    },
    {
      box: { x: x + Math.sign(x) * (tread / 2 + 0.01), z, w: hubD, d: hubD },
      h: 0.06,
      y: hubY,
      color: PALETTE.hubcap,
      shape: 'cylinder',
      roughness: R.metal,
      metalness: 0.2,
      flat: true,
      rot: [0, 0, 90],
    },
  ]
}

// --- Bush aircraft (floatplane & winter ski planes) ------------------------------------------------------------------

// Shared shaped pontoon float in local aircraft coordinates (+z forward, centered at x).
const pontoonFloat = (x: number, zOffset: number, yBase: number, solid = false): readonly Prop[] => [
  // Main pontoon hull (carries solid collision when placed on the snow beside a plane on blocks).
  {
    box: { x, z: zOffset, w: 0.5, d: 5.2 },
    h: 0.42,
    y: yBase,
    color: PALETTE.alloy,
    roughness: R.metal,
    metalness: 0.2,
    ...(solid ? { solid: true } : {}),
  },
  // Tapered bow step and upturned nose cone.
  {
    box: { x, z: zOffset + 2.95, w: 0.36, d: 0.75 },
    h: 0.34,
    y: yBase + 0.06,
    color: PALETTE.alloy,
    roughness: R.metal,
    metalness: 0.2,
    flat: true,
  },
  {
    box: { x, z: zOffset + 3.45, w: 0.24, d: 0.24 },
    h: 0.4,
    y: yBase + 0.08,
    color: PALETTE.alloyDark,
    shape: 'cone',
    roughness: R.metal,
    flat: true,
    rot: [90, 0, 0],
  },
  // Tapered stern and small water rudder.
  {
    box: { x, z: zOffset - 2.9, w: 0.32, d: 0.75 },
    h: 0.3,
    y: yBase + 0.08,
    color: PALETTE.alloyDark,
    roughness: R.metal,
    flat: true,
  },
  {
    box: { x, z: zOffset - 3.32, w: 0.05, d: 0.22 },
    h: 0.24,
    y: yBase + 0.04,
    color: PALETTE.strut,
    roughness: R.trim,
    flat: true,
  },
]

// Curved winter bush skis with upturned tips and diagonal landing-gear struts.
const bushSkis = (cabinFloor: number, skiY: number, trackHalf: number, skiZ: number): readonly Prop[] => {
  const legH = Math.max(0.35, cabinFloor - skiY + 0.06)
  return [
    ...[-trackHalf, trackHalf].flatMap((x): readonly Prop[] => [
      // Main ski runner
      {
        box: { x, z: skiZ, w: 0.28, d: 2.15 },
        h: 0.09,
        y: skiY,
        color: PALETTE.skiDark,
        roughness: R.trim,
      },
      // Upturned curved ski tip
      {
        box: { x, z: skiZ + 1.24, w: 0.26, d: 0.48 },
        h: 0.07,
        y: skiY + 0.1,
        color: PALETTE.skiRunner,
        roughness: R.metal,
        flat: true,
        rot: [-28, 0, 0],
      },
      // Landing-gear oleo strut angled up to fuselage belly
      {
        box: { x: x * 0.78, z: skiZ + 0.1, w: 0.07, d: 0.08 },
        h: legH,
        y: skiY + 0.06,
        color: PALETTE.strut,
        roughness: R.metal,
        flat: true,
        rot: [0, 0, Math.sign(x) * 20],
      },
    ]),
    // Tail ski under the aft fuselage
    {
      box: { x: 0, z: -3.7, w: 0.18, d: 0.75 },
      h: 0.07,
      y: skiY,
      color: PALETTE.skiDark,
      roughness: R.trim,
      flat: true,
    },
  ]
}

export type BushPlaneOptions = Readonly<{
  hullColor?: string
  bandColor?: string
  cabinFloor?: number
  wingSpan?: number
  wingZ?: number
  wingY?: number
  fuselageSolid?: Readonly<{ w: number; d: number; h: number; y: number }>
  gear: 'floats' | 'skis' | 'blocks'
  skiY?: number
  skiTrackHalf?: number
  skiZ?: number
  exhaust?: boolean
  blockWoodColor?: string
}>

// Shared high-wing 1960s bush aircraft airframe in canonical local coordinates (+z nose, +x port).
// The cabin box stays clear inside so first-person/cabin cameras (flight.ts) look cleanly out under the wing.
const bushAirframe = (opts: BushPlaneOptions): readonly Prop[] => {
  const hull = opts.hullColor ?? PALETTE.cream
  const band = opts.bandColor ?? PALETTE.rustBand
  const floor = opts.cabinFloor ?? 1.0
  const span = opts.wingSpan ?? 11.0
  const wingZ = opts.wingZ ?? 0.9
  const wingY = opts.wingY ?? floor + 1.35
  const solid = opts.fuselageSolid

  const gearProps: readonly Prop[] =
    opts.gear === 'floats'
      ? [
          ...pontoonFloat(-1.3, 0.2, 0),
          ...pontoonFloat(1.3, 0.2, 0),
          // Spreader bars between pontoons
          ...[1.6, -1.2].map(
            (z): Prop => ({
              box: { x: 0, z, w: 2.6, d: 0.09 },
              h: 0.08,
              y: 0.42,
              color: PALETTE.strut,
              roughness: R.metal,
              flat: true,
            }),
          ),
          // Diagonal float struts from pontoons up to fuselage lower longerons
          ...[-1, 1].flatMap((side) =>
            [1.5, -0.35].map(
              (z): Prop => ({
                box: { x: side * 0.95, z, w: 0.07, d: 0.07 },
                h: 0.78,
                y: 0.4,
                color: PALETTE.strut,
                roughness: R.metal,
                flat: true,
                rot: [0, 0, side * 26],
              }),
            ),
          ),
        ]
      : opts.gear === 'skis'
        ? bushSkis(floor, opts.skiY ?? 0, opts.skiTrackHalf ?? 0.85, opts.skiZ ?? 0.6)
        : [
            // Wooden cribbing blocks under the fuselage (solid collision preserved for bushStrip.ts)
            {
              box: { x: 0, z: 0, w: 0.8, d: 3.0 },
              h: 0.7,
              y: 0,
              color: opts.blockWoodColor ?? '#6b5038',
              roughness: R.trim,
              solid: true,
            },
            // Removed floats resting on the snow beside the starboard/port side (-x = +z when facing east)
            ...pontoonFloat(-4.3, 0, 0.3, true),
            ...pontoonFloat(-1.7, 0, 0.3, true),
          ]

  // Wing strut geometry from fuselage belly out to mid-wing
  const strutLen = Math.hypot(span * 0.22, Math.max(0.6, wingY - floor - 0.15))
  const strutMidY = floor + (wingY - floor) * 0.5 - strutLen / 2

  return [
    ...gearProps,
    // Main cabin fuselage (preserves exact solid collision box when requested)
    {
      box: { x: 0, z: solid ? 0 : 0.4, w: solid?.w ?? 1.2, d: solid?.d ?? 4.6 },
      h: solid?.h ?? 1.28,
      y: solid?.y ?? floor,
      color: hull,
      roughness: R.paint,
      ...(solid ? { solid: true, occludes: true } : {}),
    },
    // Weathered side cheatline band
    {
      box: { x: 0, z: 0.35, w: (solid?.w ?? 1.2) + 0.04, d: 4.5 },
      h: 0.15,
      y: floor + 0.5,
      color: band,
      roughness: R.paint,
      flat: true,
    },
    // Cabin side windows (exterior thin panes on port and starboard)
    ...[-1, 1].map(
      (side): Prop => ({
        box: { x: side * ((solid?.w ?? 1.2) / 2 + 0.015), z: 0.85, w: 0.03, d: 1.85 },
        h: 0.44,
        y: floor + 0.72,
        color: PALETTE.glass,
        roughness: R.glass,
        flat: true,
      }),
    ),
    // Raked forward windshield
    {
      box: { x: 0, z: 2.38, w: (solid?.w ?? 1.2) - 0.12, d: 0.06 },
      h: 0.56,
      y: floor + 0.74,
      color: PALETTE.glass,
      roughness: R.glass,
      flat: true,
      rot: [-32, 0, 0],
    },
    // Tapered aft fuselage & tail cone
    {
      box: { x: 0, z: -2.45, w: 0.82, d: 1.75 },
      h: 0.86,
      y: floor + 0.32,
      color: hull,
      roughness: R.paint,
    },
    {
      box: { x: 0, z: -3.55, w: 0.46, d: 1.05 },
      h: 0.54,
      y: floor + 0.52,
      color: hull,
      roughness: R.paint,
      flat: true,
    },
    // Sloped engine cowling, dark intake face, spinner cone, and two-blade propeller
    {
      box: { x: 0, z: 2.95, w: 0.96, d: 0.95 },
      h: 0.84,
      y: floor + 0.18,
      color: PALETTE.cowlDark,
      roughness: R.metal,
      metalness: 0.15,
    },
    {
      box: { x: 0, z: 3.44, w: 0.76, d: 0.08 },
      h: 0.62,
      y: floor + 0.28,
      color: PALETTE.grilleDark,
      roughness: R.trim,
      flat: true,
    },
    {
      box: { x: 0, z: 3.64, w: 0.28, d: 0.28 },
      h: 0.34,
      y: floor + 0.44,
      color: PALETTE.alloy,
      shape: 'cone',
      roughness: R.metal,
      metalness: 0.25,
      flat: true,
      rot: [90, 0, 0],
    },
    {
      box: { x: 0, z: 3.55, w: 1.95, d: 0.05 },
      h: 0.12,
      y: floor + 0.54,
      color: PALETTE.propDark,
      roughness: R.trim,
      flat: true,
    },
    ...[-0.92, 0.92].map(
      (x): Prop => ({
        box: { x, z: 3.55, w: 0.14, d: 0.06 },
        h: 0.12,
        y: floor + 0.54,
        color: PALETTE.propTip,
        roughness: R.paint,
        flat: true,
      }),
    ),
    // High braced wing & tapered wingtips
    {
      box: { x: 0, z: wingZ, w: span - 0.8, d: 1.55 },
      h: 0.14,
      y: wingY,
      color: hull,
      roughness: R.paint,
    },
    ...[-1, 1].map(
      (side): Prop => ({
        box: { x: side * (span / 2 - 0.2), z: wingZ, w: 0.45, d: 1.25 },
        h: 0.1,
        y: wingY + 0.02,
        color: band,
        roughness: R.paint,
        flat: true,
      }),
    ),
    // Diagonal wing lift struts from lower fuselage out to mid-wing
    ...[-1, 1].map(
      (side): Prop => ({
        box: { x: side * (span * 0.17), z: wingZ - 0.05, w: 0.07, d: 0.09 },
        h: strutLen,
        y: strutMidY,
        color: PALETTE.strut,
        roughness: R.metal,
        flat: true,
        rot: [0, 0, -side * 58],
      }),
    ),
    // Empennage: horizontal stabilizer, swept dorsal fillet, tapered vertical fin, accent stripe
    {
      box: { x: 0, z: -3.85, w: 3.3, d: 0.86 },
      h: 0.08,
      y: floor + 0.88,
      color: hull,
      roughness: R.paint,
    },
    {
      box: { x: 0, z: -3.28, w: 0.09, d: 0.72 },
      h: 0.52,
      y: floor + 0.96,
      color: hull,
      roughness: R.paint,
      flat: true,
      rot: [35, 0, 0],
    },
    {
      box: { x: 0, z: -3.9, w: 0.1, d: 1.05 },
      h: 1.38,
      y: floor + 0.94,
      color: hull,
      roughness: R.paint,
    },
    {
      box: { x: 0, z: -3.9, w: 0.12, d: 1.02 },
      h: 0.22,
      y: floor + 1.88,
      color: band,
      roughness: R.paint,
      flat: true,
    },
    ...(opts.exhaust
      ? [
          {
            box: { x: -0.4, z: 3.0, w: 0.2, d: 0.2 },
            h: 0.25,
            y: floor + 0.3,
            color: PALETTE.exhaust,
            shape: 'cylinder' as const,
            roughness: R.exhaust,
            flat: true,
          },
        ]
      : []),
  ]
}

// Curly's 1960s bush floatplane in flight.ts local coordinates (+z nose, +x port, CABIN_FLOOR = 1.0).
export const bushFloatplane = (cabinFloor = 1.0): readonly Prop[] =>
  bushAirframe({
    hullColor: PALETTE.cream,
    bandColor: PALETTE.rustBand,
    cabinFloor,
    wingSpan: 11.0,
    wingZ: 0.9,
    wingY: cabinFloor + 1.35,
    gear: 'floats',
  })

// Winter bush ski plane (Jake's plane in owensCamp.ts and Curly's / second plane in bushStrip.ts).
export const bushSkiPlane = (opts: Omit<BushPlaneOptions, 'gear'> & { gear?: 'skis' | 'blocks' } = {}): readonly Prop[] =>
  bushAirframe({
    hullColor: PALETTE.jakeRed,
    bandColor: PALETTE.cream,
    cabinFloor: 0.5,
    wingSpan: 10.4,
    wingZ: 0.6,
    wingY: 1.75,
    gear: 'skis',
    ...opts,
  })

// --- 1967 Police cruisers (Fairbanks PD & Alaska State Troopers) -----------------------------------------------------

export type CruiserOptions = Readonly<{
  length?: number
  width?: number
  bodyColor?: string
  doorColor?: string
  roofColor?: string
  beacon?: 'dome' | 'bar'
  solid?: boolean
  exhaust?: boolean
}>

// 1967 full-size sedan police cruiser in canonical local coordinates (+z forward, +x port, ground y = 0).
export const policeCruiser = (opts: CruiserOptions = {}): readonly Prop[] => {
  const L = opts.length ?? 4.8
  const W = opts.width ?? 1.8
  const body = opts.bodyColor ?? PALETTE.pdBlack
  const doors = opts.doorColor ?? PALETTE.pdWhite
  const roof = opts.roofColor ?? body
  const halfL = L / 2
  const wheelZ = L * 0.31
  const wheelX = W / 2 - 0.14

  return [
    // Lower chassis & body beltline (carries exact solid footprint when requested)
    {
      box: { x: 0, z: 0, w: W, d: L },
      h: 0.52,
      y: 0.3,
      color: body,
      roughness: R.paint,
      ...(opts.solid ? { solid: true } : {}),
    },
    // Slightly tapered front hood
    {
      box: { x: 0, z: halfL * 0.54, w: W - 0.08, d: L * 0.38 },
      h: 0.24,
      y: 0.82,
      color: body,
      roughness: R.paint,
    },
    // Rear trunk deck (stepped slightly below hood line)
    {
      box: { x: 0, z: -halfL * 0.62, w: W - 0.1, d: L * 0.3 },
      h: 0.2,
      y: 0.82,
      color: body,
      roughness: R.paint,
    },
    // Contrasting door panels (unlettered period livery, zero badges/trademarks)
    {
      box: { x: 0, z: -0.1, w: W + 0.03, d: L * 0.36 },
      h: 0.5,
      y: 0.36,
      color: doors,
      roughness: R.paint,
      flat: true,
    },
    // Dark wheel-well arches
    ...[-wheelZ, wheelZ].flatMap((z) =>
      [-1, 1].map(
        (side): Prop => ({
          box: { x: side * (W / 2 - 0.02), z, w: 0.08, d: 0.84 },
          h: 0.42,
          y: 0.24,
          color: PALETTE.wheelWell,
          roughness: R.rubber,
          flat: true,
        }),
      ),
    ),
    // 4 rubber tires with hubcaps
    ...[-wheelZ, wheelZ].flatMap((z) => [-wheelX, wheelX].flatMap((x) => wheel(x, z, 0.7, 0.24))),
    // Greenhouse cabin: lower sill, roof cap, side windows, raked front windshield & rear glass
    {
      box: { x: 0, z: -0.18, w: W - 0.26, d: L * 0.42 },
      h: 0.1,
      y: 1.54,
      color: roof,
      roughness: R.paint,
    },
    {
      box: { x: 0, z: -0.18, w: W - 0.3, d: L * 0.36 },
      h: 0.54,
      y: 1.0,
      color: PALETTE.glass,
      roughness: R.glass,
    },
    // B-pillars between front and rear doors
    ...[-1, 1].map(
      (side): Prop => ({
        box: { x: side * (W / 2 - 0.15), z: -0.18, w: 0.06, d: 0.12 },
        h: 0.56,
        y: 1.0,
        color: roof,
        roughness: R.paint,
        flat: true,
      }),
    ),
    // Raked front windshield & rear glass
    {
      box: { x: 0, z: L * 0.18, w: W - 0.34, d: 0.06 },
      h: 0.62,
      y: 0.98,
      color: PALETTE.glass,
      roughness: R.glass,
      flat: true,
      rot: [-30, 0, 0],
    },
    {
      box: { x: 0, z: -L * 0.26, w: W - 0.34, d: 0.06 },
      h: 0.58,
      y: 0.98,
      color: PALETTE.glass,
      roughness: R.glass,
      flat: true,
      rot: [28, 0, 0],
    },
    // Chrome-grey front & rear bumpers + radiator grille
    {
      box: { x: 0, z: halfL + 0.04, w: W + 0.04, d: 0.14 },
      h: 0.18,
      y: 0.3,
      color: PALETTE.chromeGrey,
      roughness: R.metal,
      metalness: 0.25,
      flat: true,
    },
    {
      box: { x: 0, z: -halfL - 0.04, w: W + 0.04, d: 0.14 },
      h: 0.18,
      y: 0.3,
      color: PALETTE.chromeGrey,
      roughness: R.metal,
      metalness: 0.25,
      flat: true,
    },
    {
      box: { x: 0, z: halfL + 0.01, w: W - 0.56, d: 0.06 },
      h: 0.26,
      y: 0.54,
      color: PALETTE.grilleDark,
      roughness: R.trim,
      flat: true,
    },
    // Headlights & taillights
    ...[-1, 1].flatMap((side): readonly Prop[] => [
      {
        box: { x: side * (W / 2 - 0.2), z: halfL + 0.02, w: 0.22, d: 0.05 },
        h: 0.16,
        y: 0.6,
        color: PALETTE.headlight,
        roughness: R.glass,
        glow: true,
        flat: true,
      },
      {
        box: { x: side * (W / 2 - 0.22), z: -halfL - 0.01, w: 0.24, d: 0.05 },
        h: 0.14,
        y: 0.58,
        color: PALETTE.taillight,
        roughness: R.glass,
        flat: true,
      },
    ]),
    // Roof beacon: single 1967 gumball dome (Fairbanks PD) or lightbar cross-rail (Trooper cruiser)
    ...(opts.beacon === 'bar'
      ? [
          {
            box: { x: 0, z: -0.2, w: 1.15, d: 0.16 },
            h: 0.08,
            y: 1.64,
            color: PALETTE.chromeGrey,
            roughness: R.metal,
            metalness: 0.25,
            flat: true,
          },
        ]
      : [
          {
            box: { x: 0, z: -0.22, w: 0.24, d: 0.24 },
            h: 0.06,
            y: 1.64,
            color: PALETTE.chromeGrey,
            roughness: R.metal,
            metalness: 0.25,
            shape: 'cylinder' as const,
            flat: true,
          },
          {
            box: { x: 0, z: -0.22, w: 0.22, d: 0.22 },
            h: 0.2,
            y: 1.7,
            color: PALETTE.beaconRed,
            roughness: R.glass,
            shape: 'cylinder' as const,
            glow: true,
          },
        ]),
    // Rear-quarter whip antenna
    {
      box: { x: -(W / 2 - 0.14), z: -halfL + 0.35, w: 0.03, d: 0.03 },
      h: 1.25,
      y: 1.0,
      color: PALETTE.chromeGrey,
      roughness: R.metal,
      shape: 'cylinder',
      flat: true,
    },
    ...(opts.exhaust
      ? [
          {
            box: { x: -0.5, z: -halfL - 0.2, w: 0.22, d: 0.22 },
            h: 0.22,
            y: 0.22,
            color: PALETTE.exhaust,
            shape: 'cylinder' as const,
            roughness: R.exhaust,
            flat: true,
          },
        ]
      : []),
  ]
}

// --- 1967 Borrowed Richardson Highway pickup truck -------------------------------------------------------------------

// 1960s American pickup truck in canonical local coordinates (+z forward, +x port, ground y = 0).
// Open bed with side walls & rails, distinct cab with pillars and thin rear window glass (keeping over-cab cameras clear).
export const highwayPickup = (length = 5.2, width = 1.9): readonly Prop[] => {
  const halfL = length / 2
  const wheelZ = length * 0.31
  const wheelX = width / 2 - 0.14

  return [
    // Chassis frame / lower sills
    {
      box: { x: 0, z: 0, w: width - 0.12, d: length - 0.2 },
      h: 0.24,
      y: 0.36,
      color: PALETTE.wheelWell,
      roughness: R.rubber,
    },
    // Front hood & front fenders
    {
      box: { x: 0, z: 1.88, w: width - 0.06, d: 1.42 },
      h: 0.62,
      y: 0.56,
      color: PALETTE.pickupGreen,
      roughness: R.paint,
    },
    // Lower cab doors (leaves interior upper cabin open around driver seat)
    {
      box: { x: 0, z: 0.64, w: width - 0.06, d: 1.24 },
      h: 0.64,
      y: 0.56,
      color: PALETTE.pickupGreen,
      roughness: R.paint,
    },
    // Cab roof panel
    {
      box: { x: 0, z: 0.56, w: width - 0.2, d: 1.28 },
      h: 0.12,
      y: 1.86,
      color: PALETTE.pickupGreen,
      roughness: R.paint,
    },
    // Cab A-pillars & B-pillars
    ...[-1, 1].flatMap((side): readonly Prop[] => [
      {
        box: { x: side * (width / 2 - 0.14), z: 1.12, w: 0.08, d: 0.09 },
        h: 0.72,
        y: 1.18,
        color: PALETTE.pickupGreen,
        roughness: R.paint,
        flat: true,
        rot: [-14, 0, 0],
      },
      {
        box: { x: side * (width / 2 - 0.14), z: 0.04, w: 0.09, d: 0.14 },
        h: 0.7,
        y: 1.18,
        color: PALETTE.pickupGreen,
        roughness: R.paint,
        flat: true,
      },
      // Side mirrors
      {
        box: { x: side * (width / 2 + 0.1), z: 1.05, w: 0.14, d: 0.06 },
        h: 0.18,
        y: 1.24,
        color: PALETTE.chromeGrey,
        roughness: R.metal,
        flat: true,
      },
    ]),
    // Raked front windshield & thin rear window glass (no opaque slab blocking over-cab view)
    {
      box: { x: 0, z: 1.2, w: width - 0.34, d: 0.05 },
      h: 0.66,
      y: 1.2,
      color: PALETTE.glass,
      roughness: R.glass,
      flat: true,
      rot: [-18, 0, 0],
    },
    {
      box: { x: 0, z: 0.0, w: width - 0.42, d: 0.04 },
      h: 0.48,
      y: 1.3,
      color: PALETTE.glass,
      roughness: R.glass,
      flat: true,
    },
    // Open pickup bed: floor, left/right side walls, side rails, tailgate
    {
      box: { x: 0, z: -1.28, w: width - 0.16, d: 2.52 },
      h: 0.12,
      y: 0.56,
      color: PALETTE.pickupBed,
      roughness: R.trim,
    },
    ...[-1, 1].flatMap((side): readonly Prop[] => [
      {
        box: { x: side * (width / 2 - 0.1), z: -1.28, w: 0.16, d: 2.52 },
        h: 0.54,
        y: 0.64,
        color: PALETTE.pickupGreen,
        roughness: R.paint,
      },
      // Bed side rails
      {
        box: { x: side * (width / 2 - 0.1), z: -1.28, w: 0.07, d: 2.4 },
        h: 0.07,
        y: 1.22,
        color: PALETTE.chromeGrey,
        roughness: R.metal,
        flat: true,
      },
    ]),
    // Rear tailgate
    {
      box: { x: 0, z: -halfL + 0.08, w: width - 0.1, d: 0.12 },
      h: 0.54,
      y: 0.64,
      color: PALETTE.pickupGreen,
      roughness: R.paint,
    },
    // 4 rubber tires with hubcaps
    ...[-wheelZ, wheelZ].flatMap((z) => [-wheelX, wheelX].flatMap((x) => wheel(x, z, 0.78, 0.28))),
    // Chrome-grey bumpers & front radiator grille
    {
      box: { x: 0, z: halfL + 0.04, w: width + 0.04, d: 0.14 },
      h: 0.2,
      y: 0.36,
      color: PALETTE.chromeGrey,
      roughness: R.metal,
      metalness: 0.25,
      flat: true,
    },
    {
      box: { x: 0, z: -halfL - 0.04, w: width + 0.02, d: 0.14 },
      h: 0.18,
      y: 0.38,
      color: PALETTE.chromeGrey,
      roughness: R.metal,
      metalness: 0.25,
      flat: true,
    },
    {
      box: { x: 0, z: halfL - 0.01, w: width - 0.54, d: 0.06 },
      h: 0.34,
      y: 0.66,
      color: PALETTE.grilleDark,
      roughness: R.trim,
      flat: true,
    },
    // Headlights & taillights
    ...[-1, 1].flatMap((side): readonly Prop[] => [
      {
        box: { x: side * (width / 2 - 0.2), z: halfL + 0.01, w: 0.2, d: 0.05 },
        h: 0.2,
        y: 0.76,
        color: PALETTE.headlight,
        roughness: R.glass,
        glow: true,
        flat: true,
      },
      {
        box: { x: side * (width / 2 - 0.16), z: -halfL - 0.01, w: 0.14, d: 0.05 },
        h: 0.2,
        y: 0.74,
        color: PALETTE.taillight,
        roughness: R.glass,
        flat: true,
      },
    ]),
  ]
}
