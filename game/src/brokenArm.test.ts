import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, oneHanded, pov, sendMission } from '../../text-game/src/story.ts'
import type { Arm } from './brokenArm.ts'
import { BESIDE, BLACK, COME_IN, CRACK, DOWN_AT, FALL_TIME, LIGHT, REACH, REACH_AT, SKIP, SLIP, SLUNG, SPLINTED, SPLINT_TIME, STRIP, armFade, armShot, cracked, hurtOf, lucyOf, playing, stanceOf } from './brokenArm.ts'
import type { Game } from './prologue.ts'
import { available, focus, footY, interact, playerMotion, skipActiveCutscene, still, tick } from './prologue.ts'
import { cues } from './soundscape.ts'
import { startFrom } from './start.ts'
import { starts } from '../smoke/starts.ts'
import { wreckOut } from './wreckBot.ts'
import { distance, sub } from './world.ts'

// The fall and the splint played through the wired game (prologue.ts) from a path start at a3_arm, landing where the
// text build's --choices path does.

const DT = 1 / 30

const ARM_PATH: readonly number[] = [...starts.find((s) => s.scene === 'a3_ski_down')!.path.split(',').map(Number), 1]

const at = (path: readonly number[]): Game => startFrom(`#path=${path.join(',')}`, '')

const atArm = (): Game => at(ARM_PATH)

const walkIn = (g: Game): Game => {
  let cur = g
  for (let k = 0; distance(cur.pos, REACH_AT) > 0.1 && k < 30 * 60; k++) cur = tick(cur, { dir: sub(REACH_AT, cur.pos), hold: false, limit: distance(cur.pos, REACH_AT) }, DT)
  assert.ok(distance(cur.pos, REACH_AT) <= 0.1, 'he walks in to the hatch')
  return cur
}

// Every frame of a beat, until it stops playing (the fall opens a3_arm's menu; the splint hands off to wreck.ts).
const playBeat = (g: Game): readonly Game[] => {
  const seen = [g]
  for (let k = 0; playing(seen.at(-1)!.arm) && k < 30 * 60; k++) seen.push(tick(seen.at(-1)!, still, DT))
  assert.ok(!playing(seen.at(-1)!.arm), 'the beat finishes')
  return seen
}

const heard = (seen: readonly Game[]): readonly string[] => seen.slice(1).flatMap((g, i) => cues(seen[i], g))

test('a path start at a3_arm has Wade on his feet off the slope, with reaching for Lucy the one thing to do', () => {
  const g = atArm()
  assert.equal(g.story.scene, 'a3_arm')
  assert.equal(g.space, 'wreck')
  assert.deepEqual(g.pos, COME_IN)
  assert.equal(g.panel, undefined)
  assert.deepEqual(available(g).map((i) => i.id), [REACH])
  assert.equal(hurtOf(g.story, g.arm), undefined, 'his arm is whole until he falls')
  assert.equal(focus(walkIn(g))?.id, REACH)
})

test('the fall and the splint play to each note, and every state is the --choices path’s', () => {
  const start = atArm()
  const fall = playBeat(interact(walkIn(start)))
  const down = fall.at(-1)!
  assert.equal(down.story, start.story, 'the story hears nothing of the fall')
  assert.equal(down.panel, undefined)
  assert.equal(down.cutscene?.id, 'a3_arm_yell')
  assert.deepEqual(heard(fall), ['snap'], 'the arm breaks once')

  const splint = playBeat(skipActiveCutscene(down))
  const done = splint.at(-1)!
  assert.equal(done.story.scene, 'a3_wreck')
  assert.equal(done.space, 'wreck')
  assert.deepEqual(done.path, [...ARM_PATH, 1])
  assert.deepEqual(done.story, replay(done.path).at(-1), 'node src/cli.ts --choices <path> reaches the same state')
  assert.equal(splint[0]!.story, done.story, 'the story hears nothing of the splint')
  assert.deepEqual(heard(splint), [])
  assert.equal(oneHanded(done.story), true)
  assert.deepEqual(hurtOf(done.story, done.arm), { ...hurtOf(done.story, done.arm), splint: true, sling: true })

  for (const [note, ending, n] of [['wakeJake', 'shown', 1], ['keepIt', 'notShown', 2]] as const) {
    const home = wreckOut(done, note)
    assert.equal(home.story.scene, 'a3_home')
    assert.deepEqual(home.path, [...ARM_PATH, 1, n])
    assert.deepEqual(home.story, replay(home.path).at(-1))
    assert.deepEqual(home.story, sendMission(start.story, ending))
    assert.equal(home.space, 'hospital')
    assert.equal(home.arm, undefined)
    assert.equal(hurtOf(home.story, home.arm)?.sling, true, 'the sling stays on')
  }
})

