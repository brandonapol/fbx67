import * as pc from 'playcanvas'
import type { Limb } from './oneHandPose.ts'
import { applyPose, inFrame, poseOf } from './slingRig.ts'

// The wet ledger in Wade's arms at the land office (landoffice.ts, holdsLedger): held up at his chest, clear of the water, both forearms under it
// over whatever clip he plays, and the ledger on his chest bone, so it stays in his hands as he walks.

const side = (name: 'Left' | 'Right', x: 1 | -1): readonly Limb[] => [
  { bone: `${name}Shoulder` },
  { bone: `${name}Arm`, dir: [x * 0.12, -0.85, 0.45] },
  { bone: `${name}ForeArm`, dir: [x * -0.35, 0.5, 0.8] },
  { bone: `${name}Hand`, dir: [x * -0.5, 0.1, 0.85] },
]

export const CARRY: readonly Limb[] = [...side('Left', 1), ...side('Right', -1)]

const CLOTH = '#5b3a2a'
const SPINE = '#3e281e'
const PAGES = '#b7ae94'

// The ledger's size: across his chest, thick, and away from him.
export const LEDGER = { w: 0.42, h: 0.08, d: 0.31 } as const

type Draw = (parent: pc.Entity, type: 'box', hex: string, pos: readonly [number, number, number], size: readonly [number, number, number]) => pc.Entity

export type CarryView = Readonly<{
  set: (carrying: boolean) => void
  // Puts his arms over the clip, every drawn frame after the clip has moved the bones.
  hold: () => void
}>

// On a cast member just spawned, before any clip has moved the bones. Leaves the rig as it found it.
export const createCarry = (rig: pc.Entity, draw: Draw): CarryView => {
  const pose = poseOf(rig, CARRY)
  const rest = [...pose.keys()].map((bone) => [bone, rig.findByName(bone)!.getLocalRotation().clone()] as const)
  applyPose(rig, pose)
  const [left, right] = [inFrame(rig, 'LeftHand'), inFrame(rig, 'RightHand')]
  // A holder on the chest bone whose own space is Wade's frame as he stands now.
  const book = new pc.Entity('ledger')
  const chest = rig.findByName('Spine')!
  chest.addChild(book)
  const m = chest.getWorldTransform().clone().invert().mul(rig.getWorldTransform())
  book.setLocalPosition(m.getTranslation())
  book.setLocalRotation(new pc.Quat().setFromMat4(m))
  book.setLocalScale(m.getScale())
  // Lying on his palms: its board on the hands, its back edge at the wrists.
  const [y, z] = [(left.y + right.y) / 2 + 0.03, (left.z + right.z) / 2 + 0.05]
  const board = 0.012
  const at = (up: number): readonly [number, number, number] => [0, y + up, z]
  draw(book, 'box', CLOTH, at(board / 2), [LEDGER.w, board, LEDGER.d])
  draw(book, 'box', PAGES, at(LEDGER.h / 2), [LEDGER.w - 0.03, LEDGER.h - 2 * board, LEDGER.d - 0.025])
  draw(book, 'box', CLOTH, at(LEDGER.h - board / 2), [LEDGER.w, board, LEDGER.d])
  draw(book, 'box', SPINE, [-LEDGER.w / 2, y + LEDGER.h / 2, z], [board, LEDGER.h, LEDGER.d])
  book.enabled = false
  applyPose(rig, new Map(rest))
  const state = { carrying: false }
  return {
    set: (carrying) => {
      state.carrying = carrying
      book.enabled = carrying
    },
    hold: () => {
      if (state.carrying) applyPose(rig, pose)
    },
  }
}
