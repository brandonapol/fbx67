import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import type { CutsceneSpec } from './cutscene.ts'
import {
  cutsceneFade,
  cutscenes,
  easeValue,
  evaluateCutscene,
  firedCues,
  getCutscene,
  hasCutscene,
  headYawDeg,
  isCutsceneDone,
  listCutscenes,
  registerCutscene,
  skipCutscene,
  startCutscene,
  stepCutscene,
  storyboardTimestamps,
  unregisterCutscene,
} from './cutscene.ts'
import { FOV } from './camera.ts'
import { available, beginCutscene, focus, handoffCutscene, skipActiveCutscene, start, still, tick } from './prologue.ts'
import { stepAtPace } from './pace.ts'
import { cutsceneParam, startFrom } from './start.ts'
import { firstScreen } from './frontEnd.ts'
import { vec } from './world.ts'

const approx = (actual: number, expected: number, eps = 1e-6, msg?: string): void => {
  assert.ok(Math.abs(actual - expected) <= eps, `${msg ? `${msg}: ` : ''}expected ${actual} to be within ${eps} of ${expected}`)
}

const sampleSpec = (overrides: Partial<CutsceneSpec> = {}): CutsceneSpec => ({
  id: 'test_bar_intro',
  space: 'bar',
  duration: 6,
  skippable: true,
  camera: [
    { at: 0, shot: { eye: [0, 2, 6], at: [0, 1, 0] }, fov: 36 },
    { at: 2, shot: { eye: [2, 2, 4], at: [0, 1.4, -1] }, fov: 40, ease: 'linear' },
    { at: 4, shot: { eye: [4, 1.8, 2], at: [-1, 1.4, -2] }, fov: 32, ease: 'smooth' },
    { at: 5, shot: { eye: [-2, 1.7, 1], at: [1, 1.4, -2] }, ease: 'cut' },
  ],
  actors: [
    { at: 0, actor: 'player', pos: vec(0, 3), facing: Math.PI, clip: 'idle', lookAt: 'curly' },
    { at: 2, actor: 'player', pos: vec(0, 1), facing: Math.PI, move: 'walk', lookAt: 'curly' },
    { at: 4, actor: 'player', pos: vec(0, 1), facing: -Math.PI * 0.75, move: 'walk', clip: 'talk', lookAt: [1, 1.5, -2] },
    { at: 0, actor: 'curly', pos: vec(1, -2), facing: 0, activity: 'sitDrink', lookAt: 'player' },
    { at: 3, actor: 'curly', pos: vec(1, -2), facing: 0.2, clip: 'wave', lookAt: 'player' },
  ],
  lines: [
    { at: 0.5, duration: 2.0, speaker: 'Curly', text: 'Grab a stool, Owen.' },
    { at: 3.0, duration: 2.5, speaker: 'Owen', text: 'Long drive from the camp.' },
  ],
  cues: [
    { at: 0, kind: 'sfx', id: 'door_bell' },
    { at: 0, kind: 'prop', id: 'glass_on_bar', value: true },
    { at: 2.0, kind: 'sfx', id: 'chair_scrape' },
    { at: 4.5, kind: 'prop', id: 'glass_on_bar', value: false },
    { at: 5.0, kind: 'fade', id: 'out', value: 0.75 },
    { at: 5.5, kind: 'light', id: 'warmth', value: 0.9 },
  ],
  handoff: {
    playerPos: vec(0, 1),
    playerFacing: -Math.PI * 0.75,
  },
  ...overrides,
})

const withRegistered = (spec: CutsceneSpec, fn: () => void): void => {
  registerCutscene(spec)
  try {
    fn()
  } finally {
    unregisterCutscene(spec.id)
  }
}

