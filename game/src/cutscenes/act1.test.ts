import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../../text-game/src/engine.ts'
import { clipIds } from '../cast.ts'
import { evaluateCutscene, getCutscene, hasCutscene, storyboardTimestamps } from '../cutscene.ts'
import {
  ACT1_CUTSCENES,
  a1AshbyBail,
  a1BarfightHank,
  a1BodyKnot,
  a1CouplePorch,
  a1FloodPlea,
  a1JoanAsk,
  a1JoanLaugh,
  a1KnotEli,
  a1LucyOffice,
  a1RulingTarp,
  a1TankBarnette,
} from './act1.ts'
import { available, focus, interact, skipActiveCutscene, still, tick } from '../prologue.ts'
import { startFrom } from '../start.ts'
import { DT, jailTalk, officeReach, wait, walk } from '../drive.ts'
import { spaces } from '../levels.ts'
import { FLAP_AT, JOAN_AT } from '../hospital.ts'
import { STAND_UP_SPOT, STAY_SEATED_SPOT } from '../barfight.ts'
import { LINE_SPAWN, SERGEANT_AT, WOMAN_AT } from '../searchEli.ts'
import { angleTo } from '../world.ts'

const VALID_CLIPS = new Set<string>(clipIds)
const CEILING_MAX = 2.7
const OIL_PATTERN = /\boil\b/i

const checkMonotonic = (values: readonly number[], label: string): void => {
  for (let i = 1; i < values.length; i++) {
    assert.ok(values[i]! >= values[i - 1]!, `${label} not monotonic at index ${i}: ${values[i - 1]} -> ${values[i]}`)
  }
}

const playToEnd = (g0: ReturnType<typeof startFrom>, maxSteps = 2000): ReturnType<typeof startFrom> => {
  let g = g0
  for (let i = 0; i < maxSteps && g.cutscene; i++) g = tick(g, still, DT)
  assert.equal(g.cutscene, undefined, `cutscene ${g0.cutscene?.id} did not finish within ${maxSteps} steps`)
  return g
}

const pickSpot = (g: ReturnType<typeof startFrom>, id: string) => {
  const spot = available(g).find((s) => s.id === id)
  assert.ok(spot, `expected spot ${id} in ${g.space} at ${g.story.scene}`)
  const yaw = angleTo(g.pos, spot)
  return interact({ ...g, facing: yaw, view: yaw })
}

