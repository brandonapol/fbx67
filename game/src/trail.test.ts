import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, place, sendMission } from '../../text-game/src/story.ts'
import { startFrom } from './start.ts'
import type { Game } from './prologue.ts'
import { JOG, WALK, available, focus, footY, inWorld, interact, skipActiveCutscene, tick } from './prologue.ts'
import { present, spaces, standAt } from './levels.ts'
import { WATER_Y, depthAt } from './highwater.ts'
import { FROM_TENT, KNEE, SLOWEST, WAIST, wadePace } from './trail.ts'
import { LINE_SPAWN, LINE_Z, SERGEANT_AT, STOPS, onStreet } from './searchEli.ts'
import type { Walked } from './trailDrive.ts'
import { atTent, nextStop, start, wade } from './trailDrive.ts'
import { angleTo, distance, vec } from './world.ts'

const DT = 1 / 30

// The text build's path to Act 1's opening scene: `node src/cli.ts --choices 1,1,1,1,1,1`.
const OPENING = '1,1,1,1,1,1'
const opening = (): Game => startFrom(`#path=${OPENING}`, '')

test('starting at the opening scene from a path puts Wade on the sandbag line with the sergeant', () => {
  const g = opening()
  assert.equal(g.story.scene, 'a1_flood')
  assert.equal(g.space, 'line')
  assert.equal(g.panel, undefined)
  assert.ok(inWorld(g))
  assert.deepEqual(g.pos, LINE_SPAWN)
  assert.ok(Math.abs(g.pos.z - LINE_Z) < 2, 'at the bags')
  assert.ok(g.pos.x > -7 && g.pos.x < 7, 'across Cushman')
  const sergeant = spaces.line.figures.find((f) => f.id === 'sergeant')!
  assert.ok(present(sergeant, g.story, g.path))
  assert.ok(distance(g.pos, SERGEANT_AT) < 8, 'the sergeant is behind the line')
  assert.equal(focus(g)?.id, 'woman', 'the woman from Minto has stopped at him')
  assert.ok(depthAt(g.pos.z) > KNEE, 'thigh-deep')
})

test('depth follows the town map: the line above the knee, Third shin-deep, Fifth shallower still', () => {
  assert.ok(Math.abs(depthAt(103) - 0.32) < 0.01)
  assert.ok(Math.abs(depthAt(56) - 0.72) < 0.01)
  assert.ok(Math.abs(depthAt(64) - 0.6) < 0.01)
  assert.ok(Math.abs(depthAt(145) - 0.21) < 0.01)
  assert.ok(Math.abs(depthAt(1) - 1.5) < 0.01)
})

test('wading: no slower below the knee, slower above it, slowest from the waist', () => {
  ;[0, 0.1, 0.32, KNEE].forEach((d) => assert.equal(wadePace(d), 1, `${d} m`))
  const above = [0.55, 0.65, 0.8, 0.95].map(wadePace)
  above.forEach((p, i) => {
    assert.ok(p < 1)
    if (i > 0) assert.ok(p < above[i - 1]!, 'deeper is slower')
  })
  assert.equal(wadePace(WAIST), SLOWEST)
  assert.equal(wadePace(1.5), SLOWEST)
})

// Wade's pace wading north at z, in the open on Cushman: a second to get going, then the next second measured.
const paceOn = (g: Game, z: number, run = false): number => {
  const go = (cur: Game, n: number): Game => (n === 0 ? cur : go(tick(cur, { dir: vec(0, -1), hold: false, run }, DT), n - 1))
  const going = go({ ...g, pos: vec(2.5, z), vel: vec(0, 0), facing: Math.PI, view: Math.PI, panel: undefined }, 30)
  return distance(going.pos, go(going, 30).pos)
}

test('in the flooded town Wade wades at the pace of the water where he stands and cannot jog above the knee', () => {
  const g = opening()
  const third = paceOn(g, 120)
  const second = paceOn(g, 58)
  assert.ok(depthAt(120) < KNEE && depthAt(58) > KNEE)
  assert.ok(Math.abs(third - WALK) < 0.05, `shin-deep past Third he walks (${third.toFixed(2)} m/s)`)
  assert.ok(Math.abs(second - WALK * wadePace(depthAt(58))) < 0.05, `thigh-deep on Second he is slower (${second.toFixed(2)} m/s)`)
  // Above the knee (0.5 m), deep water suppresses jogging so Shift never beats the floodwater.
  const deepRun = paceOn(g, 62, true)
  assert.ok(deepRun <= WALK * wadePace(depthAt(62)) + 0.05 && deepRun >= WALK * wadePace(depthAt(56)) - 0.05, `deep water suppresses jog (${deepRun.toFixed(2)} m/s)`)
  // Below the knee (shin-deep past Third), jogging still works.
  const shallowRun = paceOn(g, 120, true)
  assert.ok(Math.abs(shallowRun - JOG) < 0.1, `shin-deep past Third he can still jog (${shallowRun.toFixed(2)} m/s)`)
  assert.equal(standAt(spaces.line, vec(2.5, 58)), 0)
  // Visual wading depth: footY sinks in deep water so WATER_Y sits at true depth, and stays 0 in shin-deep water.
  assert.equal(footY({ ...g, pos: vec(2.5, 120) }), 0)
  assert.ok(Math.abs(footY({ ...g, pos: vec(2.5, 56) }) - -(depthAt(56) - WATER_Y)) < 1e-6)
})

