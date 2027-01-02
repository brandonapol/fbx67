import type { SceneId, State } from '../../text-game/src/types.ts'
import { ICE_JAM_SCENES, iceJamStage, menu } from '../../text-game/src/story.ts'
import { iceJam as iceJamOutcome } from '../../text-game/src/logic.ts'
import type { Figure, Prop, PropLight, Space } from './levels.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, vec } from './world.ts'

export { ICE_JAM_SCENES }

// Act 4: Breakup — the river ice jam above Eli and Lucy's fish camp (#5).
//
// In May 1968 the river ice is groaning. On the route where Wade earned it (`iceJam(s) === 'stopped'`), Eli brings him
// in by boat at dawn through the floes and they find Major Dekker on the jam with a satchel of demolition charges
// signed out in Wade's name. Wade pursues him across the open black-water lead (jump the lead or cross by the anchored
// drift logs), confronts him against the frozen mud cutbank (shoulder charge or talk him down), and races to the
// burning safety fuse wedged under the biggest slab (pull the blasting cap, cut the fuse, or freeze until Eli yells).
// On the blown route (`iceJam(s) === 'blown'`), the jam has already gone up in the night and Wade watches from the
// bluff, too late.
//
// The game sends the scenes' own notes and reads their menus; nothing here copies scene prose or re-implements story
// gates. Local x east, z south: the river runs east-west, Eli's boat is moored at the south-west pan edge, the open
// black-water lead splits the jam along z = 2, the anchored drift logs bridge it on the east, the charges sit wedged
// under the big heaved slab on the north-west pan, and the steep frozen cutbank rises along the north rim.

export const isIceJamScene = (scene: SceneId): boolean => ICE_JAM_SCENES.includes(scene)

export const W = 44
export const D = 36

export const SPAWN = vec(-8, 10)

// Key landmarks across the breakup river jam.
export const BOAT_AT = vec(-11.5, 11.2)
export const ELI_BOAT = vec(-10.0, 10.2)
export const ELI_JAM = vec(-2.4, -3.0)
export const ELI_OVER = vec(0.4, -9.2)
export const MAJOR_START = vec(-1.0, -3.5)
export const MAJOR_BANK = vec(2.0, -10.8)
export const CHARGES_AT = vec(-5.0, -5.8)
export const FUSE_TIP: readonly [number, number, number] = [CHARGES_AT.x + 0.62, 0.36, CHARGES_AT.z + 1.06]

// Where Wade lands on the north pan after crossing the open lead, or when resuming directly into a later scene.
export const JUMP_LAND = vec(-2.0, -1.5)
export const LOGS_LAND = vec(8.5, -1.5)
export const BANK_ENTRY = vec(1.2, -7.5)
export const CHARGES_ENTRY = vec(-4.2, -3.2)

export const entryFor = (s: State): Readonly<{ at: Vec; facing: number }> => {
  const stage = iceJamStage(s)
  if (stage === 'chaseJump') return { at: JUMP_LAND, facing: Math.PI }
  if (stage === 'chaseLogs') return { at: LOGS_LAND, facing: -2.4 }
  if (stage === 'struggle' || stage === 'struggleDone' || stage === 'aftermath') return { at: BANK_ENTRY, facing: Math.PI }
  if (stage === 'defuse' || stage === 'defuseDone') return { at: CHARGES_ENTRY, facing: Math.PI }
  return { at: SPAWN, facing: SPAWN_FACING }
}

export const crossedLead = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stage === 'chaseJump' || stage === 'chaseLogs'
}

// Interactable spots staged across the ice jam.
export const JAM_SPOT: Interactable = { id: 'jam', x: -4.0, z: 7.0, r: 2.4, prompt: 'Spot the Major on the jam' }
export const SPAWN_FACING = angleTo(SPAWN, JAM_SPOT)
export const BLUFF_SPOT: Interactable = { id: 'bluff', x: -6.0, z: 9.0, r: 2.4, prompt: 'Look out over the river' }
export const LEAD_SPOT: Interactable = { id: 'lead', x: -2.0, z: 4.2, r: 2.2, prompt: 'Jump the open water', note: 'jump' }
export const LOGS_SPOT: Interactable = { id: 'logs', x: 8.5, z: 4.2, r: 2.2, prompt: 'Cross by the drift logs', note: 'logs' }
export const CUTBANK_SPOT: Interactable = { id: 'cutbank', x: 2.0, z: -9.0, r: 2.4, prompt: 'Close in on the Major' }
export const MAJOR_SPOT: Interactable = { id: 'major', x: 2.0, z: -9.0, r: 2.4, prompt: 'Confront Major Dekker' }
export const SHOULDER_SPOT: Interactable = { id: 'shoulderMajor', x: 2.0, z: -9.4, r: 2.2, prompt: 'Drive your good shoulder into him', note: 'shoulder' }
export const TALK_SPOT: Interactable = { id: 'talkMajor', x: 0.4, z: -8.6, r: 2.2, prompt: 'Talk him down — mention Florida', note: 'talk' }
export const SATCHEL_SPOT: Interactable = { id: 'satchel', x: 1.2, z: -9.2, r: 2.2, prompt: 'Take the satchel' }
export const CHARGES_SPOT: Interactable = { id: 'charges', x: -4.2, z: -4.8, r: 2.4, prompt: 'Check the lit charges' }
export const PULL_CAP_SPOT: Interactable = { id: 'pullCap', x: -4.6, z: -5.0, r: 2.0, prompt: 'Pin the charge and pull the brass cap', note: 'cap' }
export const CUT_FUSE_SPOT: Interactable = { id: 'cutFuse', x: -3.7, z: -4.2, r: 2.0, prompt: 'Cut the safety fuse with your knife', note: 'cut' }
export const FREEZE_SPOT: Interactable = { id: 'freezeFuse', x: -3.2, z: -5.4, r: 2.0, prompt: 'Freeze — stare at the crawling smoke', note: 'freeze' }
export const AFTERMATH_SPOT: Interactable = { id: 'aftermath', x: 1.4, z: -8.8, r: 2.4, prompt: 'Listen to the Major' }

