import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../../text-game/src/engine.ts'
import type { SceneId } from '../../../text-game/src/types.ts'
import { clipIds } from '../cast.ts'
import { evaluateCutscene, getCutscene, hasCutscene, storyboardTimestamps } from '../cutscene.ts'
import {
  ACT3_CUTSCENES,
  a3ArmYell,
  a3CafeRash,
  a3ConfessionCabin,
  a3ConfessionHouse,
  a3ConfessionKitchen,
  a3ConfessionOffice,
  a3CrashComeTo,
  a3CurlyConfront,
  a3CurlyIgnore,
  a3CurlyWarn,
  a3EliLotGuarded,
  a3EliLotTrust,
  a3FoundBoard,
  a3HangarMatch,
  a3HomeClean,
  a3HomeLeaked,
  a3RashNoneKnock,
  a3SearchSaveFire,
  a3SearchSmoke,
  a3SearchStampX,
  a3SkiSaveFire,
  a3SkiSmoke,
  a3SkiStampX,
  a3TurnPost,
  a3WalkBarracks,
  a3WreckFuelCap,
  a3WreckJake,
  a3WreckSumpBowl,
  a3WreckSumpDrain,
  a3WrongSpotCache,
  a3WrongSpotMarker,
  a3WrongSpotStove,
} from './act3.ts'
import { available, beginCutscene, interact, press, shows, skipActiveCutscene, still, tick } from '../prologue.ts'
import { startFrom } from '../start.ts'
import { spaces } from '../levels.ts'
import { heightAt } from '../skiing.ts'
import { ELI_WARD_AT } from '../winterHospital.ts'
import { OFFICER_AT as CABIN_OFFICER_AT } from '../huntingCabin.ts'
import { ACT3_PATH } from '../../smoke/act3Plan.ts'
import { starts } from '../../smoke/starts.ts'
import { angleTo, vec } from '../world.ts'
import { OFFICER } from '../officerStop.ts'

const VALID_CLIPS = new Set<string>(clipIds)
const CEILING_MAX = 2.7
const OIL_PATTERN = /\boil\b/i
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

const pathTo = (scene: SceneId): readonly number[] => {
  const path = ACT3_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no first-choice path to ${scene}`)
    path.push(1)
  }
  return path
}

describe('Act 3 CutsceneSpecs — structural invariants', () => {
  test('every Act 3 cutscene is registered and valid', () => {
    assert.equal(ACT3_CUTSCENES.length, 32)
    for (const spec of ACT3_CUTSCENES) {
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
          const floorY = spec.space === 'search' ? heightAt(vec(frame.shot.eye[0], frame.shot.eye[2])) : 0
          assert.ok(frame.shot.eye[1] >= floorY + 0.5, `${spec.id} @ t=${t}: camera underground (${frame.shot.eye[1]} vs floor ${floorY})`)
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

  test('named exports cover all 32 Act 3 specs', () => {
    const named = [
      a3WrongSpotStove, a3WrongSpotCache, a3WrongSpotMarker, a3FoundBoard,
      a3CrashComeTo, a3SearchSmoke, a3SearchStampX, a3SearchSaveFire,
      a3SkiSmoke, a3SkiStampX, a3SkiSaveFire, a3ArmYell,
      a3WreckFuelCap, a3WreckSumpBowl, a3WreckSumpDrain, a3WreckJake,
      a3HomeLeaked, a3HomeClean, a3CurlyWarn, a3CurlyConfront, a3CurlyIgnore,
      a3HangarMatch, a3EliLotTrust, a3EliLotGuarded, a3CafeRash, a3RashNoneKnock,
      a3ConfessionOffice, a3ConfessionCabin, a3ConfessionHouse, a3ConfessionKitchen,
      a3WalkBarracks, a3TurnPost,
    ]
    assert.equal(named.length, ACT3_CUTSCENES.length)
  })

  test('a3_crash_come_to keeps the crashed fuselage visible in both live play and preview', () => {
    assert.equal(evaluateCutscene(a3CrashComeTo, 0).props.wrecked, true)
    assert.equal(evaluateCutscene(a3CrashComeTo, a3CrashComeTo.duration).props.wrecked, true)
    const glidingState = startFrom(`#path=${pathTo('a3_crash').join(',')}`, '')
    assert.equal(typeof glidingState.crash, 'number')
    const preview = beginCutscene(glidingState, a3CrashComeTo.id, { t: 0, preview: true })
    assert.equal(preview.crash, undefined)
    assert.equal(shows(preview, 'wrecked'), true)
  })

  test('a3_home_* and a3_curly_* sightlines stay clear of Wade', () => {
    const distToSeg = (px: number, pz: number, ax: number, az: number, bx: number, bz: number): number => {
      const dx = bx - ax
      const dz = bz - az
      const u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(px - (ax + dx * u), pz - (az + dz * u))
    }
    const wardStand = vec(ELI_WARD_AT.x - 0.6, ELI_WARD_AT.z + 1.1)
    for (const spec of [a3HomeLeaked, a3HomeClean]) {
      for (let t = 0; t <= spec.duration; t += 0.5) {
        const { eye } = evaluateCutscene(spec, t).shot
        assert.ok(distToSeg(wardStand.x, wardStand.z, eye[0], eye[2], ELI_WARD_AT.x, ELI_WARD_AT.z) >= 0.6, `${spec.id} @ t=${t}: Wade blocks Eli`)
      }
    }
    const cabinStand = vec(0.2, 1.0)
    for (const spec of [a3CurlyWarn, a3CurlyConfront, a3CurlyIgnore]) {
      const { eye } = evaluateCutscene(spec, 0).shot
      assert.ok(distToSeg(cabinStand.x, cabinStand.z, eye[0], eye[2], CABIN_OFFICER_AT.x, CABIN_OFFICER_AT.z) >= 0.6, `${spec.id}: Wade blocks Officer`)
    }
  })
})

