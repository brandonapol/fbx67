import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import { press, shows, tick } from './prologue.ts'
import type { Brawl } from './barfight.ts'
import { ENDS_AT, PLAYER, WADE_STOOL, WARN_AT, begin, play, rackHangs, roomOf, who } from './barfight.ts'
import { DT, PLANS, inputFor, listen } from './barfightBot.ts'
import type { Fighter, Intent } from './combat.ts'
import { BURN_TIME, HIT_STAGGER, PUNCH_COOL, PUNCH_WINDUP, SHOVE_TIME, idle } from './combat.ts'
import { createFightArms, createFightView, stand } from './fightBodies.ts'
import { LAID_OUT, SWEEP, SWING_TIME, headlights, paneLight, shownThings, stoveGlow, tellFor } from './fightTells.ts'
import { spaces } from './levels.ts'
import { COUNTER, MOOSE_RACK } from './silverPan.ts'
import { startFrom } from './start.ts'
import { distance, vec } from './world.ts'

// What the barfight shows (#540), read off real fights where the fight can be played there, and off one man set in a
// stance where the stance is all that matters.

const room = roomOf(spaces.pan.props, spaces.pan.figures)
const b0 = begin('gotUp', room)
const wadeWith = (b: Brawl, extra: Partial<Fighter>): Brawl => withMan(b, PLAYER, extra)
const withMan = (b: Brawl, id: string, extra: Partial<Fighter>): Brawl => ({
  ...b,
  fight: { ...b.fight, fighters: b.fight.fighters.map((x) => (x.id === id ? { ...x, ...extra } : x)) },
})
const press1 = (b: Brawl, verb: Partial<Intent>): Brawl => play(b, { ...idle, ...verb }, DT)
const shown = (b: Brawl | undefined, id: string) => shownThings(b).find((t) => t.id === id)!
const tell = (b: Brawl, id: string, reduced = false) => tellFor(b, id, reduced)!

test('every bottle is on the bar and the rack over the door, before the fight and as it starts', () => {
  for (const b of [undefined, b0]) {
    const all = shownThings(b)
    assert.equal(all.length, b0.fight.things.length)
    for (const t of all.filter((x) => x.kind === 'bottle')) {
      assert.equal(t.where, 'bar')
      assert.ok(Math.abs(t.at.x - COUNTER.x) < COUNTER.w / 2 && Math.abs(t.at.z - COUNTER.z) < COUNTER.d / 2 && t.y > 1.16, 'standing on its top')
    }
    assert.equal(shown(b, 'rack').where, 'wall')
    assert.ok(rackHangs(b))
  }
})

test('a bottle grabbed is in his hand, broken when he breaks it, and on the floor where he drops it', () => {
  const at = wadeWith(b0, { pos: vec(1.2, -2.5), facing: Math.PI })
  const held = press1(at, { grab: true })
  const id = who(held, PLAYER)!.holding!
  assert.match(id, /^bottle/)
  assert.deepEqual([shown(held, id).where, shown(held, id).by, shown(held, id).broken], ['hand', PLAYER, false])
  assert.ok(distance(shown(held, id).at, who(held, PLAYER)!.pos) < 0.7)
  assert.equal(tell(held, PLAYER).arms, 'carry')
  const broken = press1(held, { use: true })
  assert.ok(shown(broken, id).broken)
  const dropped = press1(broken, { grab: true })
  assert.deepEqual([shown(dropped, id).where, shown(dropped, id).broken], ['floor', true])
  assert.ok(shown(dropped, id).y < 0.2)
})

test('the rack leaves the wall when it is pulled down: in both hands, then on the floor, and never drawn twice', () => {
  const g0 = press(listen(startFrom(`#path=${Array.from({ length: 19 }, () => 1).join(',')}`, '')), 'fight:gotUp')
  assert.ok(shows(g0, 'racked'))
  const held = press1(wadeWith(b0, { pos: vec(0, 3.6), facing: 0 }), { grab: true })
  assert.equal(shown(held, 'rack').where, 'hand')
  assert.equal(tell(held, PLAYER).arms, 'both')
  assert.ok(!shows({ ...g0, brawl: held }, 'racked'))
  const dropped = press1(held, { grab: true })
  assert.equal(shown(dropped, 'rack').where, 'floor')
  assert.notDeepEqual(shown(dropped, 'rack').at, MOOSE_RACK)
  assert.ok(!shows({ ...g0, brawl: dropped }, 'racked'))
})