// Plays the search from the line as a player would: hear the woman out (cutscene), then wade to each stop the story
// opens, skipping each stop cutscene and using diegetic spots on two-way choices.
const play = (notes: readonly string[]): Walked => {
  const pickSpot = (w: Walked, note: string): Walked => {
    const spot = available(w.game).find((s) => s.note === note)
    assert.ok(spot, `${w.game.story.scene} offers diegetic spot for ${note}`)
    const yaw = angleTo(w.game.pos, spot)
    const g = interact({ ...w.game, facing: yaw, view: yaw })
    return { game: g, steps: [...w.steps, { space: g.space, pos: g.pos }] }
  }
  const heardCut = interact(opening())
  assert.equal(heardCut.cutscene?.id, 'a1_flood_plea')
  const heard = { ...start(opening()), game: skipActiveCutscene(heardCut) }
  return notes.reduce<Walked>((w, note) => {
    if (w.game.cutscene) {
      const g = skipActiveCutscene(w.game)
      return { game: g, steps: [...w.steps, { space: g.space, pos: g.pos }] }
    }
    if (available(w.game).some((s) => s.note === note)) return pickSpot(w, note)
    const there = w.game.space === 'helpTent' ? atTent(w) : nextStop(w)
    if (there.game.space === 'helpTent' && !there.game.cutscene && !there.game.panel) {
      const atJoan = atTent(there)
      assert.ok(atJoan.game.cutscene, `expected cutscene at ${atJoan.game.story.scene}`)
      const g = skipActiveCutscene(atJoan.game)
      return { game: g, steps: [...atJoan.steps, { space: g.space, pos: g.pos }] }
    }
    assert.ok(there.game.cutscene, `expected cutscene at ${there.game.story.scene}`)
    const after = skipActiveCutscene(there.game)
    const walked: Walked = { game: after, steps: [...there.steps, { space: after.space, pos: after.pos }] }
    return available(walked.game).some((s) => s.note === note) ? pickSpot(walked, note) : walked
  }, heard)
}

// The notes in the order the scenes ask for them, and the text build's paths through the same choices.
const SKIPPED = ['findEli', 'lacey', 'drink', 'sendSomebody', 'tellEli', 'wadeBack', 'passBags']
const RAN = ['findEli', 'lacey', 'drink', 'helpTent', 'envelope', 'waitBaby', 'wadeBack', 'passBags']
const PATHS = { skipped: [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1], ran: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] }

// No teleport: within a space every tick moves Wade no farther than his top speed allows. The one change of space
// is up to the help tent and back, and he comes back down into the town where he went up. The search ends with Wade
// in Eli's boat, at the start of the ride out to the cabin (cabinRide.test.ts).
const ashore = (w: Walked): Walked => {
  const last = w.steps.at(-1)!
  assert.equal(last.space, 'cabin', 'the search ends in the boat')
  assert.deepEqual(last.pos, spaces.cabin.spawn)
  return { ...w, steps: w.steps.slice(0, -1) }
}

const noJumps = (all: Walked) => {
  const most = JOG * DT + 1e-6
  const w = ashore(all)
  w.steps.forEach((s, i) => {
    const prev = w.steps[i - 1]
    if (!prev) return
    if (s.space === prev.space) assert.ok(distance(s.pos, prev.pos) <= most, `jumped ${distance(s.pos, prev.pos).toFixed(2)} m in ${s.space} at ${s.pos.x},${s.pos.z}`)
    else if (s.space === 'line') assert.ok(distance(s.pos, FROM_TENT) < 1e-9 && prev.space === 'helpTent', `came into the town at ${s.pos.x},${s.pos.z}`)
    else assert.ok(s.space === 'helpTent' && prev.space === 'line' && distance(prev.pos, FROM_TENT) < 1.5, `left for ${s.space} from ${prev.pos.x},${prev.pos.z}`)
  })
}