describe('Act 1 CutsceneSpecs — structural invariants', () => {
  test('every Act 1 cutscene is registered and valid', () => {
    assert.equal(ACT1_CUTSCENES.length, 19)
    for (const spec of ACT1_CUTSCENES) {
      assert.equal(hasCutscene(spec.id), true, `${spec.id} must be registered`)
      assert.equal(getCutscene(spec.id), spec)
      assert.ok(Number.isFinite(spec.duration) && spec.duration > 0, `${spec.id} duration`)
      assert.equal(spec.skippable, true, `${spec.id} must be skippable`)
      assert.ok(spec.space in spaces, `${spec.id} space ${spec.space}`)
      assert.ok(spec.camera.length > 0, `${spec.id} camera keys`)

      checkMonotonic(spec.camera.map((k) => k.at), `${spec.id}.camera`)
      checkMonotonic(spec.lines.map((l) => l.at), `${spec.id}.lines`)
      checkMonotonic(spec.cues.map((c) => c.at), `${spec.id}.cues`)

      const space = spaces[spec.space]
      const figureIds = new Set(space.figures.map((f) => f.id))
      const byActor = new Map<string, number[]>()
      for (const mark of spec.actors) {
        assert.ok(mark.actor === 'player' || figureIds.has(mark.actor), `${spec.id}: unknown actor ${mark.actor} in ${spec.space}`)
        if (mark.clip !== undefined) assert.ok(VALID_CLIPS.has(mark.clip), `${spec.id}: invalid clip ${mark.clip}`)
        const list = byActor.get(mark.actor)
        if (list) list.push(mark.at)
        else byActor.set(mark.actor, [mark.at])
      }
      for (const [actor, times] of byActor) checkMonotonic(times, `${spec.id}.actors.${actor}`)

      // Captions: concise, canon-safe (no oil rule violation), within [0, duration]
      for (const line of spec.lines) {
        assert.ok(line.speaker.trim().length > 0, `${spec.id}: empty speaker`)
        assert.ok(line.text.trim().length > 0, `${spec.id}: empty line text`)
        assert.ok(line.text.length <= 120, `${spec.id}: caption > 120 chars: ${line.text}`)
        assert.ok(!OIL_PATTERN.test(line.text), `${spec.id}: oil rule violation: ${line.text}`)
        assert.ok(line.at >= 0 && line.at + line.duration <= spec.duration + 1e-6, `${spec.id}: line out of duration`)
      }

      // Camera never clips underground; interior cameras stay inside room bounds & below ceiling
      const times = storyboardTimestamps(spec)
      for (const reduced of [false, true]) {
        for (const t of times) {
          const frame = evaluateCutscene(spec, t, { reduced })
          for (const v of [...frame.shot.eye, ...frame.shot.at, frame.fov]) {
            assert.ok(Number.isFinite(v), `${spec.id} @ t=${t} reduced=${reduced}: non-finite camera`)
          }
          assert.ok(frame.shot.eye[1] >= 0.5, `${spec.id} @ t=${t}: camera underground (${frame.shot.eye[1]})`)
          if (space.interior) {
            const hw = space.size.w / 2
            const hd = space.size.d / 2
            assert.ok(Math.abs(frame.shot.eye[0]) < hw, `${spec.id} @ t=${t}: eye.x ${frame.shot.eye[0]} outside ±${hw}`)
            assert.ok(Math.abs(frame.shot.eye[2]) < hd, `${spec.id} @ t=${t}: eye.z ${frame.shot.eye[2]} outside ±${hd}`)
            assert.ok(frame.shot.eye[1] < CEILING_MAX, `${spec.id} @ t=${t}: eye.y ${frame.shot.eye[1]} above ceiling`)
          }
        }
      }

      const endFrame = evaluateCutscene(spec, spec.duration)
      assert.equal(endFrame.done, true)
    }
  })

  test('a1_flood_plea sightlines stay clear of Wade and hold on the woman before cutting to the sergeant', () => {
    const distToSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => {
      const dx = bx - ax
      const dz = bz - az
      const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(px - (ax + dx * u), pz - (az + dz * u))
    }
    for (let t = 0; t < 7.2; t += 0.25) {
      const { eye, at } = evaluateCutscene(a1FloodPlea, t).shot
      assert.ok(distToSeg(LINE_SPAWN.x, LINE_SPAWN.z, eye[0], eye[2], WOMAN_AT.x, WOMAN_AT.z) >= 0.45, `Wade blocks woman at t=${t}`)
      assert.ok(Math.hypot(at[0] - WOMAN_AT.x, at[2] - WOMAN_AT.z) < 1.2, `camera drifted off woman/Wade at t=${t}`)
    }
    const sgt = evaluateCutscene(a1FloodPlea, 7.5).shot
    assert.ok(Math.hypot(sgt.at[0] - SERGEANT_AT.x, sgt.at[2] - SERGEANT_AT.z) < 0.5, 'Shot 3 must frame the sergeant')
  })
})

