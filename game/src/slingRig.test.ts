import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import type { Node } from '@gltf-transform/core'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import * as pc from 'playcanvas'
import type { ClipId } from './cast.ts'
import { clipIds, clipUrl, modelUrl } from './cast.ts'
import type { Left } from './oneHandPose.ts'
import { SLUNG } from './oneHandPose.ts'
import { applyPose, holdArms, inFrame, oneHandedOn, slingOf } from './slingRig.ts'

// The one-handed poses on Wade's own rig and clips, read from the files the game ships: no canvas, only the bones.

await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const read = (url: string) => io.read(fileURLToPath(new URL(`../public${url}`, import.meta.url)))

const nodeOf = (n: Node): pc.GraphNode => {
  const g = new pc.GraphNode(n.getName())
  g.setLocalPosition(...n.getTranslation())
  g.setLocalRotation(...n.getRotation())
  g.setLocalScale(...n.getScale())
  n.listChildren().forEach((c) => g.addChild(nodeOf(c)))
  return g
}

const model = await read(modelUrl('/', 'wade'))
const rigAtRest = (): pc.GraphNode => {
  const rig = new pc.GraphNode('wade')
  model.getRoot().listScenes()[0]!.listChildren().forEach((n) => rig.addChild(nodeOf(n)))
  return rig
}

type Frames = Readonly<{ count: number; pose: (rig: pc.GraphNode, i: number) => void }>

const framesOf = async (clip: ClipId): Promise<Frames> => {
  const channels = (await read(clipUrl('/', 'wade', clip))).getRoot().listAnimations().flatMap((a) => a.listChannels())
  const count = channels[0]!.getSampler()!.getInput()!.getCount()
  const pose = (rig: pc.GraphNode, i: number): void =>
    channels.forEach((c) => {
      const b = rig.findByName(c.getTargetNode()!.getName())!
      const v = c.getSampler()!.getOutput()!.getElement(i, []) as number[]
      if (c.getTargetPath() === 'rotation') b.setLocalRotation(v[0]!, v[1]!, v[2]!, v[3]!)
      if (c.getTargetPath() === 'translation') b.setLocalPosition(v[0]!, v[1]!, v[2]!)
    })
  return { count, pose }
}

const clips = new Map(await Promise.all(clipIds.map(async (c) => [c, await framesOf(c)] as const)))

const free: Left = { act: 'free', age: 0, weight: 0 }

// Where a bone is from the chest, turning with it.
const fromChest = (rig: pc.GraphNode, name: string): pc.Vec3 => rig.findByName('Spine')!.getWorldTransform().clone().invert().transformPoint(rig.findByName(name)!.getPosition())

// The farthest a bone strays from where the first frame has it, from the chest, over a clip.
const strays = (clip: ClipId, bone: string, left: Left | undefined): number => {
  const rig = rigAtRest()
  const set = oneHandedOn(rig)
  const f = clips.get(clip)!
  const at = Array.from({ length: f.count }, (_, i) => {
    f.pose(rig, i)
    if (left) holdArms(rig, set, left)
    return fromChest(rig, bone)
  })
  return Math.max(...at.map((p) => p.distance(at[0]!)))
}

test('the right arm is held in the sling through every frame of every clip, the walk and the idle among them', () => {
  clipIds.forEach((clip) => ['RightArm', 'RightForeArm', 'RightHand'].forEach((bone) => assert.ok(strays(clip, bone, free) < 1e-3, `${clip} moves ${bone}`)))
  assert.ok(strays('walk', 'RightHand', undefined) > 0.1, 'the walk as it ships swings it')
})

test('the left arm keeps the clip’s own swing while it has nothing to do', () => {
  assert.ok(Math.abs(strays('walk', 'LeftHand', free) - strays('walk', 'LeftHand', undefined)) < 1e-6)
})

test('slung, the forearm lies up across the front of his chest', () => {
  const rig = rigAtRest()
  applyPose(rig, oneHandedOn(rig).slung)
  const [shoulder, elbow, wrist] = ['RightArm', 'RightForeArm', 'RightHand'].map((b) => inFrame(rig, b)) as [pc.Vec3, pc.Vec3, pc.Vec3]
  assert.ok(elbow.y < shoulder.y - 0.2, 'the elbow hangs')
  assert.ok(wrist.y > elbow.y, 'the wrist is above it')
  assert.ok(wrist.x > elbow.x + 0.15, 'the forearm crosses toward his left')
  assert.ok(wrist.z > 0.13, 'ahead of the shirt, not in it')
})

