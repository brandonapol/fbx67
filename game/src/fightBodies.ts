import * as pc from 'playcanvas'
import type { Brawl } from './barfight.ts'
import { PLAYER, fighters, figures as men } from './barfight.ts'
import type { Space } from './levels.ts'
import { standAt } from './levels.ts'
import type { Limb } from './oneHandPose.ts'
import type { Pose } from './slingRig.ts'
import { applyPose, poseOf } from './slingRig.ts'
import type { Arms, Shown, Tell } from './fightTells.ts'
import { BOTTLE, GRATE_AT, headlights, paneLight, shownThings, still, stoveGlow, tellFor } from './fightTells.ts'
import { pieces } from './silverPan.ts'
import type { Vec } from './world.ts'

// Draws the barfight's tells (fightTells.ts) in the Silver Pan (#540). A cast member (Wade, Curly) moves his own arms;
// a gray-box man has none, so he gets a pair only while they are doing something.

type Primitive = (
  parent: pc.Entity,
  type: 'box' | 'cylinder' | 'sphere',
  hex: string,
  pos: readonly [number, number, number],
  size: readonly [number, number, number],
  opts?: Readonly<{ glow?: boolean; shadows?: boolean }>,
) => pc.Entity

const deg = 180 / Math.PI

// A man on his spot, facing his way, tipped about his feet as the tell has him.
export const stand = (e: pc.Entity, at: Vec, y: number, facing: number, tell: Tell | undefined): void => {
  const t = tell ?? still
  e.setLocalPosition(at.x + Math.sin(facing) * t.lunge, y, at.z + Math.cos(facing) * t.lunge)
  e.setLocalRotation(new pc.Quat().setFromEulerAngles(0, facing * deg, 0).mul(new pc.Quat().setFromEulerAngles(t.ahead, 0, -t.left)))
}

// --- A cast member's arms --------------------------------------------------------------------------------------------

type Acting = Exclude<Arms, 'down'>

const reaching = (side: 'Right' | 'Left', arm: Limb['dir'], fore: Limb['dir'], hand: Limb['dir']): readonly Limb[] => [
  { bone: `${side}Shoulder` },
  { bone: `${side}Arm`, dir: arm },
  { bone: `${side}ForeArm`, dir: fore },
  { bone: `${side}Hand`, dir: hand },
]

const limbs: Readonly<Record<Acting, readonly Limb[]>> = {
  cocked: reaching('Right', [-0.35, -0.4, -0.7], [-0.1, 0.6, 0.8], [0, 0.4, 0.9]),
  punch: reaching('Right', [0, -0.1, 1], [0.1, 0, 1], [0.1, 0, 1]),
  both: [...reaching('Right', [-0.05, -0.35, 0.9], [0.05, 0, 1], [0, 0.4, 0.9]), ...reaching('Left', [0.05, -0.35, 0.9], [-0.05, 0, 1], [0, 0.4, 0.9])],
  // Up beside his head, by the neck: over the shoulder the frame is cut at the waist (docs/art/README.md, Camera).
  carry: reaching('Right', [-0.7, -0.35, 0.5], [-0.1, 0.85, 0.5], [0, 0.7, 0.6]),
}

export type FightArms = Readonly<{ set: (arms: Arms) => void; hold: () => void }>

const posesOf = (rig: pc.Entity): Readonly<Record<Acting, Pose>> | undefined =>
  rig.findByName('RightShoulder')
    ? { cocked: poseOf(rig, limbs.cocked), punch: poseOf(rig, limbs.punch), both: poseOf(rig, limbs.both), carry: poseOf(rig, limbs.carry) }
    : undefined

// On a cast member just spawned, before any clip has moved the bones, as slingRig.ts poses are.
// On-demand cast models attach their skeleton asynchronously (characters.ts), so poses wait until the bones exist.
export const createFightArms = (rig: pc.Entity): FightArms => {
  const state: { arms: Arms; poses?: Readonly<Record<Acting, Pose>> } = { arms: 'down', poses: posesOf(rig) }
  return {
    set: (arms) => {
      state.arms = arms
    },
    hold: () => {
      if (state.arms === 'down') return
      state.poses ??= posesOf(rig)
      if (state.poses) applyPose(rig, state.poses[state.arms])
    },
  }
}

// --- A gray-box man's arms -------------------------------------------------------------------------------------------