test('a punch reads before it lands: he rocks back with his arm cocked, further as it comes, then throws it', () => {
  const at = (windup: number) => tell(withMan(b0, 'drunk', { windup }), 'drunk')
  assert.equal(at(PUNCH_WINDUP / 2).arms, 'cocked')
  assert.ok(at(PUNCH_WINDUP * 0.9).ahead < at(PUNCH_WINDUP / 2).ahead && at(PUNCH_WINDUP / 2).ahead < 0)
  const t = { ...b0, fight: { ...b0.fight, t: 10 } }
  const threw = tell(withMan(t, 'drunk', { cool: PUNCH_COOL - 0.05 }), 'drunk')
  assert.ok(threw.arms === 'punch' && threw.ahead > 0)
  assert.equal(tell(withMan(t, 'drunk', { cool: PUNCH_COOL - SWING_TIME - 0.01 }), 'drunk').arms, 'down')
})

test('through whole fights an arm is thrown only by a man who has just thrown one', () => {
  const g0 = listen(startFrom(`#path=${Array.from({ length: 19 }, () => 1).join(',')}`, ''))
  for (const plan of [PLANS[0]!, PLANS[12]!]) {
    // Seconds of the fight less its hit-stops, which hold every man as he is.
    const now = { t: 0 }
    const last = new Map<string, number>()
    const seen = { punches: 0 }
    let g = press(g0, `fight:${plan.opened}`)
    while (g.brawl) {
      const { fight } = g.brawl
      for (const x of fight.fighters) {
        const was = last.get(x.id)
        if (x.windup !== undefined) last.set(x.id, now.t)
        if (tell(g.brawl, x.id).arms !== 'punch') continue
        seen.punches++
        assert.ok(was !== undefined && now.t - was < SWING_TIME + 2 * DT + 1e-9, `${x.id} at ${fight.t.toFixed(2)}`)
      }
      now.t += fight.freeze > 0 ? 0 : DT
      g = tick(g, inputFor(plan, g.brawl), DT)
    }
    assert.ok(seen.punches > 20)
  }
})

test('a shove lunges with both arms out, and the man shoved tips the way he was sent and straightens', () => {
  const facing = who(b0, 'friend2')!
  const b = wadeWith(b0, { pos: vec(facing.pos.x, facing.pos.z - 0.9), facing: 0 })
  const after = press1(b, { shove: true })
  const me = tell(after, PLAYER)
  assert.ok(me.arms === 'both' && me.ahead > 0 && me.lunge > 0)
  // He faces Wade, so sent away from him he goes over backward.
  assert.equal(who(after, 'friend2')!.stance, 'staggered')
  assert.ok(tell(after, 'friend2').ahead < -10)
  const spent = tell(withMan(after, 'friend2', { timer: HIT_STAGGER / 10 }), 'friend2')
  assert.ok(Math.abs(spent.ahead) < 4)
  const side = tell(withMan(b0, 'drunk', { stance: 'staggered', timer: 1, facing: 0, vel: vec(2, 0) }), 'drunk')
  assert.ok(side.left > 10 && Math.abs(side.ahead) < 1e-9, 'sent to his left, he tips left')
  assert.equal(tell(wadeWith(b0, { shoving: SHOVE_TIME }), PLAYER).arms, 'both')
})

test('a hand on a collar: both his arms are on the man, who is bent over under it', () => {
  const f2 = who(b0, 'friend2')!
  const held = press1(wadeWith(b0, { pos: vec(f2.pos.x, f2.pos.z - 0.8), facing: 0 }), { grab: true })
  assert.equal(who(held, PLAYER)!.holding, 'friend2')
  assert.equal(tell(held, PLAYER).arms, 'both')
  assert.ok(tell(held, 'friend2').ahead > 0)
})

test('off the stove a man is doubled over with his coat smoking, the grate flares, and the smoke thins out', () => {
  const at = (timer: number) => withMan(b0, 'drunk', { stance: 'burned', timer })
  const fresh = at(BURN_TIME)
  assert.ok(tell(fresh, 'drunk').ahead > 20 && tell(fresh, 'drunk').smoke === 1)
  assert.ok(stoveGlow(fresh, false) > stoveGlow(b0, false) && stoveGlow(b0, false) > 0, 'hot all through, hotter now')
  assert.ok(tell(at(BURN_TIME - 2), 'drunk').smoke < 1)
  assert.equal(tell(at(1), 'drunk').smoke, 0)
  assert.ok(tell(at(1), 'drunk').ahead > 20, 'still out of it')
})

test('the headlights come in at the warning, sweep to the door, and stand there until the law is in', () => {
  const at = (t: number): Brawl => ({ ...b0, fight: { ...b0.fight, t } })
  assert.equal(headlights(undefined, false), undefined)
  assert.equal(headlights(at(WARN_AT - 0.1), false), undefined)
  const [early, mid, stood, late] = [0.5, SWEEP / 2, SWEEP, ENDS_AT - WARN_AT].map((s) => headlights(at(WARN_AT + s), false)!)
  assert.ok(early.level === 1 && early.z < mid.z && mid.z < stood.z)
  assert.deepEqual(stood, late)
  assert.ok(Math.abs(stood.z - MOOSE_RACK.z) < 0.5, 'on the door')
  assert.ok(paneLight(mid, mid.z) > paneLight(mid, mid.z + 3))
  let b = b0
  while (!b.fight.over) {
    assert.equal(headlights(b, false) !== undefined, b.fight.t >= WARN_AT)
    b = play(b, idle, DT)
  }
  assert.ok(headlights(b, false), 'on while the officer stands in the door')
})