describe('cutscene evaluation — camera tracks', () => {
  test('clamps t <= 0 and t >= duration and reports done accurately', () => {
    const spec = sampleSpec()
    const before = evaluateCutscene(spec, -3)
    const atZero = evaluateCutscene(spec, 0)
    assert.deepEqual(before.shot, atZero.shot)
    assert.equal(before.t, 0)
    assert.equal(before.done, false)

    const atEnd = evaluateCutscene(spec, 6)
    const pastEnd = evaluateCutscene(spec, 12)
    assert.equal(atEnd.t, 6)
    assert.equal(atEnd.done, true)
    assert.equal(pastEnd.t, 6)
    assert.equal(pastEnd.done, true)
    assert.deepEqual(atEnd.shot, pastEnd.shot)
    assert.deepEqual(atEnd.shot, { eye: [-2, 1.7, 1], at: [1, 1.4, -2] })
    assert.equal(atEnd.fov, FOV)
  })

  test('supports linear, smoothstep, inOut interpolation, and hard cuts', () => {
    const spec = sampleSpec()

    // Linear segment [0, 2] at t = 1 -> exact midpoint
    const midLinear = evaluateCutscene(spec, 1)
    approx(midLinear.shot.eye[0], 1)
    approx(midLinear.shot.eye[2], 5)
    approx(midLinear.shot.at[1], 1.2)
    approx(midLinear.fov, 38)

    // Smoothstep segment [2, 4] at t = 2.5 (u = 0.25 -> smoothstep = 0.15625)
    const qSmooth = evaluateCutscene(spec, 2.5)
    const k = easeValue('smooth', 0.25)
    approx(k, 0.15625)
    approx(qSmooth.shot.eye[0], 2 + (4 - 2) * k)
    approx(qSmooth.fov, 40 + (32 - 40) * k)

    // Hard cut segment [4, 5] holds key@4 until t = 5, then jumps
    const beforeCut = evaluateCutscene(spec, 4.99)
    assert.deepEqual(beforeCut.shot, { eye: [4, 1.8, 2], at: [-1, 1.4, -2] })
    const atCut = evaluateCutscene(spec, 5.0)
    assert.deepEqual(atCut.shot, { eye: [-2, 1.7, 1], at: [1, 1.4, -2] })

    // inOut easing is strictly monotonic and symmetric around 0.5
    approx(easeValue('inOut', 0), 0)
    approx(easeValue('inOut', 0.5), 0.5)
    approx(easeValue('inOut', 1), 1)
    assert.ok(easeValue('inOut', 0.25) < 0.25)
    assert.ok(easeValue('inOut', 0.75) > 0.75)
  })

  test('reduced-motion mode snaps eased camera moves to hard cuts without NaN', () => {
    const spec = sampleSpec()
    const midReduced = evaluateCutscene(spec, 1, { reduced: true })
    assert.deepEqual(midReduced.shot, spec.camera[0]!.shot)
    assert.equal(midReduced.fov, 36)

    const atSecondKey = evaluateCutscene(spec, 2, { reduced: true })
    assert.deepEqual(atSecondKey.shot, spec.camera[1]!.shot)
    assert.equal(atSecondKey.fov, 40)

    for (const v of [...midReduced.shot.eye, ...midReduced.shot.at, midReduced.fov]) {
      assert.ok(Number.isFinite(v))
    }
  })
})

describe('cutscene evaluation — actor tracks', () => {
  test('interpolates walk position, shortest-angle facing, speed, and clip selection', () => {
    const spec = sampleSpec()

    // Mid-walk [0, 2]: player walks from (0, 3) to (0, 1) -> speed = 1 m/s
    const f1 = evaluateCutscene(spec, 1)
    const player1 = f1.actors.find((a) => a.actor === 'player')!
    approx(player1.pos.x, 0)
    approx(player1.pos.z, 2)
    approx(player1.speed, 1.0)
    assert.equal(player1.clip, 'idle', 'explicit clip on prev mark is respected')

    // Walking without explicit clip infers 'walk'
    const walkSpec = sampleSpec({
      actors: [
        { at: 0, actor: 'wade', pos: vec(0, 0), facing: 3.0 },
        { at: 2, actor: 'wade', pos: vec(0, 2.8), facing: -3.0, move: 'walk' },
      ],
    })
    const midWalk = evaluateCutscene(walkSpec, 1)
    const wade = midWalk.actors[0]!
    approx(wade.pos.z, 1.4)
    approx(wade.speed, 1.4)
    assert.equal(wade.clip, 'walk')
    // Shortest angle from +3.0 to -3.0 crosses +PI (not 0)
    approx(Math.abs(Math.atan2(Math.sin(wade.facing), Math.cos(wade.facing))), Math.PI, 1e-5)

    // Stationary actor with activity infers clip from activity
    const curly0 = evaluateCutscene(spec, 0).actors.find((a) => a.actor === 'curly')!
    assert.equal(curly0.clip, 'sitDrink')
    assert.equal(curly0.speed, 0)

    // Explicit clip at later mark takes over
    const curly3 = evaluateCutscene(spec, 3).actors.find((a) => a.actor === 'curly')!
    assert.equal(curly3.clip, 'wave')
  })

  test('resolves actor-to-actor and world lookAt targets and clamps headYawDeg', () => {
    const spec = sampleSpec()
    const f0 = evaluateCutscene(spec, 0)
    const player = f0.actors.find((a) => a.actor === 'player')!
    assert.equal(player.lookAtActor, 'curly')
    assert.deepEqual(player.lookAt, [1, 1.6, -2])

    const f4 = evaluateCutscene(spec, 4)
    const player4 = f4.actors.find((a) => a.actor === 'player')!
    assert.equal(player4.lookAtActor, undefined)
    assert.deepEqual(player4.lookAt, [1, 1.5, -2])

    // Directly ahead -> 0 deg
    approx(headYawDeg(vec(0, 0), 0, [0, 1.6, 5]), 0)
    // Directly to the right (facing +z, target +x) -> clamped to +45 deg
    approx(headYawDeg(vec(0, 0), 0, [5, 1.6, 0]), 45)
    // Behind -> clamped to maxDeg
    assert.ok(Math.abs(headYawDeg(vec(0, 0), 0, [0.1, 1.6, -5], 45)) <= 45)
  })
})