// How far each arm is turned down from straight ahead, in degrees; none for one that hangs (not drawn).
const pitches: Readonly<Record<Acting, readonly [right: number | undefined, left: number | undefined]>> = {
  cocked: [165, undefined],
  punch: [-5, undefined],
  both: [5, 5],
  carry: [20, undefined],
}

const boxArms = (e: pc.Entity, coat: string, skin: string, height: number, prim: Primitive): FightArms => {
  const arms = [-1, 1].map((side) => {
    const a = new pc.Entity('arm')
    a.setLocalPosition(side * 0.24, height * 0.55, 0)
    prim(a, 'box', coat, [0, 0, 0.25], [0.13, 0.13, 0.5], { shadows: false })
    prim(a, 'sphere', skin, [0, 0, 0.54], [0.15, 0.15, 0.15], { shadows: false })
    a.enabled = false
    e.addChild(a)
    return a
  })
  return {
    set: (now) =>
      arms.forEach((a, i) => {
        const pitch = now === 'down' ? undefined : pitches[now][i]
        a.enabled = pitch !== undefined
        if (pitch !== undefined) a.setLocalEulerAngles(pitch, 0, 0)
      }),
    hold: () => undefined,
  }
}

// --- The things, the smoke, the stove and the headlights -------------------------------------------------------------

const materialOf = (e: pc.Entity): pc.StandardMaterial => e.render!.material as pc.StandardMaterial

const GLASS = '#5d6b32'

// A bottle about its middle, the neck up; broken, only the neck half with a jagged end is left in the hand.
const buildBottle = (root: pc.Entity, prim: Primitive): Readonly<{ e: pc.Entity; body: pc.Entity }> => {
  const e = new pc.Entity('bottle')
  const body = prim(e, 'cylinder', GLASS, [0, -0.05, 0], [BOTTLE.r * 2, BOTTLE.h - 0.1, BOTTLE.r * 2])
  prim(e, 'cylinder', GLASS, [0, BOTTLE.h / 2 - 0.05, 0], [0.035, 0.1, 0.035])
  root.addChild(e)
  return { e, body }
}

// The rack about its middle, in the pieces that hang over the door (silverPan.ts).
const RACK_MID = { y: 2.55, z: 4.8 } as const
const buildRack = (root: pc.Entity, prim: Primitive): pc.Entity => {
  const e = new pc.Entity('rack')
  pieces.mooseRack.forEach((p) => prim(e, 'box', p.color, [p.box.x, (p.y ?? 0) + p.h / 2 - RACK_MID.y, p.box.z - RACK_MID.z], [p.box.w, p.h, p.box.d]))
  root.addChild(e)
  return e
}

const PUFFS = 3

const buildSmoke = (root: pc.Entity, prim: Primitive): readonly pc.Entity[] =>
  Array.from({ length: PUFFS }, () => {
    const e = prim(root, 'sphere', '#8d8982', [0, 0, 0], [0.2, 0.2, 0.2], { shadows: false })
    const m = materialOf(e)
    m.blendType = pc.BLEND_NORMAL
    m.depthWrite = false
    m.update()
    e.enabled = false
    return e
  })

const HEADLIGHT = '#fff1d0'

const buildHeadlights = (root: pc.Entity, prim: Primitive) => {
  const panes = pieces.windows
    .filter((p) => p.glow)
    .map((p) => prim(root, 'box', HEADLIGHT, [p.box.x + 0.04, (p.y ?? 0) + p.h / 2, p.box.z], [0.02, p.h, p.box.d], { glow: true, shadows: false }))
  const beam = new pc.Entity('headlights')
  beam.addComponent('light', { type: 'spot', color: new pc.Color().fromString(HEADLIGHT), range: 16, innerConeAngle: 14, outerConeAngle: 30, castShadows: false })
  root.addChild(beam)
  beam.enabled = false
  panes.forEach((p) => {
    p.enabled = false
  })
  return { panes, beam }
}

const BEAM = 10
const LIT_FROM = new pc.Vec3(-5.6, 1.5, 2.6)

export type FightView = Readonly<{
  // Wade's entity, when he is the one in the world: a bottle goes in his hand.
  sync: (b: Brawl | undefined, t: number, reduced: boolean, wade: Readonly<{ e: pc.Entity; arms: FightArms }> | undefined) => void
  // Puts the cast's arms over their clips, every drawn frame after the clips have moved the bones.
  hold: () => void
}>

const fighting = new Set(fighters('gotUp').map((x) => x.id))

