import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState } from '../../text-game/src/state.ts'
import { iceJam as iceJamOutcome } from '../../text-game/src/logic.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import {
  AFTERMATH_SPOT,
  BLUFF_SPOT,
  CHARGES_SPOT,
  CUTBANK_SPOT,
  ICE_JAM_SCENES,
  JAM_SPOT,
  JUMP_LAND,
  LEAD_SPOT,
  LOGS_LAND,
  LOGS_SPOT,
  MAJOR_SPOT,
  SATCHEL_SPOT,
  iceJam,
} from './iceJam.ts'
import { present, spaces, standAt } from './levels.ts'
import { lightingFor, timeOf } from './lighting.ts'
import { engineSenders, walk as walkRatchet } from './notesRatchet.ts'
import { poses } from './probe.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, press, shows, tick } from './prologue.ts'
import { route } from './router.ts'
import { soundscapes } from './soundscape.ts'
import { replayPath, startFrom } from './start.ts'
import { angleTo, distance, normalize, sub, vec } from './world.ts'

const at = (scene: SceneId): State => ({ ...initialState, scene })

// Act 4 start path (act4Plan.ts): reaches a4_news with Eli's secret kept and Lucy stayed.
const ACT4_START = Array.from({ length: 63 }, () => 1)
// From a4_news to a4_icejam:
//   - stopped: continue (1), fake offer (3), wire continue (1), curly continue (1), jake continue (1)
//   - blown:   continue (1), take offer (1), curly continue (1), jake continue (1)
const STOPPED_PATH = [...ACT4_START, 1, 3, 1, 1, 1].join(',')
const BLOWN_PATH = [...ACT4_START, 1, 1, 1, 1].join(',')

const DT = 1 / 30

// Walks Wade through the space to within reach of `spotId`, turns to focus it, and interacts.
const walkAndUse = (g: Game, spotId: string): Game => {
  const spot = available(g).find((i) => i.id === spotId)
  assert.ok(spot, `spot ${spotId} not available at ${g.story.scene} (have: ${available(g).map((i) => i.id).join(', ')})`)
  let cur = g
  const stopAt = Math.max(0.4, spot.r * 0.7)
  for (let i = 0; i < 900 && distance(cur.pos, spot) > stopAt; i++) {
    const d = distance(cur.pos, spot)
    const dir = normalize(sub(spot, cur.pos))
    cur = tick(cur, { dir, hold: false, run: true, limit: Math.max(0.05, d - stopAt) }, DT)
  }
  assert.ok(distance(cur.pos, spot) <= spot.r, `could not walk into reach of ${spotId} from (${g.pos.x}, ${g.pos.z}); stopped at (${cur.pos.x}, ${cur.pos.z})`)
  const yaw = angleTo(cur.pos, spot)
  const aimed: Game = { ...cur, facing: yaw, view: yaw, vel: vec(0, 0) }
  assert.equal(focus(aimed)?.id, spotId, `focus did not lock onto ${spotId} at ${g.story.scene}`)
  return interact(aimed)
}

test('all twelve breakup ice-jam scenes route to the iceJam space, and neighbors stay outside it', () => {
  ICE_JAM_SCENES.forEach((scene) => {
    assert.deepEqual(route(at(scene), 'story'), { to: 'space', space: 'iceJam' }, scene)
  })
  assert.notEqual(route(at('a4_jake'), 'story'), { to: 'space', space: 'iceJam' })
  assert.equal(route(at('a4_testify'), 'iceJam').to, 'menu')
})

