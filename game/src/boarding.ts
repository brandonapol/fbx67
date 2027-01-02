import type { Prop } from './levels.ts'

// Period 1967 PBR interior dressing for Owen's boarding house (`boarding`) and upstairs room (`room`) (#619).
// Imports levels.ts for types only so levels.ts can spread these arrays without a cycle (same pattern as silverPan.ts).
// Every material honors docs/art/README.md roughness floors (>= 0.35) and keeps cutscene sightlines and walkable
// paths completely unobstructed.

const WOOD_FLOOR = 'textures/wood-floor-albedo.webp'
const WAINSCOT_TEX = 'textures/plank-siding-albedo.webp'
const RIVERBOAT_TEX = 'textures/silver-pan-riverboat.webp'
const DREDGE_TEX = 'textures/silver-pan-dredge.webp'
const PLAT_TEX = 'textures/land-office-plat.webp'
const SURVEY_PHOTO_TEX = 'textures/land-office-survey-photo.webp'

const oak = '#5b3e28'
const darkOak = '#4a311e'
const chairRail = '#63462c'
const brass = '#b8913e'
const tungsten = '#ffbd7a'
const bulbGlow = '#ffe4b0'
const wainscotTint = '#b89f82'

const flat = (x: number, z: number, w: number, d: number, color: string, roughness: number, y = 0): Prop => ({
  box: { x, z, w, d },
  h: 0.02,
  ...(y ? { y } : {}),
  color,
  flat: true,
  roughness,
})

// Wainscot plank paneling + oak baseboard + chair-rail trim along an X-running wall at `z`.
const wainscotX = (z: number, x0: number, x1: number, h: number, faceDir: 1 | -1, withChairRail = true): readonly Prop[] => {
  const w = x1 - x0
  const x = (x0 + x1) / 2
  const zPanel = z + faceDir * 0.02
  const zTrim = z + faceDir * 0.04
  return [
    {
      box: { x, z: zPanel, w, d: 0.04 },
      h,
      color: wainscotTint,
      flat: true,
      texture: WAINSCOT_TEX,
      tile: [Math.max(1, Math.round(w / 2)), 1],
      roughness: 0.84,
    },
    { box: { x, z: zTrim, w, d: 0.04 }, h: 0.11, y: 0.02, color: darkOak, flat: true, roughness: 0.72 },
    ...(withChairRail ? [{ box: { x, z: zTrim, w, d: 0.05 }, h: 0.05, y: h, color: chairRail, flat: true, roughness: 0.68 }] : []),
  ]
}

// Wainscot plank paneling + oak baseboard + chair-rail trim along a Z-running wall at `x`.
const wainscotZ = (x: number, z0: number, z1: number, h: number, faceDir: 1 | -1, withChairRail = true): readonly Prop[] => {
  const d = z1 - z0
  const z = (z0 + z1) / 2
  const xPanel = x + faceDir * 0.02
  const xTrim = x + faceDir * 0.04
  return [
    {
      box: { x: xPanel, z, w: 0.04, d },
      h,
      color: wainscotTint,
      flat: true,
      texture: WAINSCOT_TEX,
      tile: [Math.max(1, Math.round(d / 2)), 1],
      roughness: 0.84,
    },
    { box: { x: xTrim, z, w: 0.04, d }, h: 0.11, y: 0.02, color: darkOak, flat: true, roughness: 0.72 },
    ...(withChairRail ? [{ box: { x: xTrim, z, w: 0.05, d }, h: 0.05, y: h, color: chairRail, flat: true, roughness: 0.68 }] : []),
  ]
}

// Framed print mounted proud of an X-running wall (`along: 'x'`) or Z-running wall (`along: 'z'`).
const framedPrint = (
  x: number,
  z: number,
  along: 'x' | 'z',
  faceDir: 1 | -1,
  span: number,
  height: number,
  y: number,
  texture: string,
): readonly Prop[] => {
  const pad = 0.06
  const frameBox =
    along === 'x'
      ? { x, z, w: span + pad, d: 0.03 }
      : { x, z, w: 0.03, d: span + pad }
  const artBox =
    along === 'x'
      ? { x, z: z + faceDir * 0.02, w: span, d: 0.02 }
      : { x: x + faceDir * 0.02, z, w: 0.02, d: span }
  return [
    { box: frameBox, h: height + pad, y: y - pad / 2, color: darkOak, flat: true, roughness: 0.7 },
    { box: artBox, h: height, y, color: '#ebe4d6', flat: true, texture, roughness: 0.66 },
  ]
}