const stopped = (s: State): boolean => iceJamOutcome(s) === 'stopped'

export const fuseLit = (s: State): boolean => iceJamStage(s) === 'defuse'

// Which spots are active at this story state. Each scene exposes only the spot(s) that advance it, so the chase
// places the jump crossing and the drift-log crossing in two different parts of the jam, and struggle/defuse unlock
// their physical choice spots once their setup cutscene finishes.
export const iceJamSpot = (s: State, id: string, staged?: string): boolean => {
  const stage = iceJamStage(s)
  if (stage === 'arrival') return stopped(s) ? id === JAM_SPOT.id : id === BLUFF_SPOT.id
  if (stage === 'chase') return id === LEAD_SPOT.id || id === LOGS_SPOT.id
  if (stage === 'chaseJump' || stage === 'chaseLogs') return id === CUTBANK_SPOT.id
  if (stage === 'struggle') {
    if (staged === 'a4_struggle_intro') return id === SHOULDER_SPOT.id || id === TALK_SPOT.id
    return id === MAJOR_SPOT.id
  }
  if (stage === 'struggleDone') return id === SATCHEL_SPOT.id
  if (stage === 'defuse') {
    if (staged === 'a4_defuse_intro') return id === PULL_CAP_SPOT.id || id === CUT_FUSE_SPOT.id || id === FREEZE_SPOT.id
    return id === CHARGES_SPOT.id
  }
  if (stage === 'defuseDone') return id === CHARGES_SPOT.id
  if (stage === 'aftermath') return id === AFTERMATH_SPOT.id
  return false
}

export type IceJamUse = Readonly<{ notes: readonly string[]; back?: string }>

const allNotes = (s: State): readonly string[] => menu(s).options.map((o) => o.note)

export const useIceJamSpot = (s: State, id: string): IceJamUse | undefined => {
  if (!iceJamSpot(s, id)) return undefined
  const stage = iceJamStage(s)
  if (stage === 'chase') {
    if (id === LEAD_SPOT.id) return { notes: ['jump'], back: 'Step back.' }
    if (id === LOGS_SPOT.id) return { notes: ['logs'], back: 'Step back.' }
  }
  // Confronting the Major and defusing the lit fuse allow no stepping back.
  if (stage === 'struggle' || stage === 'defuse') return { notes: allNotes(s) }
  return { notes: allNotes(s), back: 'Step back.' }
}

// --- Material specs, dressing data, and reduced-motion-aware visual state (iceJamView.ts). ---
// Every surface follows docs/art/README.md: matte/weathered breakup roughness >= 0.45 on ice, water, wood, mud and
// foliage (zero plastic sheen), bare metal only on the brass blasting cap, shadow floor >= 16, desaturated palette.

export type SurfaceSpec = Readonly<{
  color: string
  roughness: number
  metalness: number
  emissive?: string
}>

export const ICE_JAM_MATERIALS = {
  icePan: { color: '#c4cfd4', roughness: 0.52, metalness: 0 },
  pressureSlab: { color: '#b4c3ca', roughness: 0.56, metalness: 0 },
  meltwaterPuddle: { color: '#334043', roughness: 0.46, metalness: 0 },
  leadWater: { color: '#364345', roughness: 0.48, metalness: 0 },
  driftwood: { color: '#5f4d3b', roughness: 0.86, metalness: 0 },
  cutbank: { color: '#4d3e31', roughness: 0.9, metalness: 0 },
  foliage: { color: '#354330', roughness: 0.84, metalness: 0 },
  crate: { color: '#8a6d48', roughness: 0.82, metalness: 0 },
  dynamite: { color: '#8b3e30', roughness: 0.68, metalness: 0 },
  brassCap: { color: '#c4a24d', roughness: 0.36, metalness: 0.85 },
  safetyFuse: { color: '#d0c6b2', roughness: 0.8, metalness: 0 },
  ember: { color: '#e69852', roughness: 0.5, metalness: 0, emissive: '#e68c3a' },
} as const satisfies Readonly<Record<string, SurfaceSpec>>

export type TiltedSlab = Readonly<{
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  yaw: number
  pitch: number
  roll: number
  color: string
}>

export type MeltwaterPuddle = Readonly<{
  x: number
  y: number
  z: number
  w: number
  d: number
  yaw: number
  color: string
}>

export type CutbankSnag = Readonly<{
  x: number
  y: number
  z: number
  len: number
  radius: number
  yaw: number
  pitch: number
  roll: number
  color: string
  branches: number
}>

export type BankFlora = Readonly<{
  x: number
  y: number
  z: number
  h: number
  r: number
  kind: 'spruce' | 'willow'
  lean: number
  yaw: number
}>

export type FuseEmberState = Readonly<{
  active: boolean
  intensity: number
  scale: number
  smokeOffset: number
  color: string
}>

export type RiverDrift = Readonly<{
  u: number
  v: number
  ripple: number
}>

const EMBER_BASE_INTENSITY = 1.6

export const fuseEmber = (t: number, lit: boolean, reducedMotion: boolean): FuseEmberState => {
  if (!lit) return { active: false, intensity: 0, scale: 0, smokeOffset: 0, color: ICE_JAM_MATERIALS.ember.color }
  if (reducedMotion) return { active: true, intensity: EMBER_BASE_INTENSITY, scale: 1, smokeOffset: 0, color: ICE_JAM_MATERIALS.ember.color }
  const pulse = Math.sin(t * 11.3) * 0.55 + Math.sin(t * 23.7) * 0.45
  return {
    active: true,
    intensity: EMBER_BASE_INTENSITY + pulse * 0.42,
    scale: 1 + pulse * 0.16,
    smokeOffset: (t * 0.22) % 1,
    color: ICE_JAM_MATERIALS.ember.color,
  }
}