test('the trail without the errand is walkable end to end, and lands where the text build and the mission note do', () => {
  const w = play(SKIPPED)
  noJumps(w)
  assert.ok(ashore(w).steps.every((s) => s.space === 'line'), 'never leaves the town on foot')
  assert.equal(w.game.story.scene, 'a1_body')
  assert.deepEqual(w.game.path, PATHS.skipped)
  assert.deepEqual(w.game.story, replay(PATHS.skipped).at(-1))
  assert.deepEqual(w.game.story, sendMission(replay(PATHS.skipped.slice(0, 7)).at(-1)!, 'skippedIt'))
})

test('the trail with the errand is walkable end to end through the help tent, and lands where the text build does', () => {
  const w = play(RAN)
  noJumps(w)
  const walked = ashore(w).steps
  assert.ok(walked.some((s) => s.space === 'helpTent'), 'up to the tent')
  assert.equal(walked.filter((s, i) => i > 0 && s.space !== walked[i - 1]!.space).length, 2, 'there and back, once')
  assert.equal(w.game.story.scene, 'a1_body')
  assert.deepEqual(w.game.path, PATHS.ran)
  assert.deepEqual(w.game.story, replay(PATHS.ran).at(-1))
  assert.deepEqual(w.game.story, sendMission(replay(PATHS.ran.slice(0, 7)).at(-1)!, 'ranIt'))
  const town = w.steps.filter((s) => s.space === 'line')
  assert.ok(Math.max(...town.map((s) => s.pos.z)) > 135, 'the longer trail reaches Fifth')
})

test('each scene of the search opens at its stop; the message opens where Wade caught up with Eli', () => {
  Object.entries(STOPS).forEach(([scene, stop]) => assert.ok(spaces.line.spots.some((s) => s.id === stop), `${scene} at ${stop}`))
  const third = replay(PATHS.skipped.slice(0, 11))
  const fifth = replay(PATHS.ran.slice(0, 12))
  assert.equal(third.at(-1)!.scene, 'a1_delivered')
  assert.equal(fifth.at(-1)!.scene, 'a1_delivered')
  assert.equal(place(third.at(-1)!), 'floodedStreet')
  // Eli stands at the boat where he was found, through the message, and nowhere else.
  assert.ok(onStreet('eliThird', third.at(-1)!, PATHS.skipped.slice(0, 11)))
  assert.ok(!onStreet('eliFifth', third.at(-1)!, PATHS.skipped.slice(0, 11)))
  assert.ok(onStreet('eliFifth', fifth.at(-1)!, PATHS.ran.slice(0, 12)))
  assert.ok(!onStreet('eliThird', fifth.at(-1)!, PATHS.ran.slice(0, 12)))
  // The woman from Minto is on the line until Wade gets back to it; the couple on their porch from their scene on.
  assert.ok(onStreet('woman', replay(PATHS.ran.slice(0, 6)).at(-1)!))
  assert.ok(!onStreet('woman', replay(PATHS.ran.slice(0, 13)).at(-1)!))
  assert.ok(!onStreet('oldMan', replay(PATHS.ran.slice(0, 8)).at(-1)!))
  assert.ok(onStreet('oldMan', replay(PATHS.ran.slice(0, 9)).at(-1)!))
  assert.equal(menu(replay(PATHS.ran.slice(0, 9)).at(-1)!).scene, 'a1_couple')
})

// The third opening (`--choices 1,1,1,1,1,1,2`): Wade stays on the line, and the story cuts to the evening, when the
// sergeant lends him out to Eli. No trail is walked; the game is in the boat at the cabin with the text build's state.
const STAYED = [1, 1, 1, 1, 1, 1, 2]

test('staying on the line cuts to the cabin with Eli, at the state the text build reaches', () => {
  const staged = skipActiveCutscene(interact(opening()))
  const staySpot = available(staged).find((s) => s.id === 'stayOnLine')!
  const yaw = angleTo(staged.pos, staySpot)
  const g = interact({ ...staged, facing: yaw, view: yaw })
  assert.equal(g.story.scene, 'a1_body')
  assert.equal(g.space, 'cabin')
  assert.deepEqual(g.pos, spaces.cabin.spawn)
  assert.deepEqual(g.path, STAYED)
  assert.deepEqual(g.story, replay(STAYED).at(-1))
  assert.equal(g.story.joan, 0, 'Joan is not met on the way')
})

test('the errand meets Joan at the tent and makes the trail longer; without it Eli is reached sooner, at Third', () => {
  const skipped = play(SKIPPED)
  const ran = play(RAN)
  assert.equal(skipped.game.story.joan, 0)
  assert.equal(ran.game.story.joan, 1, 'Joan counted out the pills')
  const town = (w: Walked) => w.steps.filter((s) => s.space === 'line')
  assert.ok(Math.max(...town(skipped).map((s) => s.pos.z)) < 110, 'without the errand Wade never goes past Third')
  assert.ok(ran.steps.length > skipped.steps.length * 1.3, `the errand walks longer (${ran.steps.length} ticks against ${skipped.steps.length})`)
})