// The stair rises south from its foot at the back of the hall (local z -0.5) to the landing over the front door,
// with PBR wood treads, a turned oak newel post, balusters, and a sloped handrail on its open west edge (x = 1.34).
const STEPS = 8
const TREAD_D = 7 / STEPS
const STEP_RISE = 0.35
const RAIL_X = 1.34
const RAIL_Z0 = -0.45
const RAIL_Z1 = 4.35
const RAIL_SLOPE = STEP_RISE / TREAD_D

export const boardingStair: readonly Prop[] = [
  ...Array.from({ length: STEPS }, (_, i): Prop => ({
    box: { x: 2.2, z: -0.5 + TREAD_D * (i + 0.5), w: 1.8, d: TREAD_D },
    h: STEP_RISE * (i + 1),
    color: '#9c7f62',
    solid: true,
    occludes: i > 3,
    texture: WOOD_FLOOR,
    tile: [2, 1],
    roughness: 0.78,
  })),
  // Turned oak newel post and cap at the foot of the stair.
  { box: { x: RAIL_X, z: RAIL_Z0, w: 0.11, d: 0.11 }, h: 1.12, color: darkOak, flat: true, roughness: 0.68 },
  { box: { x: RAIL_X, z: RAIL_Z0, w: 0.15, d: 0.15 }, h: 0.05, y: 1.12, color: oak, flat: true, roughness: 0.64 },
  // Balusters rising from treads 0..4 up to the sloped rail (kept below the 3.0 m ceiling).
  ...Array.from({ length: 5 }, (_, i): Prop => {
    const z = -0.5 + TREAD_D * (i + 0.5)
    const base = STEP_RISE * (i + 1)
    const top = 1.07 + RAIL_SLOPE * (z - RAIL_Z0)
    return {
      box: { x: RAIL_X, z, w: 0.04, d: 0.04 },
      h: Math.max(0.2, top - base),
      y: base,
      color: oak,
      flat: true,
      roughness: 0.72,
    }
  }),
  // Sloped oak handrail over the balusters.
  {
    box: { x: RAIL_X, z: (RAIL_Z0 + RAIL_Z1) / 2, w: 0.07, d: RAIL_Z1 - RAIL_Z0 },
    h: 0.06,
    y: 1.07 + RAIL_SLOPE * ((RAIL_Z1 - RAIL_Z0) / 2) - 0.03,
    pitch: Math.atan2(STEP_RISE, TREAD_D),
    color: darkOak,
    flat: true,
    roughness: 0.62,
  },
]

