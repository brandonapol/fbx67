import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, mission, oneHanded, send, sendMission } from '../../text-game/src/story.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { interact, panelText, press, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { COUNTER_SPOT, SPAWN as CAFE_SPAWN, WADE_STOOL } from './dottiesCafe.ts'
import { angleTo, distance, sub, vec } from './world.ts'
import { playable } from './oneHand.ts'
import type { Plan, Rash, Verb } from './rashPlans.ts'
import {
  HAZARD_START,
  INTERCEPT_LINE,
  INTERCEPT_TIME,
  MISSION,
  PLANS,
  STAGED_TIME,
  STEP_SECONDS,
  act,
  allowedInteractions,
  begins,
  beginsAtScene,
  hazardActive,
  intercepted,
  panelOf,
  retry,
  ruledOutInteraction,
  sceneNotes,
  stagedAlternative,
  step,
  verbs,
} from './rashPlans.ts'
import { rashOut } from './rashBot.ts'

// The rash plans: burn and gunpoint (docs/acts/act3-missions.md, section 5; issue #227).
// Pure rules, one-handed constraints (#88), Lucy's inescapable interception, and headless parity against the text
// build's `--choices` paths and `sendMission`.

const DT = 1 / 30

// First-choice path from the Act 2 start to a target scene.
const pathTo = (scene: SceneId): readonly number[] => {
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no first-choice path to ${scene}`)
    path.push(1)
  }
  return path
}

const RASH_PATH = pathTo('a3_rash')

const atRash = (): Game => startFrom(`#path=${RASH_PATH.join(',')}`, '')

const choicesFor = (from: State, notes: readonly string[]): readonly number[] =>
  notes.reduce<{ s: State; ns: number[] }>(
    (acc, note) => {
      const o = menu(acc.s).options.find((x) => x.note === note)!
      return { s: send(acc.s, note), ns: [...acc.ns, o.n] }
    },
    { s: from, ns: [] },
  ).ns

const stepSeconds = (r: Rash, seconds: number): Rash => {
  let cur = r
  const n = Math.ceil(seconds / DT)
  for (let i = 0; i < n && !intercepted(cur) && !cur.busted; i++) cur = step(cur, DT)
  return cur
}

const tickSeconds = (g: Game, seconds: number): Game => {
  let cur = g
  const n = Math.ceil(seconds / DT)
  for (let i = 0; i < n && cur.rash; i++) cur = tick(cur, still, DT)
  return cur
}

// --- One-handed rules (#88) ------------------------------------------------------------------------------------------

for (const plan of PLANS) {
  test(`${plan} respects #88's one-handed rules: ${ruledOutInteraction(plan)} is staged, never a playable verb`, () => {
    const g = atRash()
    assert.equal(oneHanded(g.story), true, 'Wade is one-handed at a3_rash')
    assert.deepEqual(stagedAlternative(g.story, plan), { kind: 'instead', via: 'staged' })
    const allowed = allowedInteractions(g.story)
    assert.ok(!allowed.includes('driveStick'), 'no stick-shift driving verb')
    assert.ok(!allowed.includes('shootRifle'), 'no rifle-shooting verb')
    assert.deepEqual(playable(g.story, ['driveStick', 'shootRifle']), [])

    const started = begins(g.story, plan)!
    assert.equal(started.stage, 'staged', 'opens on the staged one-handed beat')
    assert.deepEqual(verbs(started), [], 'no verbs while the staged beat plays')
    assert.deepEqual(panelOf(g.story, started).buttons, [])

    const onFoot = stepSeconds(started, STAGED_TIME + 0.1)
    assert.equal(onFoot.stage, 'foot')
    const footVerbs = verbs(onFoot)
    assert.deepEqual(footVerbs, ['advance', 'cover', 'turnBack'])
    const labels = panelOf(g.story, onFoot).buttons.map((b) => b.label.toLowerCase())
    for (const forbidden of ['drive', 'pour', 'light', 'match', 'aim', 'fire', 'shoot']) {
      const word = new RegExp(`\\b${forbidden}\\b`)
      assert.ok(!labels.some((l) => word.test(l)), `${plan}: no button offers "${forbidden}"`)
    }
  })
}

// --- Lucy's interception covers every route --------------------------------------------------------------------------

for (const plan of PLANS) {
  test(`${plan}: advancing reaches Lucy's interception line before the target is ever in reach`, () => {
    const s = atRash().story
    let r = stepSeconds(begins(s, plan)!, STAGED_TIME + 0.1)
    for (let i = 0; i < INTERCEPT_LINE; i++) {
      assert.equal(intercepted(r), false, `not intercepted before step ${i + 1}`)
      if (hazardActive(r)) {
        r = stepSeconds(act(r, 'cover'), STEP_SECONDS.cover + 0.1)
      }
      r = stepSeconds(act(r, 'advance'), STEP_SECONDS.advance + 0.1)
    }
    assert.equal(r.intercepted, 'line')
  })

  test(`${plan}: waiting out the lead-in timer fires Lucy's interception`, () => {
    const s = atRash().story
    const onFoot = stepSeconds(begins(s, plan)!, STAGED_TIME + 0.1)
    const done = stepSeconds(onFoot, INTERCEPT_TIME + 0.5)
    assert.equal(done.intercepted, 'timer')
  })

  test(`${plan}: turning back past the start fires Lucy's interception`, () => {
    const s = atRash().story
    const onFoot = stepSeconds(begins(s, plan)!, STAGED_TIME + 0.1)
    const turning = act(onFoot, 'turnBack')
    const done = stepSeconds(turning, STEP_SECONDS.turnBack + 0.1)
    assert.equal(done.intercepted, 'back')
  })

  test(`${plan}: no sequence of verbs can finish the plan without Lucy's interception`, () => {
    const s = atRash().story
    const sequences: readonly (readonly Verb[])[] = [
      ['advance', 'advance', 'advance'],
      ['cover', 'advance', 'advance', 'advance'],
      ['advance', 'cover', 'advance', 'advance'],
      ['turnBack'],
      ['cover', 'turnBack'],
      ['cover', 'cover', 'cover', 'cover', 'cover'],
    ]
    for (const seq of sequences) {
      let r = stepSeconds(begins(s, plan)!, STAGED_TIME + 0.1)
      for (const v of seq) {
        if (intercepted(r)) break
        if (r.busted) r = retry(r)
        r = stepSeconds(act(r, v), STEP_SECONDS[v] + 0.1)
      }
      if (r.busted) r = retry(r)
      if (!intercepted(r)) r = stepSeconds(r, INTERCEPT_TIME + 1)
      assert.ok(intercepted(r), `${plan} [${seq.join(',')}] must end at Lucy's interception`)
    }
  })

  test(`${plan}: being spotted by the hazard is a retry from the post-staged checkpoint, not an ending`, () => {
    const s = atRash().story
    const onFoot = stepSeconds(begins(s, plan)!, STAGED_TIME + 0.1)
    const atHazard = stepSeconds(onFoot, HAZARD_START + 0.5)
    assert.equal(hazardActive(atHazard), true)
    const caught = act(atHazard, 'advance')
    assert.equal(caught.busted, plan === 'burn' ? 'headlights' : 'streetlight')
    assert.equal(intercepted(caught), false)
    const panel = panelOf(s, caught)
    assert.equal(panel.kind, 'busted')
    assert.deepEqual(panel.buttons.map((b) => b.id), ['rash:retry'])

    const back = retry(caught)
    assert.equal(back.busted, undefined)
    assert.equal(back.stage, 'foot', 'retries from the post-staged checkpoint without replaying the staged beat')
    assert.equal(back.elapsed, 0)
    assert.equal(back.progress, 0)
  })
}

// --- Wired headless mission & parity tests ---------------------------------------------------------------------------

const expectedConfession: Readonly<Record<Plan, SceneId>> = {
  burn: 'a3_confession_burn',
  gunpoint: 'a3_confession_gun',
}

for (const plan of PLANS) {
  test(`wired ${plan} from a3_rash: story waits during the lead-in, and Lucy's interception matches --choices and sendMission`, () => {
    const g = atRash()
    assert.equal(g.story.scene, 'a3_rash')
    assert.equal(mission(g.story)?.id, MISSION)

    const started = press(g, `note:${plan}`)
    assert.ok(started.rash, 'lead-in started')
    assert.equal(started.story, g.story, 'nothing is sent until Lucy intercepts')
    assert.deepEqual(started.path, g.path)
    assert.equal(started.panel?.title, mission(g.story)!.title)
    assert.equal(panelText(started), panelOf(started.story, started.rash).text)
    assert.ok(press(started, 'note:safe').rash === started.rash, 'story notes are ignored while the lead-in runs')

    const done = rashOut(started)
    assert.equal(done.rash, undefined, 'lead-in ended at interception')
    assert.equal(done.story.scene, expectedConfession[plan])
    assert.equal(done.story.rashPlan, plan)
    assert.equal(done.story.heat, Math.min(6, g.story.heat + 1))

    const notes = sceneNotes(g.story, started.rash)
    assert.deepEqual(notes, [plan, 'go'])
    assert.deepEqual(done.path.slice(g.path.length), choicesFor(g.story, notes), 'the notes, one per menu')
    assert.deepEqual(done.story, replay(done.path).at(-1), 'node src/cli.ts --choices <path> reaches the same state')
    assert.deepEqual(done.story, sendMission(g.story, plan), 'matches sendMission')
  })

  test(`wired ${plan}: waiting out the timer and turning back both land on the same confession state`, () => {
    const g = atRash()
    const expected = sendMission(g.story, plan)

    // Wait out staged beat + on-foot timer without pressing anything.
    const byTimer = tickSeconds(press(g, `note:${plan}`), STAGED_TIME + INTERCEPT_TIME + 1)
    assert.equal(byTimer.rash, undefined)
    assert.deepEqual(byTimer.story, expected)
    assert.deepEqual(byTimer.story, replay(byTimer.path).at(-1))

    // Turn back as soon as Wade is on foot.
    const onFoot = tickSeconds(press(g, `note:${plan}`), STAGED_TIME + 0.1)
    assert.equal(onFoot.rash?.stage, 'foot')
    const byBack = tickSeconds(press(onFoot, 'rash:turnBack'), STEP_SECONDS.turnBack + 0.2)
    assert.equal(byBack.rash, undefined)
    assert.deepEqual(byBack.story, expected)
    assert.deepEqual(byBack.story, replay(byBack.path).at(-1))
  })

  test(`wired ${plan}: getting busted increments busts, sends nothing, and retrying still reaches confession`, () => {
    const g = atRash()
    const onFoot = tickSeconds(press(g, `note:${plan}`), STAGED_TIME + 0.1)
    const atHazard = tickSeconds(onFoot, HAZARD_START + 0.5)
    const caught = press(atHazard, 'rash:advance')
    assert.equal(caught.busts, g.busts + 1)
    assert.equal(caught.panel?.kind, 'busted')
    assert.equal(caught.story, g.story, 'the story never hears of a bust')
    assert.deepEqual(caught.path, g.path)

    const retried = press(caught, 'rash:retry')
    assert.equal(retried.rash?.busted, undefined)
    assert.equal(retried.rash?.stage, 'foot')
    const done = rashOut(retried)
    assert.deepEqual(done.story, sendMission(g.story, plan))
    assert.deepEqual(done.story, replay(done.path).at(-1))
  })

  test(`wired ${plan}: panel object stays stable while buttons are unchanged and panelText reads live`, () => {
    const g = atRash()
    const started = press(g, `note:${plan}`)
    const oneFrame = tick(started, still, DT)
    assert.equal(oneFrame.panel, started.panel, 'same buttons during staged beat -> same panel object')
    const onFoot = tickSeconds(started, STAGED_TIME + 0.1)
    const advancing = press(onFoot, 'rash:advance')
    assert.notEqual(advancing.panel, onFoot.panel)
    assert.deepEqual(advancing.panel?.buttons, [])
    assert.match(panelText(tick(advancing, still, 0.2)), /… \d+ s/)
  })

  test(`wired ${plan}: direct deep-link to ${plan === 'burn' ? 'a3_rash_burn' : 'a3_rash_gun'} starts the lead-in and reaches confession`, () => {
    const g = atRash()
    const choice = menu(g.story).options.find((o) => o.note === plan)!.n
    const direct = startFrom(`#path=${[...RASH_PATH, choice].join(',')}`, '')
    assert.equal(direct.story.scene, plan === 'burn' ? 'a3_rash_burn' : 'a3_rash_gun')
    assert.ok(direct.rash, 'deep-link starts the lead-in')
    assert.equal(direct.rash.fromMission, false)
    assert.ok(beginsAtScene(direct.story))

    const done = rashOut(direct)
    assert.equal(done.rash, undefined)
    assert.equal(done.story.scene, expectedConfession[plan])
    assert.deepEqual(done.story, replay(done.path).at(-1))
    assert.deepEqual(done.story, sendMission(g.story, plan))
  })

  test(`wired ${plan}: visiting Dottie's café first (a3_rash_gossip) then picking ${plan} plays the lead-in and reaches confession`, () => {
    const g = atRash()
    const atCafe = press(g, 'note:gossip')
    assert.equal(atCafe.story.scene, 'a3_rash_gossip')
    assert.equal(atCafe.space, 'cafe')

    const walkTo = (cur: Game, to: { x: number; z: number }): Game => {
      let c = cur
      for (let n = 0; distance(c.pos, to) >= 0.15; n++) {
        c = tick(c, { dir: sub(vec(to.x, to.z), c.pos), hold: false, limit: distance(to, c.pos) }, DT)
      }
      return c
    }
    const near = walkTo(walkTo(atCafe, vec(CAFE_SPAWN.x, 0.4)), vec(WADE_STOOL.x, 0.6))
    const asked = interact(tick(near, { ...still, view: angleTo(near.pos, COUNTER_SPOT) }, DT))
    const picked = press(asked, `note:${plan}`)
    assert.notEqual(picked.space, 'cafe')
    assert.ok(picked.rash, 'starts the lead-in after leaving the café')

    const done = rashOut(picked)
    assert.equal(done.rash, undefined)
    assert.equal(done.story.scene, expectedConfession[plan])
    assert.deepEqual(done.story, replay(done.path).at(-1))
  })
}