describe('Act 3 integration — cutscenes & diegetic actions match text-game canon', () => {
  test('a3_crash & a3_search: crash come-to and ridge arrival cutscenes unlock diegetic spots without #panel', () => {
    const crash = startFrom(`#path=${pathTo('a3_crash').join(',')}`, '')
    const up = interact(crash)
    assert.equal(up.panel, undefined)
    assert.equal(up.cutscene?.id, a3CrashComeTo.id)
    const natural = playToEnd(up)
    const skipped = skipActiveCutscene(tick(up, still, 1.0))
    assert.deepEqual(skipped.story, natural.story)
    assert.deepEqual(available(skipped).map((s) => s.id), ['buildFire', 'freeJake'])

    const search = startFrom(`#path=${pathTo('a3_search').join(',')}`, '')
    assert.equal(search.panel, undefined)
    assert.equal(search.cutscene?.id, a3SearchSmoke.id)
    const trail = skipActiveCutscene(search)
    assert.deepEqual(available(trail).map((s) => s.id), ['ridgeRun', 'creekClimb'])
    const skiing = pickSpot(trail, 'ridgeRun')
    assert.equal(skiing.ski?.route, 'ridge')
  })

  test('a3_home, a3_curly & a3_hangar: ward, hunting cabin, and hangar line-match cutscenes match canon', () => {
    const homePath = pathTo('a3_home')
    const home = startFrom(`#path=${homePath.join(',')}`, '')
    const cleanCut = pickSpot({ ...home, story: { ...home.story, leakedFlightDate: false } }, 'eli')
    assert.equal(cleanCut.panel, undefined)
    assert.equal(cleanCut.cutscene?.id, a3HomeClean.id)
    const leakCut = pickSpot(home, 'eli')
    assert.equal(leakCut.cutscene?.id, a3HomeLeaked.id)
    const staged = skipActiveCutscene(leakCut)
    assert.deepEqual(available(staged).map((s) => s.id), ['tellEli', 'lieToEli'])

    const curly = pickSpot(staged, 'tellEli')
    assert.equal(curly.story.scene, 'a3_curly')
    assert.equal(curly.space, 'huntingCabin')
    const cabinCut = pickSpot(curly, 'cabin')
    assert.equal(cabinCut.cutscene?.id, a3CurlyWarn.id)
    const letter = skipActiveCutscene(cabinCut)
    assert.ok(letter.home, 'a3_curly cutscene hands off to Mama’s letter view')

    const hangarPath = pathTo('a3_hangar')
    const hangar = startFrom(`#path=${hangarPath.join(',')}`, '')
    const matchCut = pickSpot(hangar, OFFICER)
    assert.equal(matchCut.panel, undefined)
    assert.equal(matchCut.cutscene?.id, a3HangarMatch.id)
    const natural = playToEnd(matchCut)
    const skipped = skipActiveCutscene(tick(matchCut, still, 1.2))
    assert.deepEqual(skipped.story, natural.story)
    assert.equal(skipped.story.scene, 'a3_eli')
    assert.equal(skipped.space, 'hospitalLot')
    assert.deepEqual(skipped.story, replay([...hangarPath, 1]).at(-1))
  })

  test('a3_eli (Decision 4): untimed deliberate diegetic spots in hospitalLot with trust/guarded cutscenes', () => {
    const path = pathTo('a3_eli')
    const lot = startFrom(`#path=${path.join(',')}`, '')
    const trustCut = pickSpot(lot, 'eli')
    assert.equal(trustCut.cutscene?.id, a3EliLotTrust.id)
    const guardedCut = pickSpot({ ...lot, story: { ...lot.story, eliTrust: 0 } }, 'eli')
    assert.equal(guardedCut.cutscene?.id, a3EliLotGuarded.id)

    const staged = skipActiveCutscene(trustCut)
    assert.deepEqual(available(staged).map((s) => s.id), ['keepQuiet', 'reportEli', 'holdLeverage'])

    // Rule 3: waiting 60 seconds never forces a choice.
    const waited = Array.from({ length: 30 * 60 }).reduce<ReturnType<typeof startFrom>>((g) => tick(g, still, DT), staged)
    assert.deepEqual(waited.story, staged.story)

    const quiet = pickSpot(staged, 'keepQuiet')
    assert.deepEqual(quiet.story, replay([...path, 1]).at(-1))
    const report = pickSpot(staged, 'reportEli')
    assert.deepEqual(report.story, replay([...path, 2]).at(-1))
    const leverage = pickSpot(staged, 'holdLeverage')
    assert.deepEqual(leverage.story, replay([...path, 3]).at(-1))
  })

  test('a3_confession_* (Decision 5), a3_walk & a3_turn: untimed folder + diegetic spots and aftermath cutscenes', () => {
    const path = pathTo('a3_confession_safe')
    const tollivers = startFrom(`#path=${path.join(',')}`, '')
    const cut = pickSpot(tollivers, 'lucy:tolliversOffice')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a3ConfessionOffice.id)

    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), [
      'folder:tolliversOffice',
      'stay:tolliversOffice',
      'walk:tolliversOffice',
      'turn:tolliversOffice',
    ])

    // Opening and closing the tactile folder returns to the live 3D room, not a #panel decision box.
    const opened = pickSpot(staged, 'folder:tolliversOffice')
    assert.equal(opened.folder, 0)
    const closed = press(opened, 'folder:shut')
    assert.equal(closed.folder, undefined)
    assert.equal(closed.panel, undefined)

    // Rule 3: waiting 60 seconds never forces a choice.
    const waited = Array.from({ length: 30 * 60 }).reduce<ReturnType<typeof startFrom>>((g) => tick(g, still, DT), closed)
    assert.deepEqual(waited.story, staged.story)

    // Walk away -> barracks cutscene -> a3_joan.
    const walked = pickSpot(staged, 'walk:tolliversOffice')
    assert.equal(walked.story.scene, 'a3_walk')
    assert.equal(walked.space, 'barracks')
    const walkCut = pickSpot(walked, 'bunk')
    assert.equal(walkCut.cutscene?.id, a3WalkBarracks.id)
    assert.equal(skipActiveCutscene(walkCut).story.scene, 'a3_joan')

    // Turn on her -> post cutscene -> a3_joan.
    const turned = pickSpot(staged, 'turn:tolliversOffice')
    assert.equal(turned.story.scene, 'a3_turn')
    assert.equal(turned.space, 'post')
    const turnCut = pickSpot(turned, 'barnette')
    assert.equal(turnCut.cutscene?.id, a3TurnPost.id)
    assert.equal(skipActiveCutscene(turnCut).story.scene, 'a3_joan')
  })

  test('a3_rash_gossip in cafe plays a3_cafe_rash and exposes all four rash plan diegetic spots', () => {
    const rashPath = pathTo('a3_rash')
    const rash = startFrom(`#path=${rashPath.join(',')}`, '')
    const cafe = press(rash, 'note:gossip')
    assert.equal(cafe.story.scene, 'a3_rash_gossip')
    assert.equal(cafe.space, 'cafe')
    const cut = pickSpot(cafe, 'counter')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a3CafeRash.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['cafeSafe', 'cafeBurn', 'cafeGunpoint', 'cafeNone'])
  })

  test('a3_rash_none knock plays a3_rash_none_knock cutscene in rashBarracks', () => {
    const rashPath = starts.find((s) => s.scene === 'a3_rash_safe')!.path.split(',').map(Number).slice(0, -1)
    const none = press(startFrom(`#path=${rashPath.join(',')}`, ''), 'note:none')
    let cur = none
    for (let i = 0; cur.rashNight?.phase === 'bunk' && i < 30 * 15; i++) cur = tick(cur, still, DT)
    assert.equal(cur.rashNight?.phase, 'knock')
    const cut = pickSpot(cur, 'bunkDoor')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a3RashNoneKnock.id)
    const after = skipActiveCutscene(cut)
    assert.deepEqual(available(after).map((s) => s.id), ['cousinsCar'])
  })
})
