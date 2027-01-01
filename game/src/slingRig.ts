import * as pc from 'playcanvas'
import type { Arms, Left, LeftPose, Limb } from './oneHandPose.ts'
import { SLUNG, leftPoses, pushAt, stepLeft } from './oneHandPose.ts'

// Puts Wade's one-handed poses (oneHandPose.ts) on his rig, and the sling and the cigarette with them. A pose is each
// bone's rotation in its parent, worked out once from the rig at rest, so the slung arm turns with his chest and never
// swings. The sling hangs on the chest bone and the cigarette on the left hand, so neither is placed again.

export type Pose = ReadonlyMap<string, pc.Quat>

const CHEST = 'Spine'
const CLOTH = '#b9ab8c'
const PAPER = '#ece6d8'

const boneOf = (rig: pc.GraphNode, name: string): pc.GraphNode => {
  const b = rig.findByName(name) as pc.GraphNode | null
  if (!b) throw new Error(`no bone ${name} on ${rig.name}`)
  return b
}

// The pose's rotations on a rig that stands at rest. A bone's +Y runs down its length.
export const poseOf = (rig: pc.GraphNode, limbs: readonly Limb[]): Pose => {
  const world = new Map<string, pc.Quat>()
  return new Map(
    limbs.map(({ bone, dir }) => {
      const b = boneOf(rig, bone)
      const parent = (world.get(b.parent?.name ?? '') ?? b.parent?.getRotation() ?? pc.Quat.IDENTITY).clone()
      const rest = parent.clone().mul(b.getLocalRotation())
      const to = dir && rig.getRotation().transformVector(new pc.Vec3(...dir)).normalize()
      const turned = to ? new pc.Quat().setFromDirections(rest.transformVector(pc.Vec3.UP), to).mul(rest) : rest
      world.set(bone, turned)
      return [bone, parent.invert().mul(turned)] as const
    }),
  )
}

export const applyPose = (rig: pc.GraphNode, pose: Pose, weight = 1): void =>
  pose.forEach((q, bone) => {
    const b = boneOf(rig, bone)
    b.setLocalRotation(weight >= 1 ? q : new pc.Quat().slerp(b.getLocalRotation(), q, weight))
  })

export type OneHanded = Readonly<{ slung: Pose; left: Readonly<Record<LeftPose, Pose>> }>

export const oneHandedOn = (rig: pc.GraphNode): OneHanded => ({
  slung: poseOf(rig, SLUNG),
  left: { knob: poseOf(rig, leftPoses.knob), push: poseOf(rig, leftPoses.push), smoke: poseOf(rig, leftPoses.smoke) },
})

// Over the clip's bones as they are this frame: the slung arm always, the left hand as far as it has got.
export const holdArms = (rig: pc.GraphNode, set: OneHanded, left: Left): void => {
  applyPose(rig, set.slung)
  if (left.weight <= 0 || left.act === 'free') return
  applyPose(rig, left.act === 'smoke' ? set.left.smoke : set.left.knob, left.weight)
  if (left.act === 'door') applyPose(rig, set.left.push, left.weight * pushAt(left.age))
}

// Where a bone is in Wade's own frame.
export const inFrame = (rig: pc.GraphNode, name: string): pc.Vec3 => rig.getWorldTransform().clone().invert().transformPoint(boneOf(rig, name).getPosition())

// Cloth as a ribbon: its two edges, row by row.
export type Ribbon = readonly (readonly [pc.Vec3, pc.Vec3])[]

type Point = readonly [number, number, number]

// The cradle's section round the forearm, front edge under to back edge: up and ahead of the bone.
const SECTION: readonly (readonly [number, number])[] = [[0.085, 0.06], [0.03, 0.085], [-0.03, 0.075], [-0.07, 0.03], [-0.065, -0.025], [0, -0.05], [0.05, -0.05]]

// From the cradle's front edge up across the chest, round behind the neck, and down between arm and chest to its back:
// each row's edges, from the neck joint. Fitted close to the collar/shoulder line on both summer and winter Wade.
const ROUND_NECK: readonly (readonly [Point, Point])[] = [
  [[-0.07, -0.12, 0.22], [0.07, -0.11, 0.22]],
  [[0.045, -0.045, 0.165], [0.105, -0.065, 0.155]],
  [[0.06, 0.005, 0.095], [0.115, -0.015, 0.085]],
  [[0.06, 0.032, 0.015], [0.11, 0.012, 0.005]],
  [[0.042, 0.025, -0.048], [0.058, -0.015, -0.068]],
  [[-0.042, 0.025, -0.048], [-0.058, -0.015, -0.068]],
  [[-0.06, 0.032, 0.015], [-0.11, 0.012, 0.005]],
  [[-0.06, 0.005, 0.095], [-0.115, -0.015, 0.085]],
  [[-0.045, -0.045, 0.165], [-0.105, -0.065, 0.155]],
  [[-0.07, -0.12, 0.205], [-0.145, -0.13, 0.2]],
  [[-0.08, -0.2, 0.2], [-0.165, -0.22, 0.19]],
]

