import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, mission, oneHanded, sendMission } from '../../text-game/src/story.ts'
import { starts } from '../smoke/starts.ts'
import { present, solids, spaces } from './levels.ts'
import { offer } from './oneHand.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, press, resume, shows, still, tick } from './prologue.ts'
import {
  CLUES,
  CLUE_DETAIL,
  CLUE_SHOTS,
  JAKE_SPOT,
  STAND_AT,
  WRECK_MISSION,
  WRECK_SPOTS,
  YELL_NOTE,
  allExamined,
  examine,
  freshWreck,
  lucyFigure,
  wreckShot,
} from './wreck.ts'
import { REACH, REACH_AT } from './brokenArm.ts'
import { lookAtClue, spotFor, walkTo, wreckOut } from './wreckBot.ts'
import { angleTo, blocked, distance } from './world.ts'

// The wreck mission (a3_arm -> a3_wreck -> a3_home; issue #144): Wade examines all three engine clues one-handed
// before the choice to wake Jake or keep it quiet is offered, and both endings land on the exact story state of
// sendMission and the text build's --choices path.

const SKI_DOWN = starts.find((s) => s.scene === 'a3_ski_down')!.path.split(',').map(Number)
const ARM_PATH = [...SKI_DOWN, 1]

const atArm = (): Game => resume(replay(ARM_PATH).at(-1)!, ARM_PATH)

// Reach for Lucy, skip the fall, press yell, and skip the splint to reach the one-handed wreck examination.
const afterSplint = (g: Game): Game => interact(press(interact(interact(walkTo(g, REACH_AT))), `note:${YELL_NOTE}`))

test('all three engine clues must be examined before allExamined holds, and re-examining is idempotent', () => {
  let w = freshWreck()
  assert.equal(allExamined(w), false)
  w = examine(w, 'fuelCap')
  assert.equal(allExamined(w), false)
  w = examine(w, 'fuelCap')
  assert.equal(w.examined.length, 1)
  w = examine(w, 'sumpBowl')
  assert.equal(allExamined(w), false)
  w = examine(w, 'sumpDrain')
  assert.equal(allExamined(w), true)
})

test('clue observations describe hardware only and never name the conclusion', () => {
  for (const clue of CLUES) {
    const text = CLUE_DETAIL[clue].text.toLowerCase()
    for (const forbidden of ['sabotage', 'water', 'pour', 'deliberate', 'somebody', 'oil']) {
      assert.ok(!text.includes(forbidden), `${clue} text should not mention "${forbidden}"`)
    }
  }
})

test('every standing point at the wreck is clear of solids and within reach of its spot', () => {
  const g = afterSplint(atArm())
  const hard = solids(spaces.wreck, g.story, g.path)
  for (const spot of WRECK_SPOTS) {
    const stand = STAND_AT[spot.id as keyof typeof STAND_AT]
    assert.ok(!blocked(stand, hard), `STAND_AT.${spot.id} is clear of solids`)
    assert.ok(distance(stand, spot) <= spot.r, `STAND_AT.${spot.id} is within reach of ${spot.id}`)
  }
})

test('a3_arm starts Wade on the wreck hillside with the reach spot, burning fire, and Lucy present', () => {
  const g = atArm()
  assert.equal(g.story.scene, 'a3_arm')
  assert.equal(mission(g.story)?.id, WRECK_MISSION)
  assert.equal(g.space, 'wreck')
  assert.equal(shows(g, 'burning'), true, 'the fire burns during Wade’s morning at the wreck')
  assert.equal(present(lucyFigure, g.story), true, 'Lucy is present while Wade is POV')
  assert.equal(g.panel, undefined)
  assert.deepEqual(available(g).map((i) => i.id), [REACH])
  const down = interact(interact(walkTo(g, REACH_AT)))
  assert.equal(down.panel?.title, menu(down.story).title)
  assert.deepEqual(down.panel?.buttons.map((b) => b.id), [`note:${YELL_NOTE}`])
})

test('Jake is not offered until all three clues are examined one-handed, and each clue opens its close-up', () => {
  let g = afterSplint(atArm())
  assert.equal(g.story.scene, 'a3_wreck')
  assert.equal(g.space, 'wreck')
  assert.equal(g.panel, undefined)
  assert.equal(oneHanded(g.story), true, 'Wade is one-handed after the fall')
  assert.equal(offer(g.story, 'look').kind, 'verb', 'looking works one-handed')

  // 0 clues examined: Jake is unavailable.
  assert.ok(!available(g).some((s) => s.id === JAKE_SPOT.id), 'Jake unavailable at 0 clues')

  // Examine clue 1: verify close-up shot and panel, then step back.
  const walked = walkTo(g, STAND_AT.fuelCap)
  const aimed = tick(walked, { ...still, view: angleTo(walked.pos, spotFor('fuelCap')) }, 1 / 30)
  assert.equal(focus(aimed)?.id, 'fuelCap')
  const looking = interact(aimed)
  assert.equal(looking.look, 'fuelCap')
  assert.deepEqual(wreckShot(looking.look, looking.space), CLUE_SHOTS.fuelCap)
  assert.equal(looking.panel?.title, CLUE_DETAIL.fuelCap.title)
  assert.equal(looking.panel?.text, CLUE_DETAIL.fuelCap.text)
  g = press(looking, 'close')
  assert.equal(g.look, undefined)
  assert.equal(wreckShot(g.look, g.space), undefined)
  assert.ok(!available(g).some((s) => s.id === JAKE_SPOT.id), 'Jake unavailable at 1 clue')

  // Examine clue 2: Jake still unavailable.
  g = lookAtClue(g, 'sumpBowl')
  assert.ok(!available(g).some((s) => s.id === JAKE_SPOT.id), 'Jake unavailable at 2 clues')

  // Examine clue 3: Jake becomes available and opens a3_wreck's real menu.
  g = lookAtClue(g, 'sumpDrain')
  assert.ok(available(g).some((s) => s.id === JAKE_SPOT.id), 'Jake available after all 3 clues')
})

for (const [missionNote, choiceNote, shared] of [
  ['shown', 'wakeJake', true],
  ['notShown', 'keepIt', false],
] as const) {
  test(`theWreck:${missionNote} (${choiceNote}) lands on a3_home with exact parity to sendMission and --choices`, () => {
    const start = atArm()
    const done = wreckOut(start, choiceNote, ['sumpDrain', 'fuelCap', 'sumpBowl'])
    assert.equal(done.story.scene, 'a3_home')
    assert.deepEqual(done.story, sendMission(start.story, missionNote), 'matches sendMission')
    assert.deepEqual(done.story, replay(done.path).at(-1), 'matches node src/cli.ts --choices <path>')
    assert.equal(done.story.evidence.includes('wreckProof'), true)
    assert.equal(Boolean(done.story.sharedWreck), shared)
  })
}
