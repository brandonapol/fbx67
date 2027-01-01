import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../../text-game/src/engine.ts'
import { menu } from '../../../text-game/src/story.ts'
import { clipIds } from '../cast.ts'
import type { CutsceneSpec } from '../cutscene.ts'
import { evaluateCutscene, getCutscene, hasCutscene, storyboardTimestamps } from '../cutscene.ts'
import { PROLOGUE_CUTSCENES, pBarIntro, pBoardingLandlady, pCampArrival, pDockGreeting, pEndPorch, pLetterSeal, pTalkMunitions, pTalkRound, pTalkTexas } from './prologue.ts'
import { available, focus, interact, press, skipActiveCutscene, start, still, tick } from '../prologue.ts'
import { DT, back, downstairs, hold, holdWhenSafe, leaveBar, rideOut, routes, talk, toBed, toHall, toPostBox, toRoom, toSkiff, typeOut, walk, walkLeg, writeLetter } from '../drive.ts'
import { spaces } from '../levels.ts'
import { faceSeen, manAt } from '../skiff.ts'
import { legs } from '../downtown.ts'
import { SPRUCE_IN_CAMP, WILLOWS } from '../campGround.ts'

const VALID_CLIPS = new Set<string>(clipIds)
const CEILING_MAX = 2.7
const OIL_PATTERN = /\boil\b/i

const checkMonotonic = (values: readonly number[], label: string): void => {
  for (let i = 1; i < values.length; i++) {
    assert.ok(values[i]! >= values[i - 1]!, `${label} not monotonic at index ${i}: ${values[i - 1]} -> ${values[i]}`)
  }
}

const playToEnd = (g0: ReturnType<typeof start>, maxSteps = 2000): ReturnType<typeof start> => {
  let g = g0
  for (let i = 0; i < maxSteps && g.cutscene; i++) g = tick(g, still, DT)
  assert.equal(g.cutscene, undefined, `cutscene ${g0.cutscene?.id} did not finish within ${maxSteps} steps`)
  return g
}