// Ground-floor boarding house PBR wood floor, wainscot paneling, woven rugs, coat rack & umbrella stand,
// framed Fairbanks riverboat & dredge prints, warm hanging hallway fixture, and parlor furnishings.
export const boardingDressing: readonly Prop[] = [
  // PBR wood plank floor across the entire ground floor.
  {
    ...flat(0, 0, 15.8, 13.8, '#c4ae92', 0.78),
    texture: WOOD_FLOOR,
    tile: [6, 5],
  },
  // Wainscot plank paneling with oak chair-rail and baseboard trim in the parlor and hallway (breaking cleanly around the parlor west window).
  ...wainscotZ(-7.88, -0.88, 0.94, 1.12, 1),
  ...wainscotZ(-7.88, 0.94, 2.26, 0.96, 1, false),
  ...wainscotZ(-7.88, 2.26, 6.88, 1.12, 1),
  ...wainscotX(-0.88, -7.88, -1.32, 1.12, 1),
  ...wainscotX(6.88, -7.88, -1.32, 1.12, -1),
  ...wainscotZ(-1.32, -0.88, 2.45, 1.12, -1),
  ...wainscotZ(-1.32, 4.55, 6.88, 1.12, -1),
  ...wainscotZ(-1.08, -0.88, 2.45, 1.12, 1),
  ...wainscotZ(-1.08, 4.55, 6.88, 1.12, 1),
  ...wainscotX(-6.88, -7.88, 1.08, 1.12, 1),
  ...wainscotZ(1.08, -6.88, -5.05, 1.12, -1),
  ...wainscotZ(1.08, -3.95, -2.05, 1.12, -1),
  // Woven hallway runner rug with gold-ochre woven border bands.
  flat(0, 2.5, 1.05, 8.4, '#7a342c', 0.92, 0.008),
  flat(-0.43, 2.5, 0.08, 8.2, '#b39562', 0.92, 0.011),
  flat(0.43, 2.5, 0.08, 8.2, '#b39562', 0.92, 0.011),
  // Mail table by the front door with letters on top, and the wall-mounted pay phone.
  { box: { x: -0.85, z: 5.4, w: 0.5, d: 0.9 }, h: 0.8, color: darkOak, solid: true, roughness: 0.72 },
  { box: { x: -0.82, z: 5.3, w: 0.24, d: 0.16 }, h: 0.03, y: 0.8, color: '#e6dec8', flat: true, roughness: 0.86 },
  { box: { x: -1.04, z: 6.1, w: 0.12, d: 0.24 }, h: 0.42, y: 1.25, color: '#242424', roughness: 0.46 },
  { box: { x: -1.0, z: 6.1, w: 0.16, d: 0.34 }, h: 0.04, y: 1.05, color: darkOak, roughness: 0.74 },
  // Wooden coat rack & brass-rimmed umbrella stand just inside the front door (east side of hall).
  { box: { x: 0.92, z: 5.95, w: 0.38, d: 0.38 }, h: 0.06, color: darkOak, shape: 'cylinder', flat: true, roughness: 0.74 },
  { box: { x: 0.92, z: 5.95, w: 0.07, d: 0.07 }, h: 1.72, y: 0.06, color: oak, shape: 'cylinder', flat: true, roughness: 0.7 },
  { box: { x: 0.92, z: 5.95, w: 0.36, d: 0.05 }, h: 0.05, y: 1.66, color: oak, flat: true, roughness: 0.7 },
  { box: { x: 0.92, z: 5.95, w: 0.05, d: 0.36 }, h: 0.05, y: 1.66, color: oak, flat: true, roughness: 0.7 },
  { box: { x: 0.86, z: 5.84, w: 0.26, d: 0.2 }, h: 0.88, y: 0.78, color: '#4c463e', flat: true, roughness: 0.9 },
  { box: { x: 0.92, z: 6.42, w: 0.28, d: 0.28 }, h: 0.52, color: darkOak, shape: 'cylinder', flat: true, roughness: 0.76 },
  { box: { x: 0.92, z: 6.42, w: 0.3, d: 0.3 }, h: 0.04, y: 0.48, color: brass, shape: 'cylinder', flat: true, roughness: 0.4, metalness: 0.6 },
  { box: { x: 0.9, z: 6.44, w: 0.04, d: 0.04 }, h: 0.74, y: 0.08, color: '#3b4a56', shape: 'cylinder', flat: true, roughness: 0.78 },
  // Framed Fairbanks riverboat & dredge prints in the hallway and parlor.
  ...framedPrint(-1.06, 0.9, 'z', 1, 0.72, 0.52, 1.56, RIVERBOAT_TEX),
  ...framedPrint(-4.6, -0.86, 'x', 1, 0.82, 0.58, 1.54, RIVERBOAT_TEX),
  ...framedPrint(-7.86, 5.0, 'z', 1, 0.76, 0.54, 1.56, DREDGE_TEX),
  // Warm hanging hallway fixture with brass drop rod and practical omni light.
  { box: { x: 0, z: 1.8, w: 0.16, d: 0.16 }, h: 0.04, y: 2.94, color: brass, shape: 'cylinder', flat: true, roughness: 0.4, metalness: 0.62 },
  { box: { x: 0, z: 1.8, w: 0.03, d: 0.03 }, h: 0.52, y: 2.42, color: brass, shape: 'cylinder', flat: true, roughness: 0.4, metalness: 0.62 },
  {
    box: { x: 0, z: 1.8, w: 0.28, d: 0.28 },
    h: 0.2,
    y: 2.24,
    color: bulbGlow,
    shape: 'cylinder',
    glow: true,
    roughness: 0.42,
    light: { color: tungsten, intensity: 1.05, range: 6.5, offsetY: -0.15 },
  },
  // The parlor: radio table & glowing dial, armchair, sofa, warm floor lamp with practical light, woven rug, window.
  { box: { x: -7.4, z: 3.4, w: 0.7, d: 0.5 }, h: 0.7, color: darkOak, solid: true, roughness: 0.72 },
  { box: { x: -7.4, z: 3.4, w: 0.55, d: 0.32 }, h: 0.32, y: 0.7, color: '#7a4e2c', roughness: 0.64 },
  { box: { x: -7.12, z: 3.4, w: 0.04, d: 0.2 }, h: 0.08, y: 0.85, color: '#ffc27a', glow: true },
  { box: { x: -5.2, z: 3.4, w: 0.8, d: 0.8 }, h: 0.9, color: '#6a4a5a', solid: true, roughness: 0.88 },
  { box: { x: -4.6, z: 6.4, w: 2.4, d: 0.8 }, h: 0.8, color: '#5a5048', solid: true, roughness: 0.88 },
  { box: { x: -7.4, z: 6.4, w: 0.36, d: 0.36 }, h: 0.06, color: brass, shape: 'cylinder', flat: true, roughness: 0.42, metalness: 0.55 },
  { box: { x: -7.4, z: 6.4, w: 0.07, d: 0.07 }, h: 1.34, y: 0.06, color: darkOak, shape: 'cylinder', roughness: 0.7 },
  {
    box: { x: -7.4, z: 6.4, w: 0.5, d: 0.5 },
    h: 0.35,
    y: 1.4,
    color: '#ffd090',
    shape: 'cone',
    glow: true,
    roughness: 0.78,
    light: { color: tungsten, intensity: 0.95, range: 6.0, offsetY: -0.1 },
  },
  flat(-4.4, 3.6, 3.4, 2.6, '#7c553b', 0.92, 0.008),
  flat(-4.4, 3.6, 2.9, 2.1, '#a8875b', 0.92, 0.011),
  // Parlor west window with wooden frame trim and warm midnight-sun glow (pane east face -7.83 clears wainscot -7.84 and trim -7.82).
  { box: { x: -7.85, z: 1.6, w: 0.04, d: 1.2 }, h: 1.0, y: 1.0, color: '#ffd9a0', glow: true },
  { box: { x: -7.84, z: 1.6, w: 0.1, d: 1.32 }, h: 0.06, y: 0.96, color: '#dfd6c2', flat: true, roughness: 0.78 },
  { box: { x: -7.84, z: 1.6, w: 0.1, d: 1.32 }, h: 0.06, y: 2.0, color: '#dfd6c2', flat: true, roughness: 0.78 },
]