export const riverDrift = (t: number, reducedMotion: boolean): RiverDrift => {
  if (reducedMotion) return { u: 0, v: 0, ripple: 0 }
  return {
    u: (t * 0.18) % 1,
    v: Math.sin(t * 0.45) * 0.025,
    ripple: Math.sin(t * 2.2) * 0.5 + 0.5,
  }
}

const ice = '#c6d1d6'
const iceShade = '#b2c0c7'
const iceBright = '#d4dde2'
const iceRidge = '#a4b4bc'
const mud = '#4d3e31'
const mudLight = '#5f4d3c'
const spruce = '#354330'
const driftwood = '#5f4d3b'
const driftwoodPale = '#725d46'
const hull = '#6b5038'
const crate = ICE_JAM_MATERIALS.crate.color
const crateTrim = '#664e32'
const charge = ICE_JAM_MATERIALS.dynamite.color
const twine = '#3e352c'
const brass = ICE_JAM_MATERIALS.brassCap.color
const fuse = ICE_JAM_MATERIALS.safetyFuse.color
const snowBank = '#d4dce0'
const snowDrift = '#c6d0d6'
const willowStem = '#655442'
const willowBud = '#7b694f'

// Shipped PBR diffuse textures in game/public/textures/ (reused, zero new binary assets).
const PLANK_TEX = 'textures/plank-siding-albedo.webp'
const TIMBER_TEX = 'textures/log-cabin-timber-albedo.webp'
const CUTBANK_TEX = 'textures/flood-concrete-albedo.webp'
const DECK_WOOD_TEX = 'textures/wood-floor-albedo.webp'

// Subtle warm practical point light on the burning safety-fuse ember so the defusal focal point reads in the snow/ice.
export const EMBER_LIGHT: PropLight = {
  color: ICE_JAM_MATERIALS.ember.emissive,
  intensity: 1.4,
  range: 4.5,
  offsetY: 0.18,
}

// Jagged tilted pressure slabs piled around the big dynamite slab, cutbank toe, and channel margins.
export const TILTED_SLABS: readonly TiltedSlab[] = [
  // Leaning shelter slabs right behind and beside the dynamite crate, framing the charges.
  { x: -6.1, y: 0.34, z: -6.4, w: 2.6, h: 0.52, d: 2.1, yaw: 0.28, pitch: -0.34, roll: 0.22, color: iceBright },
  { x: -7.9, y: 0.28, z: -5.4, w: 2.1, h: 0.44, d: 1.7, yaw: -0.42, pitch: 0.26, roll: -0.3, color: iceShade },
  { x: -5.6, y: 0.26, z: -7.6, w: 2.3, h: 0.48, d: 1.6, yaw: 0.14, pitch: -0.42, roll: 0.12, color: ice },
  // Slabs shoved up against the frozen mud cutbank toe along the north rim.
  { x: -13.2, y: 0.32, z: -11.6, w: 3.1, h: 0.5, d: 2.0, yaw: 0.18, pitch: -0.38, roll: 0.15, color: iceBright },
  { x: -8.6, y: 0.36, z: -11.8, w: 2.8, h: 0.46, d: 1.9, yaw: -0.22, pitch: -0.44, roll: -0.14, color: ice },
  { x: -3.2, y: 0.3, z: -12.1, w: 2.5, h: 0.42, d: 1.7, yaw: 0.12, pitch: -0.36, roll: 0.18, color: iceShade },
  { x: 6.4, y: 0.34, z: -11.9, w: 2.9, h: 0.48, d: 1.9, yaw: -0.18, pitch: -0.4, roll: -0.16, color: iceBright },
  { x: 11.4, y: 0.36, z: -11.4, w: 3.0, h: 0.5, d: 2.1, yaw: 0.24, pitch: -0.35, roll: 0.2, color: iceRidge },
  // Flanked floe slabs along the outer river margins and broken lead edges (clear of walk paths).
  { x: -15.0, y: 0.26, z: -0.6, w: 2.7, h: 0.44, d: 2.2, yaw: 0.35, pitch: 0.22, roll: 0.32, color: iceRidge },
  { x: -13.6, y: 0.24, z: 4.8, w: 2.4, h: 0.4, d: 1.8, yaw: -0.3, pitch: -0.2, roll: 0.28, color: iceShade },
  { x: 14.2, y: 0.28, z: -2.4, w: 2.8, h: 0.46, d: 2.2, yaw: -0.26, pitch: 0.24, roll: -0.34, color: iceRidge },
  { x: 13.4, y: 0.24, z: 4.4, w: 2.4, h: 0.4, d: 1.9, yaw: 0.32, pitch: -0.22, roll: -0.26, color: ice },
  { x: 3.6, y: 0.18, z: 3.35, w: 1.9, h: 0.3, d: 1.1, yaw: 0.16, pitch: 0.14, roll: -0.12, color: iceBright },
  { x: -6.8, y: 0.18, z: 0.65, w: 2.1, h: 0.32, d: 1.2, yaw: -0.2, pitch: -0.16, roll: 0.14, color: iceShade },
]

