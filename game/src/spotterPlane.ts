import type { State } from '../../text-game/src/types.ts'
import { nightSignal } from '../../text-game/src/logic.ts'
import { WRECK, heightAt } from './skiing.ts'
import type { Vec } from './world.ts'
import { angleTo, vec } from './world.ts'

// The bush spotter plane circling Lucy's stamped X during Wade's Act 3 ski search (issue #527,
// docs/acts/act3-missions.md section 3). Pure orbit math, reduced-motion steady glide pose,
// story gating, and low-poly high-wing silhouette data; skiView.ts builds and syncs the PlayCanvas entity.

// --- Story gating ----------------------------------------------------------------------------------------------------

// Visible only when Lucy stamped an X in the snow on the crash night (reads the story's own nightSignal query).
export const spotterVisible = (story: State): boolean => nightSignal(story) === 'stampX'

// --- Orbit geometry --------------------------------------------------------------------------------------------------

// Centered over the wreck clearing, high enough to read clearly above the spruce from both the ridge and the creek.
export const ORBIT_CENTER: Vec = WRECK
export const ORBIT_RADIUS = 36
export const ORBIT_CLEARANCE = 46
export const ORBIT_ALTITUDE = heightAt(WRECK) + ORBIT_CLEARANCE

// A slow, steady left-hand aviation pattern around the clearing: one full circle every 32 seconds, banked 20 degrees
// into the turn (negative Z roll drops the +X port wing).
export const ORBIT_PERIOD = 32
export const ORBIT_START = Math.PI / 2
export const ORBIT_BANK = -(20 * Math.PI) / 180

export type SpotterPose = Readonly<{ at: Vec; y: number; heading: number; bank: number }>

const poseAtAngle = (theta: number, bank: number): SpotterPose => {
  const x = ORBIT_CENTER.x + ORBIT_RADIUS * Math.cos(theta)
  const z = ORBIT_CENTER.z + ORBIT_RADIUS * Math.sin(theta)
  // Left-hand (counter-clockwise from above) tangent: d/dt of (cos(theta), sin(theta)) with dtheta/dt < 0.
  const heading = angleTo(vec(0, 0), vec(Math.sin(theta), -Math.cos(theta)))
  return { at: vec(x, z), y: ORBIT_ALTITUDE, heading, bank }
}

// Steady glide pose held when reduced-motion is enabled: broadside south of the clearing, wings level.
export const STEADY_GLIDE: SpotterPose = poseAtAngle(ORBIT_START, 0)

export const spotterPose = (t: number, reducedMotion = false): SpotterPose => {
  if (reducedMotion) return STEADY_GLIDE
  const theta = ORBIT_START - (2 * Math.PI * t) / ORBIT_PERIOD
  return poseAtAngle(theta, ORBIT_BANK)
}

// --- Low-poly 1960s Alaskan high-wing bush plane silhouette ----------------------------------------------------------

export type SpotterMaterialId = 'cream' | 'rust' | 'cowling' | 'windscreen' | 'strut' | 'propDisc'

export type SpotterMaterialSpec = Readonly<{
  hex: string
  roughness: number
  metalness: number
  opacity?: number
}>

// Muted cream-and-rust utility paint with matte roughness >= 0.45 and desaturated albedos (docs/art/README.md).
export const SPOTTER_MATERIALS: Readonly<Record<SpotterMaterialId, SpotterMaterialSpec>> = {
  cream: { hex: '#d4ccb8', roughness: 0.65, metalness: 0 },
  rust: { hex: '#8c4d3a', roughness: 0.62, metalness: 0 },
  cowling: { hex: '#464846', roughness: 0.55, metalness: 0 },
  windscreen: { hex: '#353c42', roughness: 0.45, metalness: 0 },
  strut: { hex: '#61635e', roughness: 0.58, metalness: 0 },
  propDisc: { hex: '#3a3c3b', roughness: 0.55, metalness: 0, opacity: 0.38 },
}

export type SpotterPart = Readonly<{
  id: string
  shape: 'box' | 'cylinder'
  material: SpotterMaterialId
  pos: readonly [number, number, number]
  size: readonly [number, number, number]
  rot?: readonly [number, number, number]
}>

// Local frame: +Z forward to the nose, +Y up, +X port (left wing). 14 primitives, zero markings or text.
export const SPOTTER_PARTS: readonly SpotterPart[] = [
  // Fuselage cabin, utility stripe, windscreen, and tapered rear tail boom.
  { id: 'cabin', shape: 'box', material: 'cream', pos: [0, 0, 0.3], size: [1.15, 1.25, 2.8] },
  { id: 'fuselageBand', shape: 'box', material: 'rust', pos: [0, -0.05, -0.4], size: [1.2, 0.22, 4.2] },
  { id: 'windscreen', shape: 'box', material: 'windscreen', pos: [0, 0.42, 1.45], size: [1.06, 0.48, 0.55] },
  { id: 'tailBoom', shape: 'box', material: 'cream', pos: [0, 0.12, -2.5], size: [0.65, 0.72, 2.9] },
  // Nose engine cowling and spinning propeller disc.
  { id: 'cowling', shape: 'box', material: 'cowling', pos: [0, -0.05, 2.15], size: [0.95, 0.9, 1.0] },
  { id: 'propDisc', shape: 'cylinder', material: 'propDisc', pos: [0, -0.02, 2.74], size: [1.9, 0.04, 1.9], rot: [90, 0, 0] },
  // High wing with rust-painted tips and twin diagonal lift struts.
  { id: 'highWing', shape: 'box', material: 'cream', pos: [0, 0.72, 0.55], size: [10.8, 0.16, 1.55] },
  { id: 'wingTipPort', shape: 'box', material: 'rust', pos: [4.95, 0.72, 0.55], size: [0.95, 0.18, 1.56] },
  { id: 'wingTipStarboard', shape: 'box', material: 'rust', pos: [-4.95, 0.72, 0.55], size: [0.95, 0.18, 1.56] },
  { id: 'strutPort', shape: 'box', material: 'strut', pos: [1.75, 0.15, 0.55], size: [2.6, 0.07, 0.09], rot: [0, 0, 24] },
  { id: 'strutStarboard', shape: 'box', material: 'strut', pos: [-1.75, 0.15, 0.55], size: [2.6, 0.07, 0.09], rot: [0, 0, -24] },
  // Tailplane stabilizer, vertical fin, and fin utility band.
  { id: 'stabilizer', shape: 'box', material: 'cream', pos: [0, 0.35, -3.7], size: [3.4, 0.09, 0.85] },
  { id: 'tailFin', shape: 'box', material: 'cream', pos: [0, 0.95, -3.65], size: [0.12, 1.35, 1.05] },
  { id: 'tailBand', shape: 'box', material: 'rust', pos: [0, 1.32, -3.65], size: [0.14, 0.28, 1.06] },
]
