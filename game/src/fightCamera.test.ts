import { test } from 'node:test'
import assert from 'node:assert/strict'
import { press, tick } from './prologue.ts'
import type { Brawl } from './barfight.ts'
import { PLAYER, play, who } from './barfight.ts'
import type { Plan } from './barfightBot.ts'
import { DT, PLANS, inputFor, listen, noteFor } from './barfightBot.ts'
import type { Block, Rig } from './camera.ts'
import { ARM, blocks, follow, rigFor } from './camera.ts'
import { bodies } from './cast.ts'
import { idle } from './combat.ts'
import { fightBlocks, fightHeading, inFrame } from './fightCamera.ts'
import { spaces } from './levels.ts'
import { startFrom } from './start.ts'
import { distance, vec } from './world.ts'

// The barfight's framing (#540), measured over whole scripted fights with the camera left alone, the way main.ts runs it.

const pan = spaces.pan
const eye = bodies.wade.eye
const opening = listen(startFrom(`#path=${Array.from({ length: 19 }, () => 1).join(',')}`, ''))

type Seen = Readonly<{ hidden: number; longest: number; eli: number }>

type How = Readonly<{ stops: (b: Brawl) => readonly Block[]; heading: (b: Brawl, rig: Rig, facing: number, bs: readonly Block[]) => number }>

const fights: How = { stops: (b) => fightBlocks(b, pan), heading: (b, rig, _, bs) => fightHeading(b, pan, rig, eye, bs) }
const elsewhere: How = { stops: () => blocks(pan), heading: (_b, _r, facing) => facing }

// The share of the fight Wade is hidden, the longest he stays so in seconds, and the share of the time Eli is near that
// he is in the frame.
const watch = (plan: Plan, how: How): Seen => {
  let g = press(opening, `fight:${plan.opened}`)
  const at = rigFor(g.facing, ARM.interior)
  let rig: Rig = { ...at, yaw: how.heading(g.brawl!, at, g.facing, how.stops(g.brawl!)) }
  const n = { frames: 0, hidden: 0, run: 0, longest: 0, near: 0, eli: 0 }
  while (g.brawl) {
    const bs = how.stops(g.brawl)
    const f = follow(rig, pan, g.pos, how.heading(g.brawl, rig, g.facing, bs), { yaw: 0, pitch: 0 }, DT, 0, eye, undefined, { blocks: bs })
    rig = f.rig
    n.frames++
    n.hidden += f.pose.close ? 1 : 0
    n.run = f.pose.close ? n.run + 1 : 0
    n.longest = Math.max(n.longest, n.run)
    const eli = who(g.brawl, 'eli')!.pos
    if (distance(eli, g.pos) < 4) {
      n.near++
      n.eli += inFrame(vec(f.pose.eye[0], f.pose.eye[2]), rig.yaw, eli) ? 1 : 0
    }
    g = tick(g, inputFor(plan, g.brawl), DT)
  }
  return { hidden: n.hidden / n.frames, longest: n.longest * DT, eli: n.eli / n.near }
}

// Playing to leave Eli, Wade spends the fight against the walls at the far end of the room, where some of the time no
// heading holds both; he comes first.
for (const plan of PLANS.filter((p) => !p.redHanded))
  test(`${noteFor(plan)}: Wade stays in the frame, and Eli with him`, () => {
    const s = watch(plan, fights)
    assert.ok(s.hidden < 0.12, `hidden ${(s.hidden * 100).toFixed(0)}% of the fight`)
    assert.ok(s.longest < 2.5, `hidden ${s.longest.toFixed(1)} s at a stretch`)
    assert.ok(s.eli > (plan.stood ? 0.8 : 0.5), `Eli in the frame ${(s.eli * 100).toFixed(0)}% of the time he is near`)
  })

test('settling behind his back against the men where they stood at the shove, he was hidden half the fight', () => {
  assert.ok(watch(PLANS[0]!, elsewhere).hidden > 0.4)
})

test('the men stop the arm where they are now, not where the space first stood them, and never the man in hand', () => {
  const g = press(opening, 'fight:gotUp')
  const moved: Brawl = { ...g.brawl!, fight: { ...g.brawl!.fight, fighters: g.brawl!.fight.fighters.map((x) => (x.id === 'curly' ? { ...x, pos: vec(3, 0) } : x.id === 'friend2' ? { ...x, stance: 'held', heldBy: PLAYER } : x)) } }
  const at = (x: number, z: number): boolean => fightBlocks(moved, pan).some((b) => b.box.x === x && b.box.z === z)
  const [curly, friend2, hank] = ['curly', 'friend2', 'hank'].map((id) => pan.figures.find((f) => f.id === id)!.at)
  assert.ok(at(3, 0) && !at(curly!.x, curly!.z))
  assert.ok(!at(friend2!.x, friend2!.z))
  assert.ok(at(hank!.x, hank!.z), 'Hank is behind the bar all night')
})

test('with a man by the collar, the camera settles where Wade and the man are both in the frame', () => {
  const g = press(opening, 'fight:gotUp')
  const f2 = who(g.brawl!, 'friend2')!
  const at = { ...g.brawl!, fight: { ...g.brawl!.fight, fighters: g.brawl!.fight.fighters.map((x) => (x.id === PLAYER ? { ...x, pos: vec(f2.pos.x, f2.pos.z - 0.9), facing: 0 } : x)) } }
  const held = play(at, { ...idle, grab: true }, DT)
  assert.equal(who(held, PLAYER)!.holding, 'friend2')
  const me = who(held, PLAYER)!
  let rig = rigFor(Math.PI, ARM.interior)
  let pose = follow(rig, pan, me.pos, rig.yaw, { yaw: 0, pitch: 0 }, DT, 0, eye).pose
  for (let i = 0; i < 5 / DT; i++) {
    const bs = fightBlocks(held, pan)
    ;({ rig, pose } = follow(rig, pan, me.pos, fightHeading(held, pan, rig, eye, bs), { yaw: 0, pitch: 0 }, DT, 0, eye, undefined, { blocks: bs }))
  }
  assert.ok(!pose.close)
  assert.ok(inFrame(vec(pose.eye[0], pose.eye[2]), rig.yaw, who(held, 'friend2')!.pos))
})