test('the iceJam space uses breakup daylight, river-ice soundscape, probe pose, and walkable ice pans', () => {
  assert.equal(iceJam.act, 'Act 4: Breakup')
  assert.equal(iceJam.interior, false)
  assert.deepEqual(timeOf(spaces.iceJam, at('a4_icejam')), { season: 'breakup' })
  const light = lightingFor(spaces.iceJam, at('a4_icejam'))
  assert.equal(light.sunUp, true)
  assert.ok(light.sunElevation >= 15 && light.sunElevation <= 40, `spring sun elevation ${light.sunElevation}`)
  assert.deepEqual([light.fogStart, light.fogEnd], [80, 240])
  assert.deepEqual([light.rain, light.breath, light.snowLoad], [false, false, false])

  const audio = soundscapes.iceJam
  assert.ok(audio.layers.some((l) => l.kind === 'recording' && l.clip === 'flood'), 'rushing breakup water')
  assert.ok(audio.events.some((e) => e.spot === 'snap'), 'cracking river ice')
  assert.ok(audio.events.some((e) => e.spot === 'crackle'), 'burning fuse / shifting ice')

  assert.equal(poses.iceJam?.space, 'iceJam')
  assert.ok(standAt(spaces.iceJam, spaces.iceJam.spawn) > 0, 'spawn stands on an ice pan deck')
  assert.ok(standAt(spaces.iceJam, JUMP_LAND) > 0, 'jump landing stands on an ice pan deck')
  assert.ok(standAt(spaces.iceJam, LOGS_LAND) > 0, 'drift-log landing stands on an ice pan deck')
})

test('blown branch: Wade watches from the bluff, Eli and the Major are absent, and continue matches text-game parity', () => {
  let g = startFrom(`#path=${BLOWN_PATH}`, '')
  assert.equal(g.story.scene, 'a4_icejam')
  assert.equal(iceJamOutcome(g.story), 'blown')
  assert.equal(g.space, 'iceJam')
  assert.deepEqual(
    iceJam.figures.filter((f) => present(f, g.story)),
    [],
    'no figures on the ice after the jam has already blown',
  )
  assert.deepEqual(
    available(g).map((i) => i.id),
    [BLUFF_SPOT.id],
  )
  g = walkAndUse(g, BLUFF_SPOT.id)
  assert.ok(g.panel)
  g = press(g, 'note:continue')
  assert.equal(g.story.scene, 'a4_testify')
  assert.equal(g.space, 'story')
  const text = replayPath(g.path.join(','))
  assert.ok(!('error' in text))
  assert.deepEqual(g.story, text.story)
})

const CHASE_BRANCHES = [
  { note: 'jump', spot: LEAD_SPOT.id, scene: 'a4_chase_jump' as const, land: JUMP_LAND },
  { note: 'logs', spot: LOGS_SPOT.id, scene: 'a4_chase_logs' as const, land: LOGS_LAND },
] as const

const STRUGGLE_BRANCHES = [
  { note: 'shoulder', scene: 'a4_struggle_shoulder' as const },
  { note: 'talk', scene: 'a4_struggle_talk' as const },
] as const

const DEFUSE_BRANCHES = [
  { note: 'cap', scene: 'a4_defuse_cap' as const },
  { note: 'cut', scene: 'a4_defuse_cut' as const },
  { note: 'freeze', scene: 'a4_defuse_freeze' as const },
] as const

