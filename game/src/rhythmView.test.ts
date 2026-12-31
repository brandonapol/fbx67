import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as pc from 'playcanvas'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { starts } from '../smoke/starts.ts'
import { replay } from '../../text-game/src/engine.ts'
import type { SceneId } from '../../text-game/src/types.ts'
import { BEAT, COVER, LEAD, TOLLIVER_AT, WINDOW, beatAt, sit, step, strum } from './hotelBar.ts'
import type { Game } from './prologue.ts'
import { canLight, interact, playerMotion, press, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { barCueOf, guitarPose, skiCueOf, strumming, tolliverYaw } from './rhythmView.ts'
import { stealthOf } from './stealthView.ts'
import { GET_UP, WINDOW_CLOSE, WINDOW_OPEN, WOBBLE, gradeAt, setOff, terrainOf } from './skiing.ts'
import type { DrawPrimitive } from './skiView.ts'
import { attachSkis, skiPose } from './skiView.ts'
import { attachGuitar } from './render.ts'
import { clipFor } from './cast.ts'
import { angleTo, vec } from './world.ts'

// Regression tests for #542:
// - canLight suppression during hotelBar guitar songs and Act 3 skiing
// - Hotel bar guitar prop, strum animation, beat/groove/hush/stare cues, and Tolliver's gaze
// - Act 3 wooden skis & bamboo poles attachment, ski pose feedback, and flats kick-glide/wobble/fall cues

const pathTo = (scene: SceneId): readonly number[] => {
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 40) throw new Error(`no first-choice path to ${scene}`)
    path.push(1)
  }
  return path
}

const inHotelBar = (): Game => {
  const p = [...pathTo('a2_hotel'), 1]
  return startFrom(`#path=${p.join(',')}`, '')
}

const seatedSong = (): Game => {
  const g = inHotelBar()
  assert.ok(g.bar)
  return { ...g, bar: sit(g.bar, 'boothStool'), pos: vec(3.3, 4.1), facing: Math.PI, view: Math.PI }
}

const onSkis = (): Game => {
  const skiPath = starts.find((s) => s.scene === 'a3_ski_down')!.path
  return startFrom(`#path=${skiPath}`, '')
}

const stubDraw: DrawPrimitive = (parent, type, _hex, pos, size) => {
  const e = new pc.Entity(type)
  e.setLocalPosition(pos[0], pos[1], pos[2])
  e.setLocalScale(size[0], size[1], size[2])
  parent.addChild(e)
  return e
}

test('canLight is false during active hotelBar songs and during Act 3 skiing (#542)', () => {
  const playing = seatedSong()
  assert.equal(canLight(playing), false, 'no cigarette prompt while strumming in hotelBar')
  assert.equal(strumming(playing), true)
  const caught: Game = { ...playing, bar: { ...playing.bar!, caught: 0.2 } }
  assert.equal(canLight(caught), false, 'no cigarette prompt while Tolliver stares')
  assert.equal(strumming(caught), false)

  const skiing = onSkis()
  assert.ok(skiing.ski)
  assert.equal(canLight(skiing), false, 'no cigarette prompt while skiing downhill at -38°F')
  const creek = press(startFrom(`#path=${starts.find((s) => s.scene === 'a3_ski_down')!.path.split(',').slice(0, -1).join(',')}`, ''), 'note:climb')
  assert.ok(creek.ski)
  assert.equal(canLight(creek), false, 'no cigarette prompt while climbing on skis')
})

test('hotel bar rhythm cues transition across lead-in, beat window, steady cover, hush, and reduced motion', () => {
  const base = seatedSong()
  const lead = barCueOf(base, false)
  assert.equal(lead.shown, true)
  assert.equal(lead.phase, 'lead')
  assert.equal(lead.inWindow, false)

  // Step onto the first beat: hit window opens.
  const atBeat: Game = { ...base, bar: step(base.bar!, LEAD) }
  const beatCue = barCueOf(atBeat, false)
  assert.equal(beatCue.inWindow, true)
  assert.equal(beatCue.phase, 'beat')
  assert.ok(beatCue.pulse > 0.9)

  // Clean strum lifts groove into steady cover.
  const strummed: Game = { ...atBeat, bar: strum(atBeat.bar!) }
  const afterStrum: Game = { ...strummed, bar: step(strummed.bar!, BEAT / 2) }
  const steady = barCueOf(afterStrum, false)
  assert.equal(steady.groove, 'good')
  assert.equal(steady.hush, false)
  assert.equal(steady.text, 'Steady cover')

  // Off-beat clam triggers hush and drops groove.
  const clammed: Game = { ...afterStrum, bar: strum(afterStrum.bar!) }
  const hushCue = barCueOf(clammed, false)
  assert.equal(hushCue.hush, true)
  assert.equal(hushCue.phase, 'hush')
  assert.match(hushCue.text, /quiet/i)

  // Low groove without hush prompts to keep time.
  const low: Game = { ...afterStrum, bar: { ...afterStrum.bar!, song: { ...afterStrum.bar!.song!, groove: COVER - 0.1, hush: 0 } } }
  assert.equal(barCueOf(low, false).groove, 'low')
  assert.equal(barCueOf(low, false).text, 'Keep time')

  // Reduced motion steps pulse to 1 in window and 0 outside.
  assert.equal(barCueOf(atBeat, true).pulse, 1)
  assert.equal(barCueOf(afterStrum, true).pulse, 0)
})