// Upstairs room (`room`) PBR wood floor, wainscot paneling, braided rug, wooden headboard/footboard bedframe,
// nightstand, wooden dresser, framed Interior map & survey photo, brass desk lamp with practical light,
// wooden desk chair, and warm midnight-sun window frame & light spill.
export const roomDressing: readonly Prop[] = [
  // PBR wood plank floor.
  {
    ...flat(0, 0, 5.7, 5.7, '#c4ae92', 0.78),
    texture: WOOD_FLOOR,
    tile: [3, 3],
  },
  // Wainscot plank paneling with oak chair-rail and baseboard trim on all four walls (breaking at north window and south door).
  ...wainscotX(-2.83, -2.83, 0.03, 1.08, 1),
  ...wainscotX(-2.83, 0.03, 1.17, 0.96, 1, false),
  ...wainscotX(-2.83, 1.17, 2.83, 1.08, 1),
  ...wainscotZ(-2.83, -2.83, 2.83, 1.08, 1),
  ...wainscotZ(2.83, -2.83, 2.83, 1.08, -1),
  ...wainscotX(2.83, -2.83, -0.52, 1.08, -1),
  ...wainscotX(2.83, 0.52, 2.83, 1.08, -1),
  // Bedside braided rug.
  flat(-0.95, 0.4, 1.15, 1.85, '#8a5a3b', 0.92, 0.008),
  flat(-0.95, 0.4, 0.75, 1.4, '#b6986a', 0.92, 0.011),
  // Wooden headboard/footboard bedframe with wool blanket, turned-down sheet, and pillow.
  // Mattress top stays at y = 0.55 so August flood indoors satchel (highwater.ts) rests cleanly on top.
  { box: { x: -2.1, z: 0.4, w: 1.0, d: 2.0 }, h: 0.55, color: '#556878', solid: true, roughness: 0.92 },
  { box: { x: -2.1, z: -0.62, w: 1.06, d: 0.07 }, h: 1.04, color: oak, flat: true, roughness: 0.72 },
  { box: { x: -2.1, z: 1.42, w: 1.06, d: 0.07 }, h: 0.72, color: oak, flat: true, roughness: 0.72 },
  { box: { x: -1.58, z: 0.4, w: 0.05, d: 2.04 }, h: 0.16, y: 0.18, color: darkOak, flat: true, roughness: 0.72 },
  { box: { x: -2.1, z: -0.18, w: 0.98, d: 0.36 }, h: 0.03, y: 0.55, color: '#e6e0d0', flat: true, roughness: 0.9 },
  { box: { x: -2.1, z: 1.05, w: 1.02, d: 0.56 }, h: 0.04, y: 0.55, color: '#8b4a3a', flat: true, roughness: 0.92 },
  { box: { x: -2.1, z: -0.4, w: 0.72, d: 0.36 }, h: 0.14, y: 0.55, color: '#e6e0d0', roughness: 0.9 },
  // Nightstand beside the headboard (west wall) with brass drawer pull and bedside alarm clock.
  { box: { x: -2.42, z: -1.05, w: 0.52, d: 0.48 }, h: 0.56, color: oak, solid: true, roughness: 0.74 },
  { box: { x: -2.15, z: -1.05, w: 0.03, d: 0.08 }, h: 0.03, y: 0.42, color: brass, flat: true, roughness: 0.4, metalness: 0.6 },
  { box: { x: -2.44, z: -1.02, w: 0.11, d: 0.11 }, h: 0.12, y: 0.56, color: '#4a4e50', shape: 'cylinder', flat: true, roughness: 0.48, metalness: 0.4 },
  // Wooden dresser in the northwest corner (clear of maps & nightstand) with drawer pulls and wall mirror.
  { box: { x: -2.15, z: -2.45, w: 1.0, d: 0.54 }, h: 0.92, color: oak, solid: true, roughness: 0.72 },
  ...[0.24, 0.5, 0.76].map((y): Prop => ({
    box: { x: -2.15, z: -2.17, w: 0.18, d: 0.03 },
    h: 0.03,
    y,
    color: brass,
    flat: true,
    roughness: 0.4,
    metalness: 0.6,
  })),
  { box: { x: -2.15, z: -2.81, w: 0.72, d: 0.03 }, h: 0.68, y: 1.18, color: darkOak, flat: true, roughness: 0.7 },
  { box: { x: -2.15, z: -2.79, w: 0.62, d: 0.02 }, h: 0.58, y: 1.23, color: '#b0babd', flat: true, roughness: 0.36, metalness: 0.45 },
  // Letter-writing desk under the north window and wooden desk chair (non-solid so DESK_AT stays clear).
  { box: { x: 0.6, z: -2.45, w: 1.4, d: 0.7 }, h: 0.76, color: oak, solid: true, roughness: 0.68 },
  { box: { x: 0.6, z: -1.75, w: 0.46, d: 0.44 }, h: 0.04, y: 0.44, color: darkOak, roughness: 0.74 },
  ...([
    [0.4, -1.94],
    [0.8, -1.94],
    [0.4, -1.56],
    [0.8, -1.56],
  ] as const).map(([x, z]): Prop => ({
    box: { x, z, w: 0.05, d: 0.05 },
    h: 0.44,
    color: darkOak,
    flat: true,
    roughness: 0.76,
  })),
  { box: { x: 0.6, z: -1.55, w: 0.46, d: 0.05 }, h: 0.44, y: 0.48, color: oak, flat: true, roughness: 0.74 },
  // Brass banker's desk lamp with practical warm light pool beside the typewriter.
  { box: { x: 1.15, z: -2.55, w: 0.16, d: 0.16 }, h: 0.04, y: 0.76, color: brass, shape: 'cylinder', flat: true, roughness: 0.38, metalness: 0.65 },
  { box: { x: 1.15, z: -2.55, w: 0.03, d: 0.03 }, h: 0.28, y: 0.8, color: brass, shape: 'cylinder', flat: true, roughness: 0.38, metalness: 0.65 },
  { box: { x: 1.15, z: -2.55, w: 0.22, d: 0.22 }, h: 0.12, y: 1.06, color: '#3b5d44', shape: 'cone', flat: true, roughness: 0.46 },
  {
    box: { x: 1.15, z: -2.55, w: 0.1, d: 0.1 },
    h: 0.06,
    y: 1.02,
    color: bulbGlow,
    shape: 'cylinder',
    glow: true,
    roughness: 0.42,
    light: { color: '#ffbd72', intensity: 0.95, range: 4.5, offsetY: -0.05 },
  },
  // Framed Interior survey map (land-office-plat.webp) and aerial survey photo flanking the north window.
  ...framedPrint(-0.65, -2.81, 'x', 1, 0.82, 0.6, 1.24, PLAT_TEX),
  ...framedPrint(1.85, -2.81, 'x', 1, 0.7, 0.54, 1.28, SURVEY_PHOTO_TEX),
  // Warm midnight-sun north window frame, sill, mullions, curtains, and light spill.
  { box: { x: 0.6, z: -2.83, w: 1.0, d: 0.06 }, h: 1.1, y: 1.0, color: '#ffd99e', glow: true },
  { box: { x: 0.6, z: -2.79, w: 1.14, d: 0.1 }, h: 0.06, y: 0.96, color: '#dfd6c2', flat: true, roughness: 0.78 },
  { box: { x: 0.6, z: -2.79, w: 1.14, d: 0.08 }, h: 0.06, y: 2.08, color: '#dfd6c2', flat: true, roughness: 0.78 },
  { box: { x: 0.6, z: -2.78, w: 0.04, d: 0.04 }, h: 1.1, y: 1.0, color: '#dfd6c2', flat: true, roughness: 0.78 },
  { box: { x: 0.6, z: -2.78, w: 1.0, d: 0.04 }, h: 0.04, y: 1.54, color: '#dfd6c2', flat: true, roughness: 0.78 },
  { box: { x: 0.02, z: -2.77, w: 0.18, d: 0.06 }, h: 1.32, y: 0.9, color: '#dfd5bc', flat: true, roughness: 0.92 },
  { box: { x: 1.18, z: -2.77, w: 0.18, d: 0.06 }, h: 1.32, y: 0.9, color: '#dfd5bc', flat: true, roughness: 0.92 },
  {
    box: { x: 0.6, z: -2.05, w: 1.05, d: 1.3 },
    h: 1.45,
    y: 0.45,
    color: '#ffd99e',
    opacity: 0.055,
    additive: true,
    rot: [-22, 0, 0],
  },
  {
    ...flat(0.6, -1.35, 1.05, 1.35, '#ffd99e', 0.82, 0.012),
    opacity: 0.11,
    additive: true,
  },
  // Warm ceiling fixture with brass canopy and practical omni light.
  { box: { x: 0, z: 0, w: 0.16, d: 0.16 }, h: 0.04, y: 2.94, color: brass, shape: 'cylinder', flat: true, roughness: 0.4, metalness: 0.62 },
  { box: { x: 0, z: 0, w: 0.03, d: 0.03 }, h: 0.28, y: 2.66, color: brass, shape: 'cylinder', flat: true, roughness: 0.4, metalness: 0.62 },
  {
    box: { x: 0, z: 0, w: 0.24, d: 0.24 },
    h: 0.16,
    y: 2.52,
    color: bulbGlow,
    shape: 'cylinder',
    glow: true,
    roughness: 0.42,
    light: { color: tungsten, intensity: 0.75, range: 5.5, offsetY: -0.15 },
  },
]