test('with reduced motion every cue is still there, held: nothing ramps, lunges, or sweeps', () => {
  const wind = (windup: number) => tell(withMan(b0, 'drunk', { windup }), 'drunk', true)
  assert.deepEqual(wind(0.01), wind(PUNCH_WINDUP * 0.9))
  assert.ok(wind(0.01).ahead < 0 && wind(0.01).arms === 'cocked')
  const lunge = (shoving: number) => tell(wadeWith(b0, { shoving }), PLAYER, true)
  assert.deepEqual(lunge(SHOVE_TIME), lunge(0.05))
  assert.ok(lunge(0.05).lunge === 0 && lunge(0.05).arms === 'both')
  assert.ok(tell(withMan(b0, 'drunk', { stance: 'burned', timer: BURN_TIME }), 'drunk', true).smoke > 0)
  const beam = (s: number) => headlights({ ...b0, fight: { ...b0.fight, t: WARN_AT + s } }, true)!
  assert.equal(beam(0.1).z, beam(5).z)
})

test('stand tips a body about his feet the way the tell says, whichever way he faces', () => {
  const e = new pc.Entity('man')
  const top = (facing: number, ahead: number, left: number): pc.Vec3 => {
    stand(e, WADE_STOOL, 0, facing, { ahead, left, lunge: 0, arms: 'down', smoke: 0 })
    return e.getWorldTransform().transformPoint(new pc.Vec3(0, 1, 0)).sub(new pc.Vec3(WADE_STOOL.x, 0, WADE_STOOL.z))
  }
  assert.ok(top(0, 20, 0).z > 0.3, 'ahead of a man facing south is south')
  assert.ok(top(Math.PI / 2, 20, 0).x > 0.3, 'of one facing east, east')
  assert.ok(top(0, 0, 20).x > 0.3, 'the left of a man facing south is east')
  assert.ok(top(0, LAID_OUT, 0).y < 0.2, 'laid out, he is on the floor')
})

const armRig = (name: string): pc.Entity => {
  const root = new pc.Entity(name)
  for (const side of ['Right', 'Left'] as const) {
    let parent: pc.GraphNode = root
    for (const part of ['Shoulder', 'Arm', 'ForeArm', 'Hand'] as const) {
      const b = new pc.Entity(`${side}${part}`)
      b.setLocalPosition(0, 0.25, 0)
      parent.addChild(b)
      parent = b
    }
  }
  return root
}

test('createFightView does not throw when lazy-loaded non-fighter cast models (jake, officer) have no bones yet', (t) => {
  const canvas = { id: 'test', width: 1, height: 1, addEventListener: () => {}, removeEventListener: () => {} } as unknown as HTMLCanvasElement
  const app = new pc.AppBase(canvas)
  const options = new pc.AppOptions()
  options.graphicsDevice = new pc.NullGraphicsDevice(canvas)
  options.componentSystems = [pc.LightComponentSystem]
  app.init(options)
  t.after(() => app.destroy())

  const root = new pc.Entity('pan')
  app.root.addChild(root)
  const figures = new Map<string, pc.Entity>(
    spaces.pan.figures.map((f) => {
      // Preloaded core cast (curly, hank) have skeletons at spawn; lazy cast (jake, officer) start as empty entities.
      const e = f.cast === 'curly' || f.cast === 'hank' ? armRig(f.cast) : new pc.Entity(f.cast ?? f.id)
      root.addChild(e)
      return [f.id, e] as const
    }),
  )
  const prim = (parent: pc.Entity, _type: 'box' | 'cylinder' | 'sphere') => {
    const e = new pc.Entity('prim')
    const mat = { blendType: 0, depthWrite: true, emissiveIntensity: 0, opacity: 1, update: () => {} }
    ;(e as unknown as { render: { material: typeof mat } }).render = { material: mat }
    parent.addChild(e)
    return e
  }

  const view = createFightView(root, spaces.pan, figures, prim)
  view.sync(b0, 0, false, undefined)
  view.hold()
})

test('createFightArms waits for lazy-loaded bones without throwing and poses once attached', () => {
  const rig = new pc.Entity('lazy')
  const arms = createFightArms(rig)
  arms.set('punch')
  arms.hold()

  const body = armRig('body')
  rig.addChild(body)
  const before = body.findByName('RightArm')!.getLocalRotation().clone()
  arms.hold()
  const after = body.findByName('RightArm')!.getLocalRotation()
  assert.ok(!before.equals(after), 'arm bone rotates once skeleton attaches')
})