export const createFightView = (root: pc.Entity, space: Space, figures: ReadonlyMap<string, pc.Entity>, prim: Primitive): FightView => {
  const arms = new Map(
    men.flatMap((f) => {
      if (!fighting.has(f.id)) return []
      const e = figures.get(f.id)
      if (!e) return []
      if (f.cast === undefined) return [[f.id, boxArms(e, f.coat, f.skin, f.height, prim)] as const]
      return [[f.id, createFightArms(e)] as const]
    }),
  )
  const bottles = new Map(shownThings(undefined).flatMap((t) => (t.kind === 'bottle' ? [[t.id, buildBottle(root, prim)] as const] : [])))
  const rack = buildRack(root, prim)
  const smoke = buildSmoke(root, prim)
  const grate = prim(root, 'box', '#c4501e', [GRATE_AT.x, GRATE_AT.y, GRATE_AT.z], [0.04, 0.16, 0.3], { glow: true, shadows: false })
  const lights = buildHeadlights(root, prim)

  const place = (e: pc.Entity, t: Shown): void => {
    e.setLocalPosition(t.at.x, standAt(space, t.at) + t.y, t.at.z)
    e.setLocalEulerAngles(t.where === 'floor' ? 90 : 0, t.facing * deg, 0)
  }

  const syncThings = (b: Brawl | undefined, wade: pc.Entity | undefined): void =>
    shownThings(b).forEach((t) => {
      if (t.kind === 'rack') {
        // Over the door it is the room's own dressing (levels.ts, `racked`).
        rack.enabled = t.where !== 'wall'
        return place(rack, t)
      }
      const it = bottles.get(t.id)
      if (!it) return
      it.body.enabled = !t.broken
      place(it.e, t)
      const hand = t.by === PLAYER ? wade?.findByName('RightHand') : undefined
      if (hand) it.e.setPosition(hand.getPosition())
    })

  const syncSmoke = (b: Brawl | undefined, t: number, reduced: boolean): void => {
    const burnt = b?.fight.fighters.find((x) => (tellFor(b, x.id, reduced)?.smoke ?? 0) > 0)
    const thick = b && burnt ? tellFor(b, burnt.id, reduced)!.smoke : 0
    smoke.forEach((e, i) => {
      e.enabled = burnt !== undefined
      if (!burnt) return
      const k = reduced ? (i + 1) / (PUFFS + 1) : (t * 0.6 + i / PUFFS) % 1
      const size = 0.14 + 0.3 * k
      e.setLocalPosition(burnt.pos.x + 0.08 * Math.sin(i * 2.1 + k * 3), 1.0 + 0.9 * k, burnt.pos.z + 0.08 * Math.cos(i * 2.1 + k * 3))
      e.setLocalScale(size, size, size)
      const m = materialOf(e)
      m.opacity = 0.35 * thick * Math.sin(Math.PI * k)
      m.update()
    })
  }

  const shine = (e: pc.Entity, intensity: number): void => {
    const m = materialOf(e)
    if (m.emissiveIntensity === intensity) return
    m.emissiveIntensity = intensity
    m.update()
  }

  const syncLights = (b: Brawl | undefined, reduced: boolean): void => {
    const beam = headlights(b, reduced)
    lights.beam.enabled = beam !== undefined
    lights.panes.forEach((p) => {
      p.enabled = beam !== undefined
      if (beam) shine(p, 3 * paneLight(beam, p.getLocalPosition().z))
    })
    if (!beam || !lights.beam.light) return
    lights.beam.light.intensity = BEAM * beam.level
    lights.beam.setPosition(LIT_FROM)
    lights.beam.lookAt(0, 1.1, beam.z)
    // A light shines down its own -Y; lookAt points -Z.
    lights.beam.rotateLocal(90, 0, 0)
  }

  const live: { wade?: FightArms } = {}
  return {
    sync: (b, t, reduced, wade) => {
      live.wade = wade?.arms
      wade?.arms.set((b && tellFor(b, PLAYER, reduced)?.arms) ?? 'down')
      arms.forEach((a, id) => a.set((b && tellFor(b, id, reduced)?.arms) ?? 'down'))
      syncThings(b, wade?.e)
      syncSmoke(b, t, reduced)
      shine(grate, stoveGlow(b, reduced))
      syncLights(b, reduced)
    },
    hold: () => {
      live.wade?.hold()
      arms.forEach((a) => a.hold())
    },
  }
}