describe('Act 1 integration — cutscenes & diegetic actions match text-game canon', () => {
  test('a1_flood: woman plea cutscene skip matches natural handoff and exposes findEli / stayOnLine', () => {
    const start = startFrom('#path=1,1,1,1,1,1', '')
    const cut = interact(start)
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1FloodPlea.id)

    const natural = playToEnd(cut)
    const skipped = skipActiveCutscene(tick(cut, still, 1.5))
    assert.deepEqual(skipped.pos, natural.pos)
    assert.equal(skipped.facing, natural.facing)
    assert.equal(skipped.staged, natural.staged)
    assert.deepEqual(available(skipped).map((s) => s.id), ['findEli', 'stayOnLine'])

    const go = pickSpot(skipped, 'findEli')
    assert.deepEqual(go.story, replay([1, 1, 1, 1, 1, 1, 1]).at(-1))
    const stay = pickSpot(skipped, 'stayOnLine')
    assert.deepEqual(stay.story, replay([1, 1, 1, 1, 1, 1, 2]).at(-1))
  })

  test('a1_couple: porch cutscene hands off to takeSlip (helpTent) and sendSomebody', () => {
    const couple = startFrom('#path=1,1,1,1,1,1,1,1,1', '')
    const atPorch = { ...couple, pos: { x: 4.4, z: 93.5 }, facing: Math.PI / 2, view: Math.PI / 2 }
    const cut = interact(atPorch)
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1CouplePorch.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['takeSlip', 'sendSomebody'])

    const tent = pickSpot(staged, 'takeSlip')
    assert.equal(tent.story.scene, 'a1_errand')
    const third = pickSpot(staged, 'sendSomebody')
    assert.equal(third.story.scene, 'a1_eli')
  })

  test('a1_body & a1_knot: knot cutscene hands off to pointOutKnot and cutKnot without #panel', () => {
    const path = [1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1]
    const cabin = wait(startFrom(`#path=${path.join(',')}`, ''), (g) => focus(g)?.id === 'knot')
    const cut = interact(cabin)
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1BodyKnot.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['pointOutKnot', 'cutKnot'])

    const pointed = pickSpot(staged, 'pointOutKnot')
    assert.equal(pointed.story.scene, 'a1_knot')
    assert.equal(pointed.cutscene?.id, a1KnotEli.id)
    const lifted = skipActiveCutscene(pointed)
    assert.equal(lifted.story.scene, 'a1_ruling')
    assert.deepEqual(lifted.story, replay([...path, 1, 1]).at(-1))

    const silently = pickSpot(staged, 'cutKnot')
    assert.equal(silently.story.scene, 'a1_ruling')
    assert.deepEqual(silently.story, replay([...path, 2]).at(-1))
  })

  test('a1_ruling, a1_joan_ask, a1_joan_laugh: helpTent cutscenes and diegetic actions match canon', () => {
    const path = Array.from({ length: 16 }, () => 1)
    const ruling = startFrom(`#path=${path.join(',')}`, '')
    const cut = interact(walk(ruling, [[JOAN_AT.x, JOAN_AT.z + 0.9]]))
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1RulingTarp.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['askJoan', 'makeLaugh'])

    const asked = pickSpot(staged, 'askJoan')
    assert.equal(asked.cutscene?.id, a1JoanAsk.id)
    const lucyAsk = skipActiveCutscene(asked)
    assert.equal(lucyAsk.story.scene, 'a1_lucy')
    assert.deepEqual(lucyAsk.story, replay([...path, 1, 1]).at(-1))

    const laughed = pickSpot(staged, 'makeLaugh')
    assert.equal(laughed.cutscene, undefined)
    const atFlap = interact(walk(laughed, [[FLAP_AT.x, FLAP_AT.z - 1.0]]))
    assert.equal(atFlap.cutscene?.id, a1JoanLaugh.id)
    const lucyLaugh = skipActiveCutscene(atFlap)
    assert.equal(lucyLaugh.story.scene, 'a1_lucy')
    assert.deepEqual(lucyLaugh.story, replay([...path, 2, 1]).at(-1))
  })

  test('a1_lucy: office cutscene hands off to offerPhotos and noIdea diegetically', () => {
    const path = Array.from({ length: 18 }, () => 1)
    const office = startFrom(`#path=${path.join(',')}`, '')
    const cut = officeReach(office, 'lucy')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1LucyOffice.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['offerPhotos', 'noIdea'])

    const offer = pickSpot(staged, 'offerPhotos')
    assert.equal(offer.space, 'pan')
    assert.deepEqual(offer.story, replay([...path, 1]).at(-1))

    const refuse = pickSpot(staged, 'noIdea')
    assert.equal(refuse.space, 'pan')
    assert.deepEqual(refuse.story, replay([...path, 2]).at(-1))
  })

  test('a1_barfight: Hank speech cutscene hands off to live standUp / staySeated stool spots without #panel', () => {
    const pan = startFrom(`#path=${Array.from({ length: 19 }, () => 1).join(',')}`, '')
    const cut = interact(pan)
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1BarfightHank.id)
    const staged = skipActiveCutscene(cut)
    assert.equal(staged.panel, undefined)
    assert.deepEqual(available(staged).map((s) => s.id), [STAND_UP_SPOT.id, STAY_SEATED_SPOT.id])

    const gotUp = pickSpot(staged, STAND_UP_SPOT.id)
    assert.equal(gotUp.brawl?.opened, 'gotUp')
    const stayed = pickSpot(staged, STAY_SEATED_SPOT.id)
    assert.equal(stayed.brawl?.opened, 'stayedSeated')
  })

  test('a1_tank & a1_ashby: Decision 1 cell spots are untimed and deliberate, and Ashby bails Wade out via cutscene', () => {
    const path = Array.from({ length: 22 }, () => 1)
    const cell = startFrom(`#path=${path.join(',')}`, '')
    const cut = jailTalk(cell, 'barnette')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a1TankBarnette.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['coverEli', 'blameEli', 'sideCurly'])

    // Rule 3: waiting 60 seconds never forces a choice.
    const waited = Array.from({ length: 30 * 60 }).reduce<ReturnType<typeof startFrom>>((g) => tick(g, still, DT), staged)
    assert.deepEqual(waited.story, staged.story)

    const covered = pickSpot(staged, 'coverEli')
    assert.equal(covered.story.barfight, 'coverEli')
    const ashbyCut = jailTalk(covered, 'ashby')
    assert.equal(ashbyCut.panel, undefined)
    assert.equal(ashbyCut.cutscene?.id, a1AshbyBail.id)
    const letter = skipActiveCutscene(ashbyCut)
    assert.equal(letter.story.scene, 'a1_letter')
    assert.deepEqual(letter.story, replay([...path, 1, 1]).at(-1))
  })
})