// The sling in Wade's own frame, on a rig with the arm slung: the cradle the forearm lies in, and its ends round his neck.
export const slingOf = (rig: pc.GraphNode): readonly Ribbon[] => {
  const [elbow, wrist, neck] = ['RightForeArm', 'RightHand', 'neck'].map((b) => inFrame(rig, b))
  const heel = elbow.clone().lerp(elbow, wrist, -0.2)
  const off = (p: pc.Vec3, x: number, y: number, z: number): pc.Vec3 => p.clone().add(new pc.Vec3(x, y, z))
  const cradle = SECTION.map(([y, z]) => [off(heel, 0, y, z), off(wrist, 0, y, z)] as const)
  return [cradle, [cradle[0], ...ROUND_NECK.map(([a, b]) => [off(neck, ...a), off(neck, ...b)] as const)]]
}

const clothMesh = (device: pc.GraphicsDevice, ribbon: Ribbon): pc.Mesh => {
  const positions = ribbon.flatMap(([a, b]) => [a.x, a.y, a.z, b.x, b.y, b.z])
  const indices = ribbon.slice(1).flatMap((_, i) => [0, 1, 2, 1, 3, 2].map((k) => i * 2 + k))
  const mesh = new pc.Mesh(device)
  mesh.setPositions(positions)
  mesh.setNormals(pc.calculateNormals(positions, indices))
  mesh.setIndices(indices)
  mesh.update()
  return mesh
}

const clothMaterial = (): pc.StandardMaterial => {
  const m = new pc.StandardMaterial()
  m.diffuse = new pc.Color().fromString(CLOTH)
  m.gloss = 0.1
  m.cull = pc.CULLFACE_NONE
  m.twoSidedLighting = true
  m.update()
  return m
}

// The cigarette in his left hand, from the lips out, on a rig with that hand at his mouth.
const cigaretteOf = (rig: pc.GraphNode): readonly [pc.Vec3, pc.Vec3] => {
  const lips = inFrame(rig, 'LeftHand').add(new pc.Vec3(-0.1, 0.075, 0.03))
  return [lips, lips.clone().add(new pc.Vec3(-0.03, 0.01, 0.085))]
}

type Draw = (parent: pc.Entity, type: 'cylinder', hex: string, pos: readonly [number, number, number], size: readonly [number, number, number]) => pc.Entity

export type ArmsView = Readonly<{
  // Which arms he plays from here on, once a frame of the game.
  set: (arms: Arms | undefined, dt: number) => void
  // Puts them over the clip, every drawn frame after the clip has moved the bones, a paused one too.
  hold: () => void
  // Forgets where the left hand was, so a capture pose finds it already there.
  reset: () => void
}>

// On a cast member just spawned, before any clip has moved the bones.
export const createArms = (app: pc.AppBase, rig: pc.Entity, draw: Draw): ArmsView => {
  const poses = oneHandedOn(rig)
  applyPose(rig, poses.slung)
  applyPose(rig, poses.left.smoke)
  // A holder on a bone whose own space is Wade's frame as he stands now: what is drawn in it stays on the bone.
  const hang = (name: string, bone: string): pc.Entity => {
    const e = new pc.Entity(name)
    const b = boneOf(rig, bone)
    b.addChild(e)
    const m = b.getWorldTransform().clone().invert().mul(rig.getWorldTransform())
    e.setLocalPosition(m.getTranslation())
    e.setLocalRotation(new pc.Quat().setFromMat4(m))
    e.setLocalScale(m.getScale())
    e.enabled = false
    return e
  }
  const sling = hang('sling', CHEST)
  const cigarette = hang('cigarette', 'LeftHand')
  const cloth = clothMaterial()
  sling.addComponent('render', { castShadows: true, receiveShadows: true, meshInstances: slingOf(rig).map((r) => new pc.MeshInstance(clothMesh(app.graphicsDevice, r), cloth)) })
  const [lips, tip] = cigaretteOf(rig)
  const along = tip.clone().sub(lips)
  const mid = lips.clone().add(tip).mulScalar(0.5)
  draw(cigarette, 'cylinder', PAPER, [mid.x, mid.y, mid.z], [0.009, along.length(), 0.009]).setLocalRotation(new pc.Quat().setFromDirections(pc.Vec3.UP, along.normalize()))
  const state: { arms?: Arms; left?: Left } = {}
  return {
    set: (arms, dt) => {
      state.arms = arms
      state.left = arms && stepLeft(state.left, arms.left, dt)
      sling.enabled = arms !== undefined
      cigarette.enabled = arms?.cigarette === true
    },
    hold: () => {
      if (state.arms && state.left) holdArms(rig, poses, state.left)
    },
    reset: () => {
      state.left = undefined
    },
  }
}