describe('Prologue CutsceneSpecs — structural invariants', () => {
  test('every Prologue cutscene is registered and valid', () => {
    assert.equal(PROLOGUE_CUTSCENES.length, 9)
    for (const spec of PROLOGUE_CUTSCENES) {
      assert.equal(hasCutscene(spec.id), true, `${spec.id} must be registered`)
      assert.equal(getCutscene(spec.id), spec)
      assert.ok(Number.isFinite(spec.duration) && spec.duration > 0, `${spec.id} duration`)
      assert.equal(spec.skippable, true, `${spec.id} must be skippable`)
      assert.ok(spec.space in spaces, `${spec.id} space ${spec.space}`)
      assert.ok(spec.camera.length > 0, `${spec.id} camera keys`)

      checkMonotonic(spec.camera.map((k) => k.at), `${spec.id}.camera`)
      checkMonotonic(spec.lines.map((l) => l.at), `${spec.id}.lines`)
      checkMonotonic(spec.cues.map((c) => c.at), `${spec.id}.cues`)

      // Per-actor monotonic timestamps and valid actor/clip ids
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

      // Lines: concise, canon-safe (no oil rule violation), within [0, duration]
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

  test('p_end_porch camera never exposes the hooded man face across its entire duration', () => {
    const man = manAt(0)
    for (let t = 0; t <= pEndPorch.duration; t += 0.25) {
      const f = evaluateCutscene(pEndPorch, t)
      assert.equal(faceSeen(f.shot.eye, man), false, `faceSeen at t=${t}: eye=${f.shot.eye.join(',')}`)
    }
  })

  test('p_camp_arrival camera stays clear of willow thickets and camp spruce across its duration', () => {
    for (let t = 0; t <= pCampArrival.duration; t += 0.25) {
      const { eye } = evaluateCutscene(pCampArrival, t).shot
      for (const w of WILLOWS) {
        const dx = Math.max(0, Math.abs(eye[0] - w.x) - w.w / 2)
        const dz = Math.max(0, Math.abs(eye[2] - w.z) - w.d / 2)
        assert.ok(Math.hypot(dx, dz) >= 0.8, `p_camp_arrival @ t=${t}: eye ${eye.join(',')} too close to willow at (${w.x},${w.z})`)
      }
      for (const s of SPRUCE_IN_CAMP) {
        assert.ok(Math.hypot(eye[0] - s.x, eye[2] - s.z) >= 1.2, `p_camp_arrival @ t=${t}: eye ${eye.join(',')} too close to spruce at (${s.x},${s.z})`)
      }
    }
  })
})

describe('Prologue integration — cutscenes & diegetic actions match text-game canon', () => {
  test('p_bar_intro plays on start() without a #panel, and skip matches natural handoff', () => {
    const g0 = start()
    assert.equal(g0.panel, undefined)
    assert.equal(g0.cutscene?.id, pBarIntro.id)
    assert.deepEqual(available(g0), [])

    const natural = playToEnd(g0)
    const skipped = skipActiveCutscene(tick(g0, still, 1.5))
    assert.equal(natural.cutscene, undefined)
    assert.equal(skipped.cutscene, undefined)
    assert.deepEqual(skipped.pos, natural.pos)
    assert.equal(skipped.facing, natural.facing)
    assert.deepEqual(available(skipped).map((i) => i.id).sort(), ['hank', 'jukebox', 'munitions', 'wade'])
  })

  test('each diegetic bar action (wade/texas, munitions, hank/round) fires the exact text-game note and plays its table-talk cutscene', () => {
    const bar = skipActiveCutscene(start())

    // Texas via Wade
    const atWade = walk(bar, [[1.6, 3.2]])
    assert.equal(focus(atWade)?.id, 'wade')
    const tx = interact(atWade)
    assert.equal(tx.panel, undefined)
    assert.equal(tx.story.scene, 'p_talk_texas')
    assert.equal(tx.cutscene?.id, pTalkTexas.id)
    assert.deepEqual(tx.story, replay([1]).at(-1))
    const txDone = skipActiveCutscene(tx)
    assert.deepEqual(available(txDone).map((i) => i.id).sort(), ['door', 'jukebox'])

    // Munitions via table manual
    const atMun = walk(bar, [[1.3, 1.0]])
    assert.equal(focus(atMun)?.id, 'munitions')
    const mun = interact(atMun)
    assert.equal(mun.panel, undefined)
    assert.equal(mun.story.scene, 'p_talk_munitions')
    assert.equal(mun.cutscene?.id, pTalkMunitions.id)
    assert.deepEqual(mun.story, replay([2]).at(-1))

    // Round via holding at Hank
    const atHank = walk(bar, [[-1.5, -2.2]])
    assert.equal(focus(atHank)?.id, 'hank')
    const rnd = hold(atHank)
    assert.equal(rnd.panel, undefined)
    assert.equal(rnd.story.scene, 'p_talk_round')
    assert.equal(rnd.cutscene?.id, pTalkRound.id)
    assert.deepEqual(rnd.story, replay([3]).at(-1))
  })

  test('boarding house landlady plays p_boarding_landlady cutscene without #panel or story change', () => {
    const hall = toHall(talk(start(), 'texas'))
    const g = interact(walk(hall, [[0, 3.4], [-2.4, 3.4]]))
    assert.equal(g.panel, undefined)
    assert.equal(g.cutscene?.id, pBoardingLandlady.id)
    const after = skipActiveCutscene(g)
    assert.equal(after.cutscene, undefined)
    assert.deepEqual(after.story, hall.story)
  })

  test('folding the letter plays p_letter_seal cutscene and hands off with bed ready', () => {
    const room = toRoom(talk(start(), 'texas'))
    const doneTyping = typeOut(interact(walk(room, [[0.6, -0.4], [0.6, -1.0]])))
    const sealing = press(doneTyping, 'fold')
    assert.equal(sealing.panel, undefined)
    assert.equal(sealing.letter, 'folded')
    assert.equal(sealing.cutscene?.id, pLetterSeal.id)
    const after = skipActiveCutscene(sealing)
    assert.equal(after.cutscene, undefined)
    assert.equal(after.letter, 'folded')
    assert.deepEqual(available(after).map((i) => i.id), ['bed'])
  })

  test('floatDock plays p_dock_greeting and hands off directly to flight with fly or keep note', () => {
    const morning = toBed(writeLetter(toRoom(talk(start(), 'texas'))))

    // Mailed path -> fly
    const mailedDock = walkLeg(morning)
    assert.equal(mailedDock.panel, undefined)
    assert.equal(mailedDock.cutscene?.id, pDockGreeting.id)
    assert.equal(mailedDock.story.scene, 'p_dock')
    const aloftFly = skipActiveCutscene(mailedDock)
    assert.equal(aloftFly.cutscene, undefined)
    assert.equal(aloftFly.story.scene, 'p_camp')
    assert.equal(aloftFly.story.owenLetter, 'mailed')
    assert.equal(typeof aloftFly.flight, 'number')

    // Unmailed path -> keep
    const keptDock = interact(walk(morning, legs[1]!.route))
    assert.equal(keptDock.panel, undefined)
    assert.equal(keptDock.cutscene?.id, pDockGreeting.id)
    const aloftKeep = playToEnd(keptDock)
    assert.equal(aloftKeep.story.scene, 'p_camp')
    assert.equal(aloftKeep.story.owenLetter, 'kept')
    assert.equal(typeof aloftKeep.flight, 'number')

    // Skipping flight lands at camp and triggers p_camp_arrival
    const campIntro = interact(aloftFly)
    assert.equal(campIntro.space, 'camp')
    assert.equal(campIntro.cutscene?.id, pCampArrival.id)
    const campReady = skipActiveCutscene(campIntro)
    assert.equal(campReady.cutscene, undefined)
    assert.equal(campReady.t, 0)
    assert.deepEqual(available(campReady).map((i) => i.id).sort(), ['cache', 'marker', 'stove'])
  })

  test('p_end plays p_end_porch on stepping onto the porch, and skiff boards directly without #panel', () => {
    const morning = toBed(writeLetter(toRoom(talk(start(), 'texas'))))
    const camp = skipActiveCutscene(interact(skipActiveCutscene(walkLeg(morning))))
    const hidden = holdWhenSafe(walk(camp, routes.stove))
    const roomFlood = interact(walk(hidden, back('stove')))
    const hall = downstairs(roomFlood)
    const porchIntro = interact(walk(hall, [[0.2, 2.0], [0, 5.6]]))
    assert.equal(porchIntro.space, 'flood')
    assert.equal(porchIntro.panel, undefined)
    assert.equal(porchIntro.cutscene?.id, pEndPorch.id)
    assert.equal(porchIntro.story.scene, 'p_end')

    const porch = skipActiveCutscene(porchIntro)
    const aboard = toSkiff(porch)
    assert.equal(aboard.panel, undefined, 'boarding the skiff has no modal #panel gate')
    assert.equal(aboard.story.scene, 'a1_flood')
    assert.equal(typeof aboard.ride, 'number')
    assert.deepEqual(aboard.story, replay([1, 1, 1, 1, 1, 1]).at(-1))

    const end = rideOut(aboard)
    assert.equal(end.panel?.kind, 'end')
    assert.equal(menu(aboard.story).act, 'Act 1: Flood')
  })
})