test('interact skips each beat, and the skipped fall still cracks', () => {
  const falling = tick(interact(walkIn(atArm())), still, DT)
  assert.equal(focus(falling)?.id, SKIP)
  const down = interact(falling)
  assert.deepEqual(down.arm, { beat: 'fall', t: FALL_TIME })
  assert.equal(down.cutscene?.id, 'a3_arm_yell')
  assert.deepEqual(cues(falling, down), ['snap'])
  const splinting = skipActiveCutscene(down)
  assert.equal(focus(splinting)?.id, SKIP)
  const done = interact(splinting)
  assert.equal(done.arm, undefined)
  assert.ok(done.wreck, 'after the splint Wade stands ready to examine the wreck')
  assert.equal(done.panel, undefined)
})

test('a path start at a3_wreck opens on the splint', () => {
  const g = at([...ARM_PATH, 1])
  assert.equal(g.story.scene, 'a3_wreck')
  assert.deepEqual(g.arm, { beat: 'splint', t: 0 })
  assert.deepEqual(g.pos, DOWN_AT)
})

test('the player never sees the break: the screen is black from before he lands until after it', () => {
  assert.ok(SLIP < BLACK && BLACK < CRACK && CRACK < LIGHT && LIGHT < FALL_TIME)
  const fade = (t: number) => armFade({ beat: 'fall', t })
  assert.equal(fade(SLIP), 0)
  for (const t of [BLACK, CRACK, LIGHT - 0.01]) assert.equal(fade(t), 1, `${t}`)
  assert.equal(fade(FALL_TIME), 0)
  assert.equal(armFade(undefined), 0)
  assert.equal(armFade({ beat: 'splint', t: 3 }), 0)
  assert.equal(cracked({ beat: 'fall', t: CRACK }, { beat: 'fall', t: CRACK + DT }), false)
})

test('he goes over to his right, and comes back sitting against the fuselage', () => {
  const falling = stanceOf({ beat: 'fall', t: BLACK - 0.01 })
  assert.ok(falling.roll > 0 && !falling.seated)
  const g = playBeat(interact(walkIn(atArm()))).at(-1)!
  assert.equal(playerMotion(g).activity, 'sit')
  assert.equal(footY(g), stanceOf(g.arm!).y)
  assert.deepEqual(g.pos, DOWN_AT)
})

test('Lucy stays in the hatch through the fall, then climbs out, fetches the strip and kneels at his right side', () => {
  const her = (a: Arm | undefined) => lucyOf(a)
  assert.deepEqual(her(undefined), her({ beat: 'fall', t: FALL_TIME }))
  assert.deepEqual(her({ beat: 'splint', t: 0 }).at, her(undefined).at)
  assert.equal(her({ beat: 'splint', t: STRIP - 0.1 }).strip, false)
  assert.equal(her({ beat: 'splint', t: BESIDE }).strip, true)
  assert.equal(her({ beat: 'splint', t: SPLINTED }).strip, false, 'it is on his arm')
  const by = her({ beat: 'splint', t: SPLINT_TIME })
  assert.ok(by.at.x < DOWN_AT.x, 'facing south, his right is to the west')
  assert.ok(distance(by.at, DOWN_AT) < 1)
  for (let t = 0; t < SPLINT_TIME; t += DT) assert.ok(distance(her({ beat: 'splint', t }).at, her({ beat: 'splint', t: t + DT }).at) < 0.1, `no jump at ${t.toFixed(2)}`)
})

test('the splint goes on, then the sling, and only on Wade once the story says he is one-handed', () => {
  const s = at([...ARM_PATH, 1]).story
  const worn = (t: number) => {
    const h = hurtOf(s, { beat: 'splint', t })!
    return [h.splint, h.sling]
  }
  assert.deepEqual([worn(0), worn(SPLINTED), worn(SLUNG)], [[false, false], [true, false], [true, true]])
  replay([...ARM_PATH, 1, 1])
    .filter((x) => !oneHanded(x) || pov(x) !== 'wade')
    .forEach((x) => assert.equal(hurtOf(x, undefined), undefined, x.scene))
  assert.equal(armShot(undefined), undefined, 'on foot the camera follows him')
})