// Dark meltwater puddles pooling in depressions across the south and north breakup pans.
export const MELTWATER_PUDDLES: readonly MeltwaterPuddle[] = [
  { x: -6.6, y: 0.258, z: 7.4, w: 2.4, d: 1.5, yaw: 0.32, color: '#334043' },
  { x: -2.6, y: 0.258, z: 9.2, w: 1.9, d: 1.2, yaw: -0.45, color: '#384649' },
  { x: 4.8, y: 0.258, z: 6.8, w: 2.6, d: 1.6, yaw: 0.2, color: '#334043' },
  { x: 7.4, y: 0.258, z: 8.6, w: 1.7, d: 1.1, yaw: -0.28, color: '#3b484a' },
  { x: -0.6, y: 0.288, z: -3.2, w: 2.8, d: 1.7, yaw: 0.18, color: '#334043' },
  { x: 4.2, y: 0.288, z: -5.4, w: 2.3, d: 1.5, yaw: -0.36, color: '#384649' },
  { x: -4.2, y: 0.288, z: -2.2, w: 1.8, d: 1.1, yaw: 0.52, color: '#3b484a' },
  { x: 9.2, y: 0.268, z: -4.0, w: 2.1, d: 1.4, yaw: -0.22, color: '#334043' },
  { x: -11.4, y: 0.248, z: -4.6, w: 2.2, d: 1.4, yaw: 0.4, color: '#384649' },
  { x: 0.4, y: 0.268, z: -9.6, w: 2.0, d: 1.1, yaw: -0.15, color: '#334043' },
]

// Weathered driftwood trunks, upturned root snags, and deadfall along the cutbank toe, lead, and pan margins.
export const CUTBANK_SNAGS: readonly CutbankSnag[] = [
  // Gnarled root snag wedged at the east drift-log jam.
  { x: 10.2, y: 0.34, z: 1.0, len: 3.4, radius: 0.22, yaw: 0.48, pitch: 0.18, roll: -0.14, color: driftwood, branches: 4 },
  // Low driftwood limb half-frozen on the south-west pan edge near Wade's approach.
  { x: -10.8, y: 0.28, z: 6.4, len: 2.8, radius: 0.12, yaw: 1.15, pitch: 0.06, roll: 0.08, color: driftwoodPale, branches: 2 },
  // Slumped deadfall and exposed root snags along the north mud cutbank toe.
  { x: -11.8, y: 0.42, z: -12.2, len: 3.8, radius: 0.18, yaw: 0.25, pitch: 0.22, roll: 0.12, color: driftwood, branches: 3 },
  { x: -4.8, y: 0.55, z: -12.3, len: 3.2, radius: 0.16, yaw: -0.35, pitch: 0.28, roll: -0.1, color: driftwoodPale, branches: 3 },
  { x: 5.2, y: 0.48, z: -12.4, len: 3.6, radius: 0.19, yaw: 0.42, pitch: 0.24, roll: 0.15, color: driftwood, branches: 4 },
  { x: 12.8, y: 0.4, z: -12.0, len: 3.4, radius: 0.17, yaw: -0.28, pitch: 0.2, roll: -0.12, color: driftwoodPale, branches: 3 },
]

// Frost-heaved spruce and bare/budding willow silhouettes along the north cutbank rim.
export const BANK_FLORA: readonly BankFlora[] = [
  { x: -19.5, y: 4.8, z: -15.3, h: 6.4, r: 1.35, kind: 'spruce', lean: 0.09, yaw: 0.4 },
  { x: -16.8, y: 4.8, z: -15.8, h: 5.6, r: 1.2, kind: 'spruce', lean: -0.11, yaw: 1.2 },
  { x: -14.2, y: 4.8, z: -14.9, h: 3.4, r: 1.15, kind: 'willow', lean: 0.14, yaw: 0.8 },
  { x: -11.4, y: 4.8, z: -15.5, h: 6.8, r: 1.4, kind: 'spruce', lean: 0.08, yaw: 2.1 },
  { x: -8.6, y: 4.8, z: -15.1, h: 3.8, r: 1.25, kind: 'willow', lean: -0.12, yaw: 0.3 },
  { x: -5.4, y: 4.8, z: -15.6, h: 5.9, r: 1.25, kind: 'spruce', lean: 0.12, yaw: 1.7 },
  { x: -2.2, y: 4.8, z: -15.0, h: 3.2, r: 1.1, kind: 'willow', lean: 0.16, yaw: 2.6 },
  { x: 1.8, y: 4.8, z: -15.5, h: 6.5, r: 1.35, kind: 'spruce', lean: -0.09, yaw: 0.9 },
  { x: 5.4, y: 4.8, z: -15.0, h: 3.6, r: 1.2, kind: 'willow', lean: -0.14, yaw: 1.9 },
  { x: 8.8, y: 4.8, z: -15.7, h: 7.0, r: 1.45, kind: 'spruce', lean: 0.1, yaw: 2.8 },
  { x: 12.2, y: 4.8, z: -15.1, h: 3.5, r: 1.15, kind: 'willow', lean: 0.13, yaw: 0.6 },
  { x: 15.4, y: 4.8, z: -15.5, h: 6.1, r: 1.3, kind: 'spruce', lean: -0.1, yaw: 1.5 },
  { x: 18.6, y: 4.8, z: -15.2, h: 5.4, r: 1.2, kind: 'spruce', lean: 0.11, yaw: 2.3 },
]

const pan = (x: number, z: number, w: number, d: number, color = ice, h = 0.25): Prop => ({
  box: { x, z, w, d },
  h,
  color,
  roughness: ICE_JAM_MATERIALS.icePan.roughness,
  deck: true,
  unseen: true,
})

const ridge = (x: number, z: number, w: number, d: number, h: number, color = iceRidge): Prop => ({
  box: { x, z, w, d },
  h,
  y: 0.25,
  color,
  roughness: ICE_JAM_MATERIALS.pressureSlab.roughness,
  solid: true,
  occludes: h >= 1.2,
  unseen: true,
})

const edges: readonly Prop[] = [
  { box: { x: 0, z: -D / 2 - 0.5, w: W + 2, d: 1 }, h: 0.01, color: '#000000', roughness: 0.9, solid: true },
  { box: { x: 0, z: D / 2 + 0.5, w: W + 2, d: 1 }, h: 0.01, color: '#000000', roughness: 0.9, solid: true },
  { box: { x: -W / 2 - 0.5, z: 0, w: 1, d: D + 2 }, h: 0.01, color: '#000000', roughness: 0.9, solid: true },
  { box: { x: W / 2 + 0.5, z: 0, w: 1, d: D + 2 }, h: 0.01, color: '#000000', roughness: 0.9, solid: true },
]

