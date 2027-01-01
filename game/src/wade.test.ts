import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { menu, pov } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { available, focus, handedOff, inWorld, interact, playerBody, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { jailTalk, officeReach, prologueSteps, wait, walk } from './drive.ts'
import { nextStop, start as onFoot } from './trailDrive.ts'
import { bodies } from './cast.ts'
import { spaces } from './levels.ts'
import { playOut } from './barfightBot.ts'
import { angleTo } from './world.ts'

const prologue = prologueSteps('round', 'marker')
const onLine = press(prologue.at(-1)!, 'continue')

// The state the text build reaches on the same path: `node src/cli.ts --choices <path>`.
const textBuild = (g: Game) => replay(g.path).at(-1)!

test('the player is Owen through the prologue and Wade from the end card on, by pov(state) alone', () => {
  prologue.slice(0, -1).forEach((g) => assert.equal(playerBody(g), bodies.owen, g.story.scene))
  assert.equal(pov(onLine.story), 'wade')
  assert.equal(playerBody(onLine), bodies.wade)
  assert.ok(inWorld(onLine))
})

test("Owen's figure is gone from the world after the prologue: no space past it has him", () => {
  Object.values(spaces)
    .filter((s) => s.act !== 'Prologue')
    .forEach((s) => assert.ok(!s.figures.some((f) => f.id === 'owen'), s.id))
})

test('Wade starts on the sandbag line with the woman from Minto in reach, no menu open', () => {
  assert.equal(onLine.space, 'line')
  assert.equal(onLine.panel, undefined)
  assert.deepEqual(onLine.pos, spaces.line.spawn)
  assert.equal(focus(onLine)?.id, 'woman')
})

const pickSpot = (g: Game, id: string): Game => {
  const spot = available(g).find((s) => s.id === id)!
  const yaw = angleTo(g.pos, spot)
  return interact({ ...g, facing: yaw, view: yaw })
}

test('hearing her out plays a1_flood_plea; going after Eli matches the text build on the same path', () => {
  const heard = interact(onLine)
  assert.equal(heard.panel, undefined)
  assert.equal(heard.cutscene?.id, 'a1_flood_plea')
  const staged = skipActiveCutscene(heard)
  assert.deepEqual(available(staged).map((s) => s.id), ['findEli', 'stayOnLine'])
  const go = pickSpot(staged, 'findEli')
  assert.deepEqual(go.story, textBuild(go))
  assert.equal(go.story.scene, 'a1_track')
  assert.equal(go.space, 'line')
  assert.equal(go.panel, undefined, 'he wades off after Eli')
  assert.deepEqual(available(go).map((i) => i.id), ['mattress'], 'the woman has said her piece; a1_track opens up the street')
  const stay = pickSpot(staged, 'stayOnLine')
  assert.deepEqual(stay.story, textBuild(stay))
  assert.equal(stay.story.scene, 'a1_body')
  assert.equal(stay.space, 'cabin', 'out to the cabin in the boat with Eli')
  assert.equal(stay.panel, undefined)
  assert.equal(interact(wait(stay, (g) => focus(g)?.id === 'knot')).cutscene?.id, 'a1_body_knot', 'its knot cutscene at the end of the ride')
})

// A letter home is written through the letter view (letters.ts): pick its first line and let the pen finish it.
const writeHome = (g: Game): Game => {
  let at = press(g, `note:${g.home!.choices[0].note}`)
  for (let i = 0; at.home?.writing && i < 10_000; i++) at = tick(at, still, 1 / 30)
  return at
}

test('from the line, every Act 1 cutscene and diegetic action moves on until Act 2 opens in the engine, in step with the text build', () => {
  const play = (g: Game, n: number): Game => {
    if (menu(g.story).act === 'Act 2: Freeze-up') return g
    assert.ok(n < 80, `no way out of ${g.story.scene}`)
    if (g.cutscene) {
      const next = skipActiveCutscene(g)
      assert.deepEqual(next.story, textBuild(next), next.story.scene)
      return play(next, n + 1)
    }
    if (g.home) {
      const next = writeHome(g)
      assert.deepEqual(next.story, textBuild(next), next.story.scene)
      return play(next, n + 1)
    }
    const firstNote = available(g).find((s) => s.note !== undefined)
    if (firstNote) {
      const next = pickSpot(g, firstNote.id)
      assert.deepEqual(next.story, textBuild(next), next.story.scene)
      return play(next, n + 1)
    }
    // In the jail Wade walks to whoever is in play: Barnette at the bars, then the man at the desk.
    if (g.space === 'jail') return play(jailTalk(g, available(g)[0]!.id as 'barnette' | 'ashby'), n + 1)
    // At the help tent Wade walks to whoever is in play: Joan, or the flap on his way out.
    if (g.space === 'helpTent') {
      const spot = available(g)[0]!
      return play(interact(walk(g, [[spot.x, spot.z + (spot.z > 0 ? -0.9 : 0.9)]])), n + 1)
    }
    // In the flooded town Wade wades to whoever the story has him talk to next.
    if (g.space === 'line') return play(nextStop(onFoot(g)).game, n + 1)
    // In the land office Wade walks over to Lucy at the foot of the stair to talk.
    if (g.space === 'office') return play(officeReach(g, 'lucy'), n + 1)
    // Out to the cabin Wade rides in Eli's boat; when it stops he leans over to the knot.
    if (g.space === 'cabin') return play(interact(wait(g, (x) => focus(x)?.id === 'knot')), n + 1)
    // At the Silver Pan Wade listens to Hank, gets up and fights at Eli's shoulder until the law comes in.
    if (g.space === 'pan') {
      const next = playOut(g, { opened: 'gotUp', move: 'shove', stood: true, redHanded: false })
      assert.deepEqual(next.story, textBuild(next), next.story.scene)
      return play(next, n + 1)
    }
    throw new Error(`unexpected state at ${g.story.scene} in ${g.space}`)
  }
  const last = play(interact(onLine), 0)
  assert.equal(handedOff(last), false)
  assert.equal(last.space, 'eielson', 'the Major has called him in')
})

test('the game picks its player by pov(state), never by the id of an act scene', () => {
  const later = sceneIds.filter((id) => /^a\d_/.test(id))
  const dir = new URL('./', import.meta.url)
  readdirSync(dir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .forEach((f) => {
      const src = readFileSync(new URL(f, dir), 'utf8')
      later.forEach((id) => assert.ok(!src.includes(`'${id}'`), `${f} names ${id}`))
    })
})
