import * as pc from 'playcanvas'
import type { Hurt } from './brokenArm.ts'

// Wade's hurt arm drawn on whatever clip he is playing (brokenArm.ts says how it is held): the bones turned after the
// clip has set them, then the aluminum strip along the upper arm and the sling, laid between the bones where they are.

export type SlingView = Readonly<{ sync: (player: pc.Entity | undefined, hurt: Hurt | undefined) => void }>

const CLOTH = '#b9ab8c'
export const ALLOY = '#b9bcbc'

type Draw = (parent: pc.Entity, type: 'box', hex: string, pos: readonly [number, number, number], size: readonly [number, number, number]) => pc.Entity

const bone = (player: pc.Entity, name: string): pc.GraphNode => {
  const b = player.findByName(name)
  if (!b) throw new Error(`no bone ${name} on ${player.name}`)
  return b
}

// Turns a bone, whose +Y runs down its length, toward a direction in the player's frame.
const aim = (player: pc.Entity, name: string, dir: readonly [number, number, number], weight: number): void => {
  const b = bone(player, name)
  const to = player.getRotation().transformVector(new pc.Vec3(dir[0], dir[1], dir[2])).normalize()
  const turn = new pc.Quat().setFromDirections(b.up.clone(), to)
  b.setRotation(new pc.Quat().slerp(pc.Quat.IDENTITY, turn, weight).mul(b.getRotation()))
}

// Lays a box, long in y, from one point to another.
const lay = (e: pc.Entity, a: pc.Vec3, b: pc.Vec3, w: number, d: number): void => {
  const along = b.clone().sub(a)
  e.setLocalScale(w, along.length(), d)
  e.setPosition(a.clone().add(b).mulScalar(0.5))
  e.setRotation(new pc.Quat().setFromDirections(pc.Vec3.UP, along.normalize()))
}

export const createSling = (root: pc.Entity, draw: Draw): SlingView => {
  const holder = new pc.Entity('sling')
  holder.enabled = false
  root.addChild(holder)
  const box = (hex: string) => draw(holder, 'box', hex, [0, 0, 0], [1, 1, 1])
  const [splint, cloth, front, back] = [box(ALLOY), box(CLOTH), box(CLOTH), box(CLOTH)] as const

  const sync = (player: pc.Entity | undefined, hurt: Hurt | undefined): void => {
    if (!player || !player.findByName('RightArm')) {
      holder.enabled = false
      return
    }
    hurt?.limbs.forEach((l) => aim(player, l.bone, l.dir, l.weight))
    holder.enabled = Boolean(player.enabled && hurt !== undefined && (hurt.splint || hurt.sling))
    if (!holder.enabled || !hurt) return
    splint.enabled = hurt.splint
    ;[cloth, front, back].forEach((e) => {
      e.enabled = hurt.sling
    })
    const at = (name: string): pc.Vec3 => bone(player, name).getPosition().clone()
    const side = (x: number, y: number, z: number): pc.Vec3 => player.getRotation().transformVector(new pc.Vec3(x, y, z))
    const [shoulder, elbow, wrist, neck] = [at('RightArm'), at('RightForeArm'), at('RightHand'), at('neck')]
    const out = side(-0.075, 0, 0)
    lay(splint, shoulder.clone().lerp(shoulder, elbow, 0.15).add(out), elbow.clone().add(out), 0.02, 0.05)
    // The cloth under the forearm, and its two ends up over the left shoulder: across the chest, and around the back.
    const under = side(0, -0.03, 0)
    lay(cloth, elbow.clone().add(under), wrist.clone().add(under), 0.13, 0.13)
    const knot = neck.clone().add(side(0.09, 0.03, 0))
    lay(front, wrist, knot.clone().add(side(0, 0, 0.05)), 0.07, 0.02)
    lay(back, elbow.clone().add(side(0, 0, -0.06)), knot.clone().add(side(0, 0, -0.08)), 0.07, 0.02)
  }
  return { sync }
}