export const pieces: Readonly<Record<string, readonly Prop[]>> = {
  // The open black-water lead splitting the south landing pans from the main ice jam (drawn by iceJamView.ts).
  lead: [
    {
      box: { x: 0, z: 2.0, w: W, d: 2.4 },
      h: 0.02,
      color: ICE_JAM_MATERIALS.leadWater.color,
      roughness: ICE_JAM_MATERIALS.leadWater.roughness,
      flat: true,
      unseen: true,
    },
  ],
  // South landing ice pans where Eli brings the boat in.
  southPans: [
    pan(-6.0, 8.2, 13.0, 7.6, ice),
    pan(5.5, 7.6, 11.5, 6.8, iceShade),
    pan(-1.5, 4.4, 7.0, 2.2, iceBright),
    pan(8.5, 4.4, 5.2, 2.2, ice),
  ],
  // Anchored drift logs frozen into the east side of the jam, bridging the open lead.
  driftLogs: [
    { box: { x: 8.2, z: 2.0, w: 0.45, d: 6.4 }, h: 0.3, color: driftwood, texture: TIMBER_TEX, tile: [1, 3], roughness: ICE_JAM_MATERIALS.driftwood.roughness, deck: true, unseen: true },
    { box: { x: 8.9, z: 1.8, w: 0.42, d: 6.0 }, h: 0.28, color: driftwoodPale, texture: TIMBER_TEX, tile: [1, 3], roughness: ICE_JAM_MATERIALS.driftwood.roughness, deck: true, unseen: true },
    { box: { x: 9.6, z: 2.3, w: 0.38, d: 5.4 }, h: 0.26, color: driftwood, texture: TIMBER_TEX, tile: [1, 3], roughness: ICE_JAM_MATERIALS.driftwood.roughness, deck: true, unseen: true },
    { box: { x: 10.6, z: 1.4, w: 0.5, d: 4.0 }, h: 0.42, color: driftwoodPale, texture: TIMBER_TEX, tile: [1, 2], roughness: ICE_JAM_MATERIALS.driftwood.roughness, unseen: true },
  ],
  // Main jam ice pans on the north side of the lead, reaching the frozen cutbank.
  northPans: [
    pan(-1.5, -4.5, 16.0, 10.2, iceBright, 0.28),
    pan(8.5, -4.8, 9.0, 9.6, ice, 0.26),
    pan(-12.5, -4.2, 7.0, 8.4, iceShade, 0.24),
    pan(1.5, -10.4, 14.0, 3.6, ice, 0.26),
  ],
  // Heaved-up slabs and pressure ridges framing the jam without blocking the chase paths.
  heavedSlabs: [
    // The biggest slab on the jam, sheltering the dynamite charges wedged beneath its east face.
    ridge(-6.6, -6.6, 3.0, 2.2, 1.9, iceBright),
    ridge(-7.6, -6.2, 1.8, 2.8, 1.2, iceShade),
    // Outer pressure ridges along the west and east margins of the river channel.
    ridge(-15.5, -2.5, 2.8, 4.2, 1.6, iceRidge),
    ridge(-14.0, 6.5, 2.4, 3.6, 1.1, iceShade),
    ridge(14.5, -5.0, 3.2, 4.6, 1.7, iceRidge),
    ridge(13.5, 6.0, 2.6, 3.4, 1.2, iceRidge),
    ridge(-10.5, -10.2, 3.2, 1.8, 1.4, iceBright),
    ridge(11.0, -10.5, 2.8, 2.0, 1.3, iceShade),
  ],
  // Layered jagged pressure-ridge ice slabs catching spring sky specular (roughness 0.46–0.58) along channel flanks.
  pressureSlabs: [
    // Sheltering shards angled behind the main dynamite slab (clear of all defusal spots and cameras).
    { box: { x: -7.5, z: -7.8, w: 2.1, d: 1.5 }, h: 0.42, y: 0.34, color: iceBright, roughness: 0.46, metalness: 0, rot: [-18, 22, 12] },
    { box: { x: -8.6, z: -6.9, w: 1.8, d: 1.4 }, h: 0.38, y: 0.3, color: ice, roughness: 0.5, metalness: 0, rot: [14, -26, -16] },
    // West channel margin pressure-ridge shards.
    { box: { x: -15.6, z: -4.4, w: 2.4, d: 1.8 }, h: 0.46, y: 0.32, color: iceRidge, roughness: 0.54, metalness: 0, rot: [16, 18, 20] },
    { box: { x: -14.8, z: 3.1, w: 2.0, d: 1.4 }, h: 0.36, y: 0.28, color: iceBright, roughness: 0.48, metalness: 0, rot: [-14, -20, 15] },
    { box: { x: -14.6, z: 7.8, w: 2.2, d: 1.6 }, h: 0.4, y: 0.3, color: iceShade, roughness: 0.56, metalness: 0, rot: [12, 24, -14] },
    // East channel margin pressure-ridge shards (east of drift-log crossing).
    { box: { x: 14.8, z: -7.2, w: 2.4, d: 1.7 }, h: 0.46, y: 0.32, color: iceBright, roughness: 0.48, metalness: 0, rot: [-16, -18, -18] },
    { box: { x: 15.2, z: -1.8, w: 2.1, d: 1.5 }, h: 0.42, y: 0.3, color: iceRidge, roughness: 0.58, metalness: 0, rot: [15, 22, -20] },
    { box: { x: 14.2, z: 5.8, w: 2.0, d: 1.5 }, h: 0.38, y: 0.28, color: ice, roughness: 0.52, metalness: 0, rot: [-12, 16, 14] },
    // North cutbank toe ice-shove plates (clear of Major Dekker's struggle area).
    { box: { x: -11.4, z: -11.3, w: 2.5, d: 1.4 }, h: 0.38, y: 0.3, color: iceBright, roughness: 0.46, metalness: 0, rot: [-22, 10, 8] },
    { box: { x: 10.6, z: -11.4, w: 2.4, d: 1.4 }, h: 0.38, y: 0.3, color: iceShade, roughness: 0.54, metalness: 0, rot: [-20, -12, -10] },
  ],
  // Weathered timber dock/bridge pilings and wedged driftwood log jam along the south-west landing and east channel.
  pilings: [
    // South-west mooring pilings and plank dock stub beside Eli's riverboat.
    { box: { x: -14.2, z: 11.9, w: 0.34, d: 0.34 }, h: 1.75, y: 0.02, color: driftwood, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [4, 0, -5] },
    { box: { x: -13.5, z: 10.1, w: 0.32, d: 0.32 }, h: 1.55, y: 0.02, color: driftwoodPale, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [-3, 0, 4] },
    { box: { x: -12.8, z: 12.6, w: 0.3, d: 0.3 }, h: 1.4, y: 0.02, color: driftwood, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [2, 0, -3] },
    { box: { x: -13.8, z: 11.1, w: 0.9, d: 2.2 }, h: 0.12, y: 0.46, color: hull, texture: PLANK_TEX, tile: [1, 2], roughness: 0.86, rot: [0, 8, -4] },
    // Sheared timber bridge/fish-camp pilings and jammed driftwood logs on the east channel flank (clear of LOGS_SPOT).
    { box: { x: 11.8, z: 1.2, w: 0.36, d: 0.36 }, h: 1.85, y: 0.02, color: driftwood, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [6, 0, 8] },
    { box: { x: 12.7, z: 2.7, w: 0.34, d: 0.34 }, h: 1.5, y: 0.02, color: driftwoodPale, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [-5, 0, 10] },
    { box: { x: 13.6, z: 1.5, w: 0.32, d: 0.32 }, h: 1.25, y: 0.02, color: driftwood, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [8, 0, -6] },
    { box: { x: 12.3, z: 2.0, w: 0.4, d: 4.4 }, h: 0.36, y: 0.24, color: driftwood, texture: TIMBER_TEX, tile: [1, 3], roughness: 0.86, rot: [8, -22, 5] },
    { box: { x: 13.1, z: 2.4, w: 0.36, d: 3.8 }, h: 0.32, y: 0.38, color: driftwoodPale, texture: TIMBER_TEX, tile: [1, 3], roughness: 0.86, rot: [-6, 18, -8] },
    { box: { x: 11.9, z: 3.3, w: 0.34, d: 3.2 }, h: 0.3, y: 0.2, color: driftwood, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.86, rot: [4, -34, 6] },
  ],
  // Thawed rocky/muddy cutbank toe aprons (flat: true, non-coplanar above pan tops) and frost-heaved bank boulders.
  thawedBank: [
    { box: { x: -15.5, z: -12.3, w: 9.0, d: 1.4 }, h: 0.025, y: 0.295, color: mud, texture: CUTBANK_TEX, tile: [4, 1], roughness: 0.9, flat: true },
    { box: { x: -5.5, z: -12.35, w: 9.5, d: 1.3 }, h: 0.025, y: 0.295, color: mudLight, texture: CUTBANK_TEX, tile: [4, 1], roughness: 0.9, flat: true },
    { box: { x: 6.5, z: -12.35, w: 9.5, d: 1.3 }, h: 0.025, y: 0.295, color: mud, texture: CUTBANK_TEX, tile: [4, 1], roughness: 0.9, flat: true },
    { box: { x: 16.0, z: -12.3, w: 8.5, d: 1.4 }, h: 0.025, y: 0.295, color: mudLight, texture: CUTBANK_TEX, tile: [4, 1], roughness: 0.9, flat: true },
    // Rocky thawed cutbank toe cobbles and slumped mud-bank outcrops (well clear of Major Dekker at x = 2).
    { box: { x: -14.6, z: -12.1, w: 1.5, d: 1.0 }, h: 0.58, y: 0.24, color: mudLight, texture: CUTBANK_TEX, tile: [1, 1], roughness: 0.88, rot: [6, 14, -5] },
    { box: { x: -9.4, z: -12.2, w: 1.3, d: 0.9 }, h: 0.5, y: 0.24, color: mud, texture: CUTBANK_TEX, tile: [1, 1], roughness: 0.9, rot: [-5, -18, 6] },
    { box: { x: -4.2, z: -12.25, w: 1.2, d: 0.85 }, h: 0.44, y: 0.24, color: mudLight, texture: CUTBANK_TEX, tile: [1, 1], roughness: 0.88, rot: [4, 12, -4] },
    { box: { x: 7.4, z: -12.2, w: 1.4, d: 0.95 }, h: 0.54, y: 0.24, color: mud, texture: CUTBANK_TEX, tile: [1, 1], roughness: 0.9, rot: [-6, 20, 5] },
    { box: { x: 13.8, z: -12.1, w: 1.6, d: 1.0 }, h: 0.6, y: 0.24, color: mudLight, texture: CUTBANK_TEX, tile: [1, 1], roughness: 0.88, rot: [5, -14, -6] },
  ],
  // Shore-line snowbanks and breakup spruce/willow verge along the outer cutbank rim and channel shoulders.
  shoreVerge: [
    // Thin spring-thawed snowdrift aprons on outer channel shoulders (non-coplanar with thawedBank y = 0.295).
    { box: { x: -16.2, z: 9.6, w: 4.8, d: 4.6 }, h: 0.03, y: 0.325, color: snowBank, roughness: 0.86, flat: true },
    { box: { x: 16.0, z: 9.0, w: 4.6, d: 4.4 }, h: 0.03, y: 0.325, color: snowDrift, roughness: 0.86, flat: true },
    // Mounded snowbanks clinging to the north cutbank crest.
    { box: { x: -13.5, z: -14.6, w: 9.2, d: 1.8 }, h: 0.42, y: 4.84, color: snowBank, roughness: 0.86, flat: true },
    { box: { x: 12.8, z: -14.6, w: 9.4, d: 1.8 }, h: 0.42, y: 4.84, color: snowDrift, roughness: 0.86, flat: true },
    // Breakup black spruce trunks & crowns along the north bluff rim (clear of BANK_FLORA's tiered spruce at (8.8, -15.7)).
    ...[-18.2, -8.4, 17.6].flatMap((x, i): readonly Prop[] => [
      { box: { x, z: -15.4, w: 0.28, d: 0.28 }, h: 1.6, y: 4.8, color: driftwood, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [0, 0, i % 2 ? 5 : -5] },
      { box: { x, z: -15.4, w: 2.3, d: 2.3 }, h: 4.6 + (i % 2) * 0.9, y: 5.5, color: spruce, roughness: 0.84, shape: 'cone', rot: [0, 0, i % 2 ? 4 : -4] },
    ]),
    // Spring willow & alder verge brush along the cutbank rim shoulders.
    ...[-13.2, 13.0].flatMap((x, i): readonly Prop[] => [
      { box: { x, z: -14.8, w: 0.16, d: 0.16 }, h: 2.4, y: 4.8, color: willowStem, texture: TIMBER_TEX, tile: [1, 2], roughness: 0.88, shape: 'cylinder', rot: [8, 0, i % 2 ? -10 : 10] },
      { box: { x: x + 0.35, z: -14.7, w: 1.3, d: 1.1 }, h: 1.3, y: 6.1, color: willowBud, roughness: 0.86, shape: 'cone', rot: [6, 15, i % 2 ? -8 : 8] },
    ]),
  ],
  // Eli's wooden riverboat, nosed against the south-west ice edge with its outboard tilted up.
  boat: [
    { box: { x: BOAT_AT.x, z: BOAT_AT.z, w: 4.8, d: 1.7 }, h: 0.65, color: hull, texture: PLANK_TEX, tile: [2, 1], roughness: 0.82, solid: true },
    { box: { x: BOAT_AT.x - 0.8, z: BOAT_AT.z, w: 0.35, d: 1.5 }, h: 0.12, y: 0.52, color: '#4c3826', texture: DECK_WOOD_TEX, tile: [1, 1], roughness: 0.84 },
    { box: { x: BOAT_AT.x + 0.7, z: BOAT_AT.z, w: 0.35, d: 1.5 }, h: 0.12, y: 0.52, color: '#4c3826', texture: DECK_WOOD_TEX, tile: [1, 1], roughness: 0.84 },
    { box: { x: BOAT_AT.x - 2.45, z: BOAT_AT.z, w: 0.4, d: 0.45 }, h: 0.75, y: 0.25, color: '#383b3e', roughness: 0.52, metalness: 0.35, solid: true },
  ],
  // Dynamite crate with wood cleats, bundled waxed-paper sticks, brass blasting cap, and trailing safety fuse.
  charges: [
    // Rough-sawn wooden dynamite crate and end cleats.
    { box: { x: CHARGES_AT.x, z: CHARGES_AT.z, w: 0.74, d: 0.5 }, h: 0.42, y: 0.28, color: crate, texture: PLANK_TEX, tile: [1, 1], roughness: ICE_JAM_MATERIALS.crate.roughness, metalness: 0 },
    { box: { x: CHARGES_AT.x - 0.35, z: CHARGES_AT.z, w: 0.06, d: 0.54 }, h: 0.44, y: 0.28, color: crateTrim, texture: PLANK_TEX, tile: [1, 1], roughness: 0.86, metalness: 0 },
    { box: { x: CHARGES_AT.x + 0.35, z: CHARGES_AT.z, w: 0.06, d: 0.54 }, h: 0.44, y: 0.28, color: crateTrim, texture: PLANK_TEX, tile: [1, 1], roughness: 0.86, metalness: 0 },
    { box: { x: CHARGES_AT.x, z: CHARGES_AT.z, w: 0.78, d: 0.54 }, h: 0.06, y: 0.68, color: crateTrim, texture: PLANK_TEX, tile: [1, 1], roughness: 0.84, metalness: 0 },
    // Three bundled red-brown dynamite sticks lashed beside the crate.
    { box: { x: CHARGES_AT.x + 0.14, z: CHARGES_AT.z + 0.38, w: 0.38, d: 0.09 }, h: 0.09, y: 0.28, color: charge, roughness: ICE_JAM_MATERIALS.dynamite.roughness, metalness: 0 },
    { box: { x: CHARGES_AT.x + 0.14, z: CHARGES_AT.z + 0.48, w: 0.38, d: 0.09 }, h: 0.09, y: 0.28, color: charge, roughness: ICE_JAM_MATERIALS.dynamite.roughness, metalness: 0 },
    { box: { x: CHARGES_AT.x + 0.14, z: CHARGES_AT.z + 0.43, w: 0.38, d: 0.09 }, h: 0.09, y: 0.37, color: charge, roughness: ICE_JAM_MATERIALS.dynamite.roughness, metalness: 0 },
    { box: { x: CHARGES_AT.x + 0.14, z: CHARGES_AT.z + 0.43, w: 0.06, d: 0.21 }, h: 0.2, y: 0.28, color: twine, roughness: 0.9, metalness: 0 },
    // Brass blasting cap crimped into the end of the top stick.
    { box: { x: CHARGES_AT.x + 0.35, z: CHARGES_AT.z + 0.43, w: 0.09, d: 0.09 }, h: 0.09, y: 0.39, color: brass, roughness: ICE_JAM_MATERIALS.brassCap.roughness, metalness: ICE_JAM_MATERIALS.brassCap.metalness, shape: 'cylinder' },
    // Safety fuse snaking out from the blasting cap across the ice pan toward Wade.
    { box: { x: CHARGES_AT.x + 0.46, z: CHARGES_AT.z + 0.56, w: 0.06, d: 0.34 }, h: 0.045, y: 0.29, color: fuse, roughness: ICE_JAM_MATERIALS.safetyFuse.roughness, metalness: 0 },
    { box: { x: CHARGES_AT.x + 0.56, z: CHARGES_AT.z + 0.82, w: 0.06, d: 0.36 }, h: 0.045, y: 0.29, color: fuse, roughness: ICE_JAM_MATERIALS.safetyFuse.roughness, metalness: 0 },
    { box: { x: CHARGES_AT.x + 0.62, z: CHARGES_AT.z + 1.0, w: 0.06, d: 0.22 }, h: 0.045, y: 0.29, color: fuse, roughness: ICE_JAM_MATERIALS.safetyFuse.roughness, metalness: 0 },
    // Burning fuse ember (with warm practical PropLight) and rising smoke wisp (animated in iceJamView.ts while `fuseLit`).
    { box: { x: FUSE_TIP[0], z: FUSE_TIP[2], w: 0.14, d: 0.14 }, h: 0.14, y: 0.31, color: ICE_JAM_MATERIALS.ember.color, roughness: ICE_JAM_MATERIALS.ember.roughness, glow: true, light: EMBER_LIGHT, while: 'fuseLit', unseen: true },
    { box: { x: FUSE_TIP[0], z: FUSE_TIP[2], w: 0.18, d: 0.18 }, h: 0.9, y: 0.48, color: '#9ea6aa', roughness: 0.9, shape: 'cylinder', while: 'fuseLit', unseen: true },
  ],
  // Steep frozen mud cutbank along the north edge of the river, topped with spring snow patches and black spruce.
  cutbank: [
    { box: { x: 0, z: -14.2, w: W, d: 3.4 }, h: 4.8, color: mud, texture: CUTBANK_TEX, tile: [8, 2], roughness: ICE_JAM_MATERIALS.cutbank.roughness, solid: true, occludes: true, unseen: true },
    { box: { x: -4, z: -12.6, w: 18, d: 1.0 }, h: 2.2, color: mudLight, texture: CUTBANK_TEX, tile: [4, 1], roughness: ICE_JAM_MATERIALS.cutbank.roughness, solid: true, unseen: true },
    { box: { x: 10, z: -12.7, w: 14, d: 1.1 }, h: 2.5, color: mudLight, texture: CUTBANK_TEX, tile: [4, 1], roughness: ICE_JAM_MATERIALS.cutbank.roughness, solid: true, unseen: true },
    { box: { x: 0, z: -14.8, w: W, d: 2.0 }, h: 0.35, y: 4.8, color: '#cfd5d8', roughness: 0.86, unseen: true },
    // Spruce along the bluff rim (rendered as frost-heaved spruce/willow silhouettes in iceJamView.ts).
    ...[-17, -11, -5, 2, 9, 15].map(
      (x, i): Prop => ({
        box: { x, z: -15.4, w: 2.6, d: 2.6 },
        h: 5.2 + (i % 3) * 1.1,
        y: 4.8,
        color: spruce,
        roughness: ICE_JAM_MATERIALS.foliage.roughness,
        shape: 'cone',
        unseen: true,
      }),
    ),
  ],
}