for (const chase of CHASE_BRANCHES) {
  for (const struggle of STRUGGLE_BRANCHES) {
    for (const defuse of DEFUSE_BRANCHES) {
      test(`stopped branch (${chase.note} -> ${struggle.note} -> ${defuse.note}) plays through the ice jam with exact --choices parity`, () => {
        let g = startFrom(`#path=${STOPPED_PATH}`, '')
        assert.equal(g.story.scene, 'a4_icejam')
        assert.equal(iceJamOutcome(g.story), 'stopped')
        assert.equal(g.space, 'iceJam')
        assert.equal(shows(g, 'fuseLit'), false)

        // 1. Spot the Major on the jam and give chase.
        g = walkAndUse(g, JAM_SPOT.id)
        assert.ok(g.panel?.buttons.some((b) => b.id === 'note:chase'))
        g = press(g, 'note:chase')
        assert.equal(g.story.scene, 'a4_chase')
        assert.equal(g.space, 'iceJam')
        assert.deepEqual(
          available(g).map((i) => i.id),
          [LEAD_SPOT.id, LOGS_SPOT.id],
        )

        // 2. Cross the open lead via the chosen route (jump at lead or drift logs at logs).
        g = walkAndUse(g, chase.spot)
        assert.deepEqual(
          g.panel?.buttons.filter((b) => b.id.startsWith('note:')).map((b) => b.id),
          [`note:${chase.note}`],
        )
        g = press(g, `note:${chase.note}`)
        assert.equal(g.story.scene, chase.scene)
        assert.equal(g.space, 'iceJam')
        assert.deepEqual(g.pos, chase.land, 'Wade crosses onto the north pan')

        // 3. Close in on the Major at the north cutbank.
        g = walkAndUse(g, CUTBANK_SPOT.id)
        g = press(g, 'note:continue')
        assert.equal(g.story.scene, 'a4_struggle')
        assert.equal(g.space, 'iceJam')

        // 4. Confront the Major (shoulder charge or talk him down; no stepping back).
        g = walkAndUse(g, MAJOR_SPOT.id)
        assert.ok(!g.panel?.buttons.some((b) => b.id === 'close'), 'no stepping back from the struggle')
        g = press(g, `note:${struggle.note}`)
        assert.equal(g.story.scene, struggle.scene)
        assert.equal(g.space, 'iceJam')

        // 5. Take the satchel off him.
        g = walkAndUse(g, SATCHEL_SPOT.id)
        g = press(g, 'note:continue')
        assert.equal(g.story.scene, 'a4_defuse')
        assert.equal(g.space, 'iceJam')
        assert.equal(shows(g, 'fuseLit'), true, 'burning fuse is visible during a4_defuse')

        // 6. Race to the lit charges and defuse (cap, cut, or freeze; no stepping back).
        g = walkAndUse(g, CHARGES_SPOT.id)
        assert.ok(!g.panel?.buttons.some((b) => b.id === 'close'), 'no stepping back from the lit fuse')
        g = press(g, `note:${defuse.note}`)
        assert.equal(g.story.scene, defuse.scene)
        assert.equal(g.space, 'iceJam')
        assert.equal(shows(g, 'fuseLit'), false, 'fuse is out after defusal')

        // 7. Catch your breath at the dead charges.
        g = walkAndUse(g, CHARGES_SPOT.id)
        g = press(g, 'note:continue')
        assert.equal(g.story.scene, 'a4_aftermath')
        assert.equal(g.space, 'iceJam')
        assert.ok(
          iceJam.figures.some((f) => f.id === 'eli_aftermath' && present(f, g.story)),
          'Eli stands over the Major in the aftermath',
        )

        // 8. Listen to the Major and take him in -> exits iceJam cleanly to a4_testify.
        g = walkAndUse(g, AFTERMATH_SPOT.id)
        g = press(g, 'note:continue')
        assert.equal(g.story.scene, 'a4_testify')
        assert.equal(g.space, 'story')

        // Exact --choices parity with text-game.
        const text = replayPath(g.path.join(','))
        assert.ok(!('error' in text), 'engine path replays cleanly in text-game')
        assert.deepEqual(g.story, text.story, 'engine state matches text-game state exactly')
      })
    }
  }
}

test('notesRatchet discovers all 17 breakup ice-jam note senders in the iceJam space', () => {
  const expected = [
    'a4_aftermath:continue',
    'a4_chase:jump',
    'a4_chase:logs',
    'a4_chase_jump:continue',
    'a4_chase_logs:continue',
    'a4_defuse:cap',
    'a4_defuse:cut',
    'a4_defuse:freeze',
    'a4_defuse_cap:continue',
    'a4_defuse_cut:continue',
    'a4_defuse_freeze:continue',
    'a4_icejam:chase',
    'a4_icejam:continue',
    'a4_struggle:shoulder',
    'a4_struggle:talk',
    'a4_struggle_shoulder:continue',
    'a4_struggle_talk:continue',
  ]
  const iceStops = walkRatchet().filter((s) => ICE_JAM_SCENES.includes(s.state.scene))
  const senders = engineSenders(iceStops).filter((s) => s.space === 'iceJam')
  assert.deepEqual([...new Set(senders.map((s) => s.key))].sort(), expected)
})
