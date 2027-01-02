import { existsSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, mission, oneHanded, sendMission } from '../../text-game/src/story.ts'
import { starts } from '../smoke/starts.ts'
import { present, seatAt, solids, spaces } from './levels.ts'
import { FIRE_AT, JAKE_FACING, JAKE_ID, JAKE_SEAT_AT } from './engineOut.ts'
import { offer } from './oneHand.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, resume, shows, skipActiveCutscene, still, tick } from './prologue.ts'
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
  clueProps,
  examine,
  freshWreck,
  lucyFigure,
  wreckDressing,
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

// Reach for Lucy, skip the fall, skip the yell cutscene, and skip the splint to reach the one-handed wreck examination.
const afterSplint = (g: Game): Game => interact(skipActiveCutscene(interact(interact(walkTo(g, REACH_AT)))))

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
  for (const spot of WRECK_SPOTS.filter((s) => s.id in STAND_AT)) {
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
  assert.equal(down.panel, undefined)
  assert.equal(down.cutscene?.id, 'a3_arm_yell')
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

  // Examine clue 1: verify staged close-up cutscene, then hand off.
  const walked = walkTo(g, STAND_AT.fuelCap)
  const aimed = tick(walked, { ...still, view: angleTo(walked.pos, spotFor('fuelCap')) }, 1 / 30)
  assert.equal(focus(aimed)?.id, 'fuelCap')
  const looking = interact(aimed)
  assert.equal(looking.panel, undefined)
  assert.equal(looking.cutscene?.id, 'a3_wreck_fuel_cap')
  assert.deepEqual(wreckShot('fuelCap', looking.space), CLUE_SHOTS.fuelCap)
  g = skipActiveCutscene(looking)
  assert.equal(g.cutscene, undefined)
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

// #635: Act 3 floatplane crash site PBR art pass — corrugated metal finish, roughness floors, practical lights, and unobstructed sightlines.
test('every wreck PBR texture exists on disk, corrugated metal meets roughness >= 0.42 / metalness 0.45, and all props meet roughness >= 0.35', () => {
  const allProps = spaces.wreck.props
  const textures = new Set(allProps.flatMap((p) => (p.texture ? [p.texture] : [])))
  for (const expected of [
    'textures/corrugated-hangar-metal-albedo.webp',
    'textures/plank-siding-albedo.webp',
    'textures/log-cabin-timber-albedo.webp',
    'textures/help-tent-canvas-albedo.webp',
  ]) {
    assert.ok(textures.has(expected), `missing expected wreck texture ${expected}`)
  }
  for (const tex of textures) {
    assert.ok(existsSync(new URL(`../public/${tex}`, import.meta.url)), `texture missing on disk: ${tex}`)
  }
  for (const p of allProps) {
    const r = p.roughness ?? p.rough
    assert.ok(r !== undefined && r >= 0.35 && r <= 1, `wreck prop roughness ${r} must be in [0.35, 1]`)
    if (p.texture === 'textures/corrugated-hangar-metal-albedo.webp') {
      assert.ok(r >= 0.42, `corrugated metal roughness ${r} must be >= 0.42`)
      assert.equal(p.metalness, 0.45, 'corrugated metal airframe uses metalness 0.45')
    }
    if (p.metalness !== undefined) assert.ok(p.metalness >= 0 && p.metalness <= 1, `invalid metalness ${p.metalness}`)
    assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0].every(Number.isFinite), 'finite prop geometry')
  }
})

test('wreck dressing adds cockpit/beacon and campfire practical lights without blocking walk paths or a3_crash_come_to sightlines', () => {
  assert.ok(wreckDressing.every((p) => !p.solid && p.while === 'wrecked'), 'wreck dressing is non-solid and appears once wrecked')
  assert.ok(clueProps.every((p) => (p.roughness ?? 0) >= 0.42), 'clue hardware props meet matte roughness floor')
  const lights = spaces.wreck.props.filter((p) => p.light !== undefined)
  assert.ok(lights.some((p) => p.while === 'wrecked' && p.light!.intensity > 0 && p.light!.range > 0), 'cockpit/beacon practical light present')
  assert.ok(lights.some((p) => p.while === 'burning' && p.light!.intensity > 0 && p.light!.range > 0), 'campfire practical light present')
  // a3_crash_come_to camera sightlines: eye [2.6, 1.75, 3.6] -> [0.4, 0.95, 0.48] and [-1.8, 1.85, 4.4] -> [1.5, 0.8, 2.0].
  const tallDressing = wreckDressing.filter((p) => (p.y ?? 0) + p.h > 0.6 && !p.glow)
  assert.equal(tallDressing.length, 0, 'no tall opaque wreck dressing props obstruct crash-site camera sightlines')
})

// #644: Jake seated on supply crate clear of fuselage wall, and torn-off wing clear of campfire stone ring.
test('wreck grounds Jake on a supply crate clear of the fuselage wall and keeps the wing clear of FIRE_AT (#644)', () => {
  const jake = spaces.wreck.figures.find((f) => f.id === JAKE_ID)!
  assert.ok(jake, 'Jake figure present at wreck')
  assert.deepEqual(jake.at, JAKE_SEAT_AT)
  assert.equal(jake.facing, JAKE_FACING)
  assert.equal(jake.facing, 0, 'Jake faces south, away from the fuselage wall at z = 0.05')
  assert.ok(jake.at.z >= 0.4, `Jake z=${jake.at.z} stays clear of fuselage south wall (z = 0.05)`)

  const seat = seatAt(spaces.wreck, JAKE_SEAT_AT)
  assert.ok(seat !== undefined && seat >= 0.35 && seat <= 0.5, `Jake sits on supply crate (seatAt=${seat})`)

  const wing = spaces.wreck.props.find((p) => p.while === 'wrecked' && p.solid && p.box.w >= 6 && p.box.d >= 1.4)
  assert.ok(wing, 'torn-off wing prop found')
  const wingLeft = wing.box.x - wing.box.w / 2
  const wingRight = wing.box.x + wing.box.w / 2
  const wingNorth = wing.box.z - wing.box.d / 2
  const wingSouth = wing.box.z + wing.box.d / 2
  const fireOverlapX = wingLeft < FIRE_AT.x + 0.5 && wingRight > FIRE_AT.x - 0.5
  const fireOverlapZ = wingNorth < FIRE_AT.z + 0.5 && wingSouth > FIRE_AT.z - 0.5
  assert.equal(fireOverlapX && fireOverlapZ, false, 'torn-off wing must not overlap the FIRE_AT campfire stone ring')
})