export const props: readonly Prop[] = [...edges, ...Object.values(pieces).flat()]

const eliLook = { cast: 'eli', height: 1.76 } as const
const majorLook = { cast: 'dekker', height: 1.84 } as const

const atBoat = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'arrival' || stage === 'chase')
}
const onJam = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'chaseJump' || stage === 'chaseLogs' || stage === 'struggle' || stage === 'struggleDone' || stage === 'defuse' || stage === 'defuseDone')
}
const majorStanding = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'chaseJump' || stage === 'chaseLogs' || stage === 'struggle')
}
const majorSeated = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'struggleDone' || stage === 'defuse' || stage === 'defuseDone' || stage === 'aftermath')
}

export const figures: readonly Figure[] = [
  { id: 'eli_boat', ...eliLook, at: ELI_BOAT, facing: Math.PI, activity: 'stand', when: atBoat },
  { id: 'eli_jam', ...eliLook, at: ELI_JAM, facing: Math.PI, activity: 'stand', when: onJam },
  { id: 'eli_aftermath', ...eliLook, at: ELI_OVER, facing: 1.0, activity: 'stand', when: (s) => stopped(s) && iceJamStage(s) === 'aftermath' },
  { id: 'major_start', ...majorLook, at: MAJOR_START, facing: Math.PI, activity: 'stand', when: atBoat },
  { id: 'major_bank', ...majorLook, at: MAJOR_BANK, facing: 0, activity: 'stand', when: majorStanding },
  { id: 'major_seated', ...majorLook, at: MAJOR_BANK, facing: 0, activity: 'sit', when: majorSeated },
]

export const iceJam: Space = {
  id: 'iceJam',
  act: 'Act 4: Breakup',
  scenes: ICE_JAM_SCENES,
  name: 'The Ice Jam',
  interior: false,
  size: { w: W, d: D },
  ground: '#3c494a',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props,
  figures,
  // `lead` before `logs` so the smoke plan's first-choice walk approaches the jump crossing first.
  spots: [
    JAM_SPOT,
    BLUFF_SPOT,
    LEAD_SPOT,
    LOGS_SPOT,
    CUTBANK_SPOT,
    MAJOR_SPOT,
    SHOULDER_SPOT,
    TALK_SPOT,
    SATCHEL_SPOT,
    CHARGES_SPOT,
    PULL_CAP_SPOT,
    CUT_FUSE_SPOT,
    FREEZE_SPOT,
    AFTERMATH_SPOT,
  ],
}