test('hotel bar stealth eye and Tolliver yaw warn as stare builds before a bust', () => {
  const base = seatedSong()
  assert.equal(stealthOf(base).shown, false, 'eye stays hidden while playing cleanly')
  assert.equal(tolliverYaw(base.bar, base.pos), -Math.PI / 2)

  const glancing: Game = { ...base, bar: { ...base.bar!, song: { ...base.bar!.song!, stare: 0.3 } } }
  assert.equal(stealthOf(glancing).shown, true)
  assert.equal(stealthOf(glancing).eye, 'turning')
  assert.equal(stealthOf(glancing).who, 'Tolliver')
  assert.match(barCueOf(glancing, false).text, /Tolliver/i)

  const staring: Game = { ...base, bar: { ...base.bar!, song: { ...base.bar!.song!, stare: 0.7 } } }
  assert.equal(stealthOf(staring).eye, 'open')
  assert.equal(stealthOf(staring).aware, 0.7)

  const caught: Game = { ...base, bar: { ...base.bar!, song: { ...base.bar!.song!, stare: 1 }, caught: 0.1 } }
  assert.equal(stealthOf(caught).eye, 'open')
  assert.equal(stealthOf(caught).aware, 1)
  assert.match(stealthOf(caught).line ?? '', /Tolliver/i)
  const expected = angleTo(TOLLIVER_AT, base.pos)
  assert.ok(Math.abs(tolliverYaw(caught.bar, base.pos) - expected) < 1e-6, 'Tolliver faces Wade when caught')
})

const makeWade = (): pc.Entity => {
  const wade = new pc.Entity('wade')
  // In render.ts, app.root.addChild(wade) marks it enabled in hierarchy.
  ;(wade as unknown as { _enabledInHierarchy: boolean })._enabledInHierarchy = true
  return wade
}

test('attachGuitar shows acoustic guitar during active song and applies strum tilt unless reducedMotion', () => {
  const wade = makeWade()
  const guitar = attachGuitar(wade, stubDraw)
  assert.equal(guitar.root.enabled, false, 'hidden by default')
  assert.ok(guitar.root.children.length >= 6, 'acoustic guitar has body, soundhole, bridge, neck, fretboard, headstock')

  const base = seatedSong()
  const atBeat = step(base.bar!, LEAD)
  const justStrummed = step(strum(atBeat), 0.05)

  const pose = guitarPose(justStrummed, false)
  assert.equal(pose.visible, true)
  assert.ok(pose.strumPitch < 0, 'strum tilts the guitar body subtly')
  guitar.sync(pose)
  assert.equal(guitar.root.enabled, true)

  const reduced = guitarPose(justStrummed, true)
  assert.equal(reduced.visible, true)
  assert.equal(reduced.strumPitch, 0, 'reduced motion keeps guitar still')

  guitar.sync(guitarPose(undefined, false))
  assert.equal(guitar.root.enabled, false)
})