describe('cutscene evaluation — subtitles and world cues', () => {
  test('activates subtitle lines only within [at, at + duration) and clears at gaps and end', () => {
    const spec = sampleSpec()
    assert.equal(evaluateCutscene(spec, 0.2).line, undefined, 'before first line')
    assert.equal(evaluateCutscene(spec, 0.5).line?.speaker, 'Curly', 'start of first line')
    assert.equal(evaluateCutscene(spec, 2.49).line?.text, 'Grab a stool, Owen.')
    assert.equal(evaluateCutscene(spec, 2.5).line, undefined, 'gap between lines')
    assert.equal(evaluateCutscene(spec, 2.99).line, undefined, 'still in gap')
    assert.equal(evaluateCutscene(spec, 3.0).line?.speaker, 'Owen', 'start of second line')
    assert.equal(evaluateCutscene(spec, 5.5).line, undefined, 'after second line')
    assert.equal(evaluateCutscene(spec, 6.0).line, undefined, 'clear at end')
  })

  test('evaluates cumulative fade/prop/light cues and edge-triggered firedCues', () => {
    const spec = sampleSpec()
    const f0 = evaluateCutscene(spec, 0)
    assert.equal(f0.fade, 0)
    assert.equal(f0.props.glass_on_bar, true)

    const f5 = evaluateCutscene(spec, 5.5)
    assert.equal(f5.fade, 0.75)
    assert.equal(f5.props.glass_on_bar, false)
    assert.equal(f5.light.warmth, 0.9)

    // Edge-triggered cues on first step include at === 0
    const firstStep = firedCues(spec, -1, 0.1)
    assert.deepEqual(
      firstStep.map((c) => c.id),
      ['door_bell', 'glass_on_bar'],
    )

    // Skip mode omits transient sfx cues while keeping state-affecting cues
    const skipped = firedCues(spec, 0.1, 6, { skip: true })
    assert.ok(!skipped.some((c) => c.kind === 'sfx'))
    assert.deepEqual(
      skipped.map((c) => c.id),
      ['glass_on_bar', 'out', 'warmth'],
    )
  })
})

