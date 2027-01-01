import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../../text-game/src/engine.ts'
import { initialState } from '../../../text-game/src/state.ts'
import type { SceneId, State } from '../../../text-game/src/types.ts'
import { clipIds } from '../cast.ts'
import { evaluateCutscene, getCutscene, hasCutscene, storyboardTimestamps } from '../cutscene.ts'
import {
  ACT4_CUTSCENES,
  a4AftermathCut,
  a4ChaseJumpCut,
  a4ChaseLogsCut,
  a4CurlyDead,
  a4CurlySilent,
  a4CurlyTalks,
  a4DefuseCapCut,
  a4DefuseCutCut,
  a4DefuseFreezeCut,
  a4DefuseIntro,
  a4EndBad,
  a4EndBest,
  a4EndGood,
  a4EndMiddle,
  a4IceJamBlown,
  a4IceJamStopped,
  a4JakeFlips,
  a4JakeSilent,
  a4NewsDottie,
  a4NewsEli,
  a4NewsLucy,
  a4OfferAshby,
  a4StruggleIntro,
  a4StruggleShoulderCut,
  a4StruggleTalkCut,
  a4TestifyClean,
  a4TestifyPaid,
  a4WireAlone,
  a4WireBacked,
} from './act4.ts'
import { available, interact, resume, skipActiveCutscene, still, tick } from '../prologue.ts'
import { startFrom } from '../start.ts'
import { spaces } from '../levels.ts'
import { ACT4_PATH } from '../../smoke/act4Plan.ts'
import { angleTo, vec } from '../world.ts'

const VALID_CLIPS = new Set<string>(clipIds)
const CEILING_MAX = 2.7
const DT = 1 / 30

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
  assert.ok(spot, `expected spot ${id} in ${g.space} at ${g.story.scene} (available: ${available(g).map((s) => s.id).join(', ')})`)
  const pos = vec(spot.x, spot.z - Math.min(0.2, spot.r / 2))
  const yaw = angleTo(pos, spot)
  return interact({ ...g, pos, facing: yaw, view: yaw })
}

const at = (scene: SceneId, over: Partial<State> = {}): State => ({ ...initialState, scene, ...over })

describe('Act 4 CutsceneSpecs — structural invariants', () => {
  test('every Act 4 cutscene is registered and valid', () => {
    assert.equal(ACT4_CUTSCENES.length, 29)
    for (const spec of ACT4_CUTSCENES) {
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

      // Captions: concise and within [0, duration].
      for (const line of spec.lines) {
        assert.ok(line.speaker.trim().length > 0, `${spec.id}: empty speaker`)
        assert.ok(line.text.trim().length > 0, `${spec.id}: empty line text`)
        assert.ok(line.text.length <= 120, `${spec.id}: caption > 120 chars: ${line.text}`)
        assert.ok(line.at >= 0 && line.at + line.duration <= spec.duration + 1e-6, `${spec.id}: line out of duration`)
      }

      // Camera never clips underground; interior cameras stay inside room bounds & below ceiling.
      const times = storyboardTimestamps(spec)
      const cx = space.center?.x ?? 0
      const cz = space.center?.z ?? 0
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
            assert.ok(Math.abs(frame.shot.eye[0] - cx) < hw, `${spec.id} @ t=${t}: eye.x ${frame.shot.eye[0]} outside ${cx}±${hw}`)
            assert.ok(Math.abs(frame.shot.eye[2] - cz) < hd, `${spec.id} @ t=${t}: eye.z ${frame.shot.eye[2]} outside ${cz}±${hd}`)
            assert.ok(frame.shot.eye[1] < CEILING_MAX, `${spec.id} @ t=${t}: eye.y ${frame.shot.eye[1]} above ceiling`)
          }
        }
      }

      const endFrame = evaluateCutscene(spec, spec.duration)
      assert.equal(endFrame.done, true)
    }
  })

  test('named exports cover all 29 Act 4 specs', () => {
    const named = [
      a4NewsLucy, a4NewsDottie, a4NewsEli,
      a4OfferAshby, a4WireBacked, a4WireAlone,
      a4CurlyTalks, a4CurlyDead, a4CurlySilent,
      a4JakeFlips, a4JakeSilent,
      a4IceJamStopped, a4IceJamBlown,
      a4ChaseJumpCut, a4ChaseLogsCut,
      a4StruggleIntro, a4StruggleShoulderCut, a4StruggleTalkCut,
      a4DefuseIntro, a4DefuseCapCut, a4DefuseCutCut, a4DefuseFreezeCut,
      a4AftermathCut,
      a4TestifyClean, a4TestifyPaid,
      a4EndBest, a4EndGood, a4EndMiddle, a4EndBad,
    ]
    assert.equal(named.length, ACT4_CUTSCENES.length)
  })
})