test('the poses do not depend on which way he faces or where he stands', () => {
  const [here, there] = [rigAtRest(), rigAtRest()]
  there.setLocalPosition(12, 1, -7)
  there.setLocalEulerAngles(0, 130, 0)
  const [a, b] = [oneHandedOn(here).slung, oneHandedOn(there).slung]
  SLUNG.forEach((l) => assert.ok(Math.abs(a.get(l.bone)!.dot(b.get(l.bone)!)) > 1 - 1e-6, l.bone))
})

test('the sling goes under the forearm and round his neck, down to the arm again', () => {
  const rig = rigAtRest()
  applyPose(rig, oneHandedOn(rig).slung)
  const [cradle, loop] = slingOf(rig) as [ReturnType<typeof slingOf>[number], ReturnType<typeof slingOf>[number]]
  const [wrist, neck] = [inFrame(rig, 'RightHand'), inFrame(rig, 'neck')]
  assert.ok(Math.min(...cradle.map(([, b]) => b.y)) < wrist.y - 0.05, 'under it')
  const all = loop.flat()
  assert.ok(all.some((p) => p.y > neck.y && p.x > 0.05) && all.some((p) => p.y > neck.y && p.x < -0.05), 'over both shoulders')
  assert.ok(all.some((p) => p.z < neck.z - 0.05), 'behind the neck')
  assert.deepEqual(loop[0], cradle[0], 'sewn to the cradle’s front edge')
})

test('the sling neck strap hugs the collar and shoulders on both summer and winter Wade without floating', async () => {
  for (const who of ['wade', 'wadeWinter'] as const) {
    const doc = await read(modelUrl('/', who))
    const rig = new pc.GraphNode(who)
    doc.getRoot().listScenes()[0]!.listChildren().forEach((n) => rig.addChild(nodeOf(n)))
    applyPose(rig, oneHandedOn(rig).slung)
    const [, loop] = slingOf(rig) as [ReturnType<typeof slingOf>[number], ReturnType<typeof slingOf>[number]]
    const neck = inFrame(rig, 'neck')
    const all = loop.flat()
    const maxY = Math.max(...all.map((p) => p.y - neck.y))
    const minZ = Math.min(...all.map((p) => p.z - neck.z))
    assert.ok(maxY <= 0.05, `${who}: neck strap should rest on collar/shoulders, got +${maxY.toFixed(3)} m above neck`)
    assert.ok(minZ >= -0.075, `${who}: neck strap should hug nape without floating behind neck, got ${minZ.toFixed(3)} m`)
  }
})

test('the left hand goes to his mouth to smoke, and out ahead to a door', () => {
  const rig = rigAtRest()
  const set = oneHandedOn(rig)
  clips.get('idle')!.pose(rig, 0)
  const idle = inFrame(rig, 'LeftHand').clone()
  holdArms(rig, set, { act: 'smoke', age: Infinity, weight: 1 })
  const [mouth, wrist] = [inFrame(rig, 'Head').add(new pc.Vec3(0, 0.05, 0.1)), inFrame(rig, 'LeftHand')]
  assert.ok(wrist.distance(mouth) < 0.25, `the hand is ${wrist.distance(mouth).toFixed(2)} m from his mouth`)
  clips.get('idle')!.pose(rig, 0)
  holdArms(rig, set, { act: 'door', age: 0, weight: 1 })
  const knob = inFrame(rig, 'LeftHand').clone()
  assert.ok(knob.z > idle.z + 0.25 && knob.y > 0.85 && knob.y < 1.1, 'at the knob')
  clips.get('idle')!.pose(rig, 0)
  holdArms(rig, set, { act: 'door', age: 0.95, weight: 1 })
  assert.ok(inFrame(rig, 'LeftHand').z > knob.z + 0.02, 'and the push')
})

test('the left hand part way there is between the clip and the pose', () => {
  const at = (weight: number): number => {
    const rig = rigAtRest()
    const set = oneHandedOn(rig)
    clips.get('idle')!.pose(rig, 0)
    holdArms(rig, set, { act: 'smoke', age: 1, weight })
    return inFrame(rig, 'LeftHand').y
  }
  assert.ok(at(0) < at(0.5) && at(0.5) < at(1))
})