describe('cutscene runtime stepping, skip, handoff, and preview hooks', () => {
  test('stepCutscene advances deterministically and skipCutscene jumps to end for skippable specs', () => {
    const spec = sampleSpec()
    withRegistered(spec, () => {
      assert.equal(hasCutscene(spec.id), true)
      assert.ok(listCutscenes().includes(spec.id))
      assert.equal(getCutscene(spec.id), spec)

      let st = startCutscene(spec.id)
      assert.equal(st.t, 0)
      assert.equal(st.prevT, -1)
      assert.equal(isCutsceneDone(st), false)

      st = stepCutscene(st, 1.5)
      assert.equal(st.prevT, 0)
      assert.equal(st.t, 1.5)
      assert.equal(cutsceneFade(st), 0)

      const skipped = skipCutscene(st)
      assert.equal(skipped.t, spec.duration)
      assert.equal(skipped.skipped, true)
      assert.equal(isCutsceneDone(skipped), true)
      assert.equal(cutsceneFade(skipped), 0.75)

      // End frame after skip equals end frame after normal playback
      const endNatural = evaluateCutscene(spec, spec.duration)
      const endSkipped = evaluateCutscene(spec, skipped.t)
      assert.deepEqual(endSkipped, endNatural)
    })
    assert.equal(hasCutscene(spec.id), false)
  })

  test('non-skippable cutscene ignores skipCutscene', () => {
    const spec = sampleSpec({ id: 'test_unskippable', skippable: false })
    withRegistered(spec, () => {
      const st = stepCutscene(startCutscene(spec.id), 1)
      const after = skipCutscene(st)
      assert.deepEqual(after, st)
      assert.equal(isCutsceneDone(after), false)
    })
  })

  test('prologue integration: beginCutscene, tick, skipActiveCutscene, handoff, and pace(0)', () => {
    const spec = sampleSpec({ id: 'test_prologue_integration' })
    withRegistered(spec, () => {
      const g0 = beginCutscene(start(), spec.id)
      assert.equal(g0.space, 'bar')
      assert.equal(g0.panel, undefined)
      assert.ok(g0.cutscene)
      assert.deepEqual(available(g0), [])
      assert.equal(focus(g0), undefined)

      // pace(0) freezes cutscene progression completely
      const frozen = stepAtPace(g0, 0, (cur) => tick(cur, still, 0.5))
      assert.equal(frozen.cutscene?.t, 0)

      // Normal stepping advances cleanly and hands off at duration
      let g = g0
      for (let i = 0; i < 60; i++) g = tick(g, still, 0.1)
      assert.equal(g.cutscene, undefined)
      assert.deepEqual(g.pos, spec.handoff.playerPos)
      assert.equal(g.facing, spec.handoff.playerFacing)

      // Skipping mid-cutscene lands at the exact same handoff state
      const mid = tick(g0, still, 1.2)
      const skipped = skipActiveCutscene(mid)
      assert.equal(skipped.cutscene, undefined)
      assert.deepEqual(skipped.pos, spec.handoff.playerPos)
      assert.equal(skipped.facing, spec.handoff.playerFacing)
    })
  })

  test('handoff.note auto-advances story when accepted by current scene', () => {
    const spec = sampleSpec({
      id: 'test_handoff_note',
      duration: 1,
      handoff: { playerPos: vec(0, 1), playerFacing: Math.PI, note: 'texas' },
    })
    withRegistered(spec, () => {
      const g0 = beginCutscene(start(), spec.id)
      assert.equal(g0.story.scene, 'p_bar')
      const handed = handoffCutscene(g0)
      assert.equal(handed.story.scene, 'p_talk_texas')
      assert.equal(handed.cutscene?.id, 'p_talk_texas')
    })
  })

  test('?cutscene=<id>&t=<sec> preview hook parses query, enters play screen, and holds preview timestamp', () => {
    const spec = sampleSpec({ id: 'test_preview_hook' })
    assert.deepEqual(cutsceneParam('?cutscene=test_preview_hook&t=2.5'), { id: 'test_preview_hook', t: 2.5 })
    assert.deepEqual(cutsceneParam('?cutscene=test_preview_hook'), { id: 'test_preview_hook' })
    assert.equal(cutsceneParam('?test=1'), undefined)
    assert.equal(firstScreen('', '?cutscene=test_preview_hook&t=1'), 'play')

    withRegistered(spec, () => {
      const preview = startFrom('', '?cutscene=test_preview_hook&t=2.5')
      assert.equal(preview.space, 'bar')
      assert.equal(preview.cutscene?.id, 'test_preview_hook')
      assert.equal(preview.cutscene?.t, 2.5)
      assert.equal(preview.cutscene?.preview, true)
      // Preview mode holds t across ticks
      const ticked = tick(preview, still, 1.0)
      assert.equal(ticked.cutscene?.t, 2.5)

      // Omitting t plays live from 0
      const live = startFrom('', '?cutscene=test_preview_hook')
      assert.equal(live.cutscene?.t, 0)
      assert.equal(live.cutscene?.preview, undefined)
      assert.equal(tick(live, still, 0.5).cutscene?.t, 0.5)
    })

    // Unknown cutscene shows an error panel
    const missing = startFrom('', '?cutscene=does_not_exist')
    assert.equal(missing.panel?.kind, 'error')
    assert.match(missing.panel!.text, /does_not_exist/)
  })

  test('storyboardTimestamps covers keyframes, eased midpoints, and end', () => {
    const spec = sampleSpec()
    // keys at 0, 2 (linear -> mid 1), 4 (smooth -> mid 3), 5 (cut -> no mid), end 6
    assert.deepEqual(storyboardTimestamps(spec), [0, 1, 2, 3, 4, 5, 6])
  })

  test('cutscenes registry loads the Prologue cutscenes by default', () => {
    assert.ok(cutscenes.size >= 9)
    assert.equal(hasCutscene('p_bar_intro'), true)
    assert.equal(hasCutscene('p_end_porch'), true)
  })
})