describe('Act 4 integration — cutscenes & diegetic actions match text-game canon', () => {
  test('a4_news: radio cutscene matches afterConfession companion and skip equals playToEnd', () => {
    const base = startFrom(`#path=${ACT4_PATH}`, '')
    assert.equal(base.story.scene, 'a4_news')
    assert.equal(base.space, 'breakupTown')
    assert.equal(base.panel, undefined)

    const lucyCut = pickSpot(base, 'radio')
    assert.equal(lucyCut.panel, undefined)
    assert.equal(lucyCut.cutscene?.id, a4NewsLucy.id)
    const natural = playToEnd(lucyCut)
    const skipped = skipActiveCutscene(tick(lucyCut, still, 1.5))
    assert.deepEqual(skipped.story, natural.story)
    assert.equal(skipped.story.scene, 'a4_offer')
    assert.equal(skipped.space, 'hotelLunch')

    const dottieCut = pickSpot(resume(at('a4_news', { afterConfession: 'turn' }), [1]), 'radio')
    assert.equal(dottieCut.cutscene?.id, a4NewsDottie.id)
    const eliCut = pickSpot(resume(at('a4_news', { afterConfession: 'walk' }), [1]), 'radio')
    assert.equal(eliCut.cutscene?.id, a4NewsEli.id)
  })

  test('a4_offer (Decision 6): untimed deliberate diegetic spots in hotelLunch match text-game canon', () => {
    const news = skipActiveCutscene(pickSpot(startFrom(`#path=${ACT4_PATH}`, ''), 'radio'))
    assert.equal(news.story.scene, 'a4_offer')
    assert.equal(news.space, 'hotelLunch')

    const cut = pickSpot(news, 'ashbyBooth')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a4OfferAshby.id)

    const natural = playToEnd(cut)
    const staged = skipActiveCutscene(tick(cut, still, 1.2))
    assert.deepEqual(staged.story, natural.story)
    assert.deepEqual(available(staged).map((s) => s.id), ['takeOffer', 'refuseOffer', 'fakeOffer'])

    // Rule 3: waiting 60 seconds never forces a moral choice.
    const waited = Array.from({ length: 30 * 60 }).reduce<ReturnType<typeof startFrom>>((g) => tick(g, still, DT), staged)
    assert.deepEqual(waited.story, staged.story)

    const path = news.path
    const take = pickSpot(staged, 'takeOffer')
    assert.deepEqual(take.story, replay([...path, 1]).at(-1))
    const refuse = pickSpot(staged, 'refuseOffer')
    assert.deepEqual(refuse.story, replay([...path, 2]).at(-1))
    const fake = pickSpot(staged, 'fakeOffer')
    assert.deepEqual(fake.story, replay([...path, 3]).at(-1))
    assert.equal(fake.story.scene, 'a4_wire')
  })

  test('a4_wire, a4_curly & a4_jake select the exact branch cutscene without #panel', () => {
    const wireBacked = pickSpot(resume(at('a4_wire', { afterConfession: 'stay', eliTrespass: 'quiet', offer: 'fake' }), [1]), 'ashbyBooth')
    assert.equal(wireBacked.cutscene?.id, a4WireBacked.id)
    assert.equal(skipActiveCutscene(wireBacked).story.scene, 'a4_curly')

    const wireAlone = pickSpot(resume(at('a4_wire', { afterConfession: 'walk', offer: 'fake' }), [1]), 'ashbyBooth')
    assert.equal(wireAlone.cutscene?.id, a4WireAlone.id)

    assert.equal(pickSpot(resume(at('a4_curly', { curlyPlan: 'warn' }), [1]), 'visiting').cutscene?.id, a4CurlyTalks.id)
    assert.equal(pickSpot(resume(at('a4_curly', { curlyPlan: 'ignore' }), [1]), 'visiting').cutscene?.id, a4CurlyDead.id)
    assert.equal(pickSpot(resume(at('a4_curly', { curlyPlan: 'confront' }), [1]), 'visiting').cutscene?.id, a4CurlySilent.id)

    assert.equal(pickSpot(resume(at('a4_jake', { sharedWreck: true }), [1]), 'jake').cutscene?.id, a4JakeFlips.id)
    assert.equal(pickSpot(resume(at('a4_jake', { sharedWreck: false }), [1]), 'jake').cutscene?.id, a4JakeSilent.id)
  })

  test('a4_testify (Decision 7) and epilogue: untimed courthouse steps choice hands off to epilogue cutscene', () => {
    const court = resume(at('a4_testify', { afterConfession: 'stay', offer: 'fake', sharedWreck: true }), [1])
    assert.equal(court.space, 'courthouse')
    const cut = pickSpot(court, 'courthouseSteps')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a4TestifyClean.id)

    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['testifyDoors', 'silentWalk'])

    // Rule 3: waiting 60 seconds never forces Decision 7.
    const waited = Array.from({ length: 30 * 60 }).reduce<ReturnType<typeof startFrom>>((g) => tick(g, still, DT), staged)
    assert.deepEqual(waited.story, staged.story)

    // Paid variant plays a4_testify_paid.
    const paid = pickSpot(resume(at('a4_testify', { offer: 'take' }), [1]), 'courthouseSteps')
    assert.equal(paid.cutscene?.id, a4TestifyPaid.id)

    // Walking through the courthouse doors fires testify and starts the epilogue cutscene on the courthouse steps.
    const end = pickSpot(staged, 'testifyDoors')
    assert.equal(end.story.scene, 'end')
    assert.equal(end.story.testified, true)
    assert.ok(end.cutscene && [a4EndBest.id, a4EndGood.id, a4EndMiddle.id, a4EndBad.id].includes(end.cutscene.id))
    const done = skipActiveCutscene(end)
    assert.equal(done.cutscene, undefined)
    assert.ok(done.panel?.buttons.some((b) => b.id === 'restart'), 'epilogue cutscene hands off to end card with restart')
  })
})