test('attachSkis attaches wooden skis and bamboo poles and reflects downhill, uphill, kick, wobble, and fall poses', () => {
  const wade = makeWade()
  const skis = attachSkis(wade, stubDraw)
  assert.equal(skis.root.enabled, false, 'hidden off skis')
  assert.deepEqual(skis.root.children.map((c) => c.name), ['leftSki', 'rightSki', 'leftPole', 'rightPole'])

  const baseSki = setOff('ridge').ski
  const down = skiPose(baseSki, 'down', 1.0, false)
  assert.equal(down.visible, true)
  assert.ok(down.bodyPitch > 10, 'downhill tuck lean')
  assert.equal(down.skiV, 0, 'parallel skis downhill')
  skis.sync(down)
  assert.equal(skis.root.enabled, true)

  const up = skiPose({ ...baseSki, speed: 1.0 }, 'up', 1.0, false)
  assert.ok(up.skiV > 10, 'herringbone V-angle uphill')

  const kick = skiPose({ ...baseSki, since: 0.15, speed: 2.0 }, 'flat', 0.2, false)
  assert.ok(Math.abs(kick.leftSkiZ) > 0 && Math.sign(kick.leftSkiZ) === -Math.sign(kick.rightSkiZ), 'alternating ski stride on kick')

  const wobble = skiPose({ ...baseSki, wobble: WOBBLE }, 'flat', 0.1, false)
  assert.ok(Math.abs(wobble.bodyRoll) > 5, 'visible stagger roll during wobble')
  const wobbleReduced = skiPose({ ...baseSki, wobble: WOBBLE }, 'flat', 0.1, true)
  assert.equal(wobbleReduced.bodyRoll, 8, 'steady cant under reduced motion')

  const fallenPose = skiPose({ ...baseSki, down: GET_UP }, 'flat', 1.0, false)
  assert.ok(fallenPose.bodyPitch >= 65 && fallenPose.bodyDrop < 0, 'pitched down onto snow when fallen')

  skis.sync(skiPose(undefined, 'flat', 0, false))
  assert.equal(skis.root.enabled, false)
})

test('skiCueOf shows kick-glide window, wobble, and fall cues on the flats and hides on downhill/uphill', () => {
  const down = onSkis()
  assert.equal(terrainOf(gradeAt(down.pos, down.facing)), 'down')
  assert.equal(skiCueOf(down, false).shown, false, 'clean downhill run with no HUD clutter')

  // Move to the flats along the ridge route.
  const flatPos = vec(-25, -82.5)
  const flatFacing = angleTo(flatPos, vec(-15, -105))
  const flat: Game = { ...down, pos: flatPos, facing: flatFacing }
  assert.equal(terrainOf(gradeAt(flat.pos, flat.facing)), 'flat')

  // Ready state before first kick.
  assert.equal(skiCueOf(flat, false).state, 'ready')

  // Gliding before WINDOW_OPEN.
  const gliding: Game = { ...flat, ski: { ...flat.ski!, since: WINDOW_OPEN * 0.5 } }
  assert.equal(skiCueOf(gliding, false).state, 'glide')
  assert.equal(skiCueOf(gliding, false).inWindow, false)
  assert.ok(skiCueOf(gliding, false).pulse > 0)
  assert.equal(skiCueOf(gliding, true).pulse, 0, 'reduced motion suppresses approach pulse')

  // Inside kick window (0.5–0.8 s).
  const inWin: Game = { ...flat, ski: { ...flat.ski!, since: (WINDOW_OPEN + WINDOW_CLOSE) / 2 } }
  assert.equal(skiCueOf(inWin, false).state, 'kick')
  assert.equal(skiCueOf(inWin, false).inWindow, true)
  assert.equal(skiCueOf(inWin, false).text, 'Kick now')

  // Staggering (wobble).
  const wobble: Game = { ...flat, ski: { ...flat.ski!, wobble: WOBBLE * 0.8 } }
  assert.equal(skiCueOf(wobble, false).state, 'wobble')
  assert.match(skiCueOf(wobble, false).text, /balance/i)

  // Fallen.
  const fell: Game = { ...flat, ski: { ...flat.ski!, down: GET_UP } }
  assert.equal(skiCueOf(fell, false).state, 'down')
  assert.match(skiCueOf(fell, false).text, /Down/i)
})

test('downhill skiing does not play the bare-booted running animation', () => {
  let g = onSkis()
  for (let i = 0; i < 60; i++) g = tick(g, still, 1 / 30)
  assert.ok(g.ski!.speed > 4, 'accelerated downhill')
  assert.equal(clipFor(playerMotion(g)), 'idle', 'balanced ski stance instead of sprinting clip')
})

test('interact strums during an active hotel bar song without starting a cigarette hold', () => {
  const atBeat = { ...seatedSong(), bar: step(seatedSong().bar!, LEAD) }
  const after = interact(atBeat)
  assert.equal(after.holding, undefined)
  assert.equal(after.bar!.song!.judged, 1)
  assert.ok(Math.abs(beatAt(0) - LEAD) < 1e-9 && WINDOW > 0)
})
