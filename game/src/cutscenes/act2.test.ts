import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../../text-game/src/engine.ts'
import type { SceneId } from '../../../text-game/src/types.ts'
import { clipIds } from '../cast.ts'
import { evaluateCutscene, getCutscene, hasCutscene, storyboardTimestamps } from '../cutscene.ts'
import {
  ACT2_CUTSCENES,
  a2CafeCo,
  a2CafeHeat,
  a2ChiefsMeeting,
  a2CoAskTable,
  a2ConfrontBooth,
  a2ConfrontKnot,
  a2CurlyStrip,
  a2FlightDate,
  a2HeatBarnette,
  a2HeatQuiet,
  a2HotelAsk,
  a2HotelHeard,
  a2HotelPieces,
  a2JakeHangar,
  a2LetGoDesk,
  a2MajorOffice,
  a2MintoEli,
  a2MintoLucy,
  a2OfficerCounting,
  a2OfficerCurious,
  a2OfficerHanging,
  a2PhotosAsk,
  a2PhotosCounter,
  a2PhotosDrawers,
  a2RecordsDesk,
  a2SteakPan,
} from './act2.ts'
import { available, interact, skipActiveCutscene, still, tick } from '../prologue.ts'
import { startFrom } from '../start.ts'
import { spaces, solids } from '../levels.ts'
import { poses } from '../probe.ts'
import { ALCOVE_X, QUIET_AT, TOLLIVER_AT } from '../hotelBar.ts'
import { SUPERVISOR_AT } from '../actTransitions.ts'
import { ACT2_PATH } from '../../smoke/act2Plan.ts'
import { starts } from '../../smoke/starts.ts'
import { angleTo, blocked, lineOfSight, vec } from '../world.ts'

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
  const path = ACT2_PATH.split(',').map(Number)
  for (let n = 0; replay(path).at(-1)!.scene !== scene; n++) {
    if (n > 80) throw new Error(`no first-choice path to ${scene}`)
    path.push(1)
  }
  return path
}

describe('Act 2 CutsceneSpecs — structural invariants', () => {
  test('every Act 2 cutscene is registered and valid', () => {
    assert.equal(ACT2_CUTSCENES.length, 28)
    for (const spec of ACT2_CUTSCENES) {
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

      // Camera never clips underground; interior cameras stay inside room bounds & below ceiling;
      // hotelBar cameras stay west of the alcove so the quiet man's face is never shown.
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
          if (spec.space === 'hotelBar') {
            assert.ok(frame.shot.eye[0] <= ALCOVE_X, `${spec.id} @ t=${t}: eye.x ${frame.shot.eye[0]} past ALCOVE_X (${ALCOVE_X})`)
          }
        }
      }

      const endFrame = evaluateCutscene(spec, spec.duration)
      assert.equal(endFrame.done, true)
    }
  })

  test('a2_chiefs_meeting frames Eli and Lucy from the front on their own lines', () => {
    const eliShot = evaluateCutscene(a2ChiefsMeeting, 4.5).shot
    // Eli stands at (-0.3, -0.8) facing north (-z); camera must be north of him so we see his front.
    assert.ok(eliShot.eye[2] < -0.8, `Shot 2 camera z=${eliShot.eye[2]} behind Eli's back`)
    assert.ok(Math.hypot(eliShot.at[0] - -0.3, eliShot.at[2] - -0.8) < 0.5, 'Shot 2 must aim at Eli')

    const lucyShot = evaluateCutscene(a2ChiefsMeeting, 8.0).shot
    // Lucy stands at (-1.3, 4.8) facing north (-z); camera must be north of her and aimed at her, not Ashby (2.7, 3.4).
    assert.ok(lucyShot.eye[2] < 4.8, `Shot 3 camera z=${lucyShot.eye[2]} behind Lucy`)
    assert.ok(Math.hypot(lucyShot.at[0] - -1.3, lucyShot.at[2] - 4.8) < 0.5, 'Shot 3 must aim at Lucy, not Ashby')
  })

  // #644: hotelBar, eielson records drawers, and letGo supervisor camera framing regressions.
  test('a2_hotel_pieces_cut and a2_hotel_heard_cut keep Tolliver clear of PARTITION and quietMan (#644)', () => {
    const occluders = spaces.hotelBar.props.filter((p) => p.occludes).map((p) => p.box)
    for (const t of storyboardTimestamps(a2HotelPieces)) {
      const { shot } = evaluateCutscene(a2HotelPieces, t)
      const eye = vec(shot.eye[0], shot.eye[2])
      assert.equal(lineOfSight(eye, TOLLIVER_AT, occluders), true, `a2_hotel_pieces_cut @ t=${t} occluded by PARTITION`)
    }
    const heardShot0 = evaluateCutscene(a2HotelHeard, 0.5).shot
    const eye0 = vec(heardShot0.eye[0], heardShot0.eye[2])
    assert.equal(lineOfSight(eye0, TOLLIVER_AT, occluders), true, 'a2_hotel_heard_cut shot 0 clear of PARTITION')
    // Lateral distance from QUIET_AT to the sightline ray eye0 -> TOLLIVER_AT must clear quietMan's head (>= 0.4 m).
    const dx = TOLLIVER_AT.x - eye0.x
    const dz = TOLLIVER_AT.z - eye0.z
    const perp = Math.abs((QUIET_AT.x - eye0.x) * dz - (QUIET_AT.z - eye0.z) * dx) / Math.hypot(dx, dz)
    assert.ok(perp >= 0.4, `a2_hotel_heard_cut shot 0 ray passes ${perp.toFixed(2)}m from quietMan (too close)`)
  })

  test('a2_photos_drawers frames the records room aisle and drawer bank with depth (#644)', () => {
    for (const t of [0, 3.0]) {
      const frame = evaluateCutscene(a2PhotosDrawers, t)
      const dist = Math.hypot(frame.shot.at[0] - frame.shot.eye[0], frame.shot.at[2] - frame.shot.eye[2])
      assert.ok(dist >= 4.5, `a2_photos_drawers @ t=${t} too close to drawer face (${dist.toFixed(2)}m)`)
      assert.ok(frame.fov >= 38, `a2_photos_drawers @ t=${t} fov ${frame.fov} too tight`)
    }
  })

  test('a2_let_go_desk keeps supervisor clear of the chair backrest with full headroom (#644)', () => {
    // Clerk's chair sits at (-2.5, 3.5), backrest at z = 3.69, x in [-2.71, -2.29].
    assert.ok(Math.abs(SUPERVISOR_AT.x - -2.5) >= 0.5, 'supervisor stands clear of the clerk chair backrest')
    const frame = evaluateCutscene(a2LetGoDesk, 0.5)
    const dist = Math.hypot(SUPERVISOR_AT.x - frame.shot.eye[0], SUPERVISOR_AT.z - frame.shot.eye[2])
    const halfH = dist * Math.tan(((frame.fov / 2) * Math.PI) / 180)
    const topY = frame.shot.at[1] + halfH
    assert.ok(topY >= 1.74 + 0.4, `supervisor headroom insufficient: topY=${topY.toFixed(2)}m`)
  })

  // #650: a2_let_go_desk handoff clears solid secondDesk, and rashBarracks probe stays below the 3.0 m ceiling.
  test('a2_let_go_desk handoff.playerPos stands clear of solid secondDesk and rashBarracks probe stays below ceiling (#650)', () => {
    const letGoSolids = solids(spaces.letGo)
    assert.equal(blocked(a2LetGoDesk.handoff.playerPos, letGoSolids), false, 'a2_let_go_desk handoff.playerPos is clear of secondDesk')
    const playerStart = a2LetGoDesk.actors.find((a) => a.actor === 'player')!
    assert.equal(blocked(playerStart.pos, letGoSolids), false, 'a2_let_go_desk player start is clear of secondDesk')
    assert.ok(poses.rashBarracks!.shot.eye[1] < 3.0, `rashBarracks probe eye.y=${poses.rashBarracks!.shot.eye[1]} must stay below 3.0 m ceiling`)
  })
})

describe('Act 2 integration — cutscenes & diegetic actions match text-game canon', () => {
  test('a2_major: Major office cutscene skip matches natural handoff and sends yesSir', () => {
    const start = startFrom(`#path=${ACT2_PATH}`, '')
    const cut = pickSpot(start, 'major')
    assert.equal(cut.panel, undefined)
    assert.equal(cut.cutscene?.id, a2MajorOffice.id)

    const natural = playToEnd(cut)
    const skipped = skipActiveCutscene(tick(cut, still, 1.5))
    assert.deepEqual(skipped.story, natural.story)
    assert.equal(skipped.story.scene, 'a2_photos')
    assert.equal(skipped.space, 'kitchen')
    assert.deepEqual(skipped.story, replay([...ACT2_PATH.split(',').map(Number), 1]).at(-1))
  })

  test('a2_photos: kitchen ask and Eielson counter cutscenes expose diegetic actions', () => {
    const path = pathTo('a2_photos')
    const kitchen = startFrom(`#path=${path.join(',')}`, '')
    const askCut = pickSpot(kitchen, 'table')
    assert.equal(askCut.panel, undefined)
    assert.equal(askCut.cutscene?.id, a2PhotosAsk.id)
    const staged = skipActiveCutscene(askCut)
    assert.deepEqual(available(staged).map((s) => s.id), ['takeGrid', 'refusePhotos'])

    const refused = pickSpot(staged, 'refusePhotos')
    assert.deepEqual(refused.story, replay([...path, 3]).at(-1))

    const atBase = pickSpot(staged, 'takeGrid')
    assert.equal(atBase.space, 'eielson')
    const counterCut = pickSpot(atBase, 'recordsWay')
    assert.equal(counterCut.cutscene?.id, a2PhotosCounter.id)
    const counterStaged = skipActiveCutscene(counterCut)
    assert.deepEqual(available(counterStaged).map((s) => s.id), ['lunchWay', 'lockupWay'])
    const lunch = pickSpot(counterStaged, 'lunchWay')
    assert.equal(lunch.lab?.way, 'lunch')
  })

  test('a2_hotel & a2_chiefs: kitchen ask and Chiefs hall arrival cutscenes hand off without #panel', () => {
    const path = pathTo('a2_hotel')
    const hotel = startFrom(`#path=${path.join(',')}`, '')
    const cut = pickSpot(hotel, 'table')
    assert.equal(cut.cutscene?.id, a2HotelAsk.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['bringGuitar', 'skipHotel'])

    const skipped = pickSpot(staged, 'skipHotel')
    assert.equal(skipped.story.scene, 'a2_chiefs')
    assert.equal(skipped.space, 'hall')
    assert.equal(skipped.panel, undefined)
    assert.equal(skipped.cutscene?.id, a2ChiefsMeeting.id)
    const inHall = skipActiveCutscene(skipped)
    assert.deepEqual(available(inHall).map((s) => s.id).sort(), ['back', 'door', 'floor'])
  })

  test('a2_co_ask & a2_co_gossip: kitchen and café cutscenes expose diegetic choices', () => {
    const path = pathTo('a2_co_ask')
    const ask = startFrom(`#path=${path.join(',')}`, '')
    const cut = pickSpot(ask, 'table')
    assert.equal(cut.cutscene?.id, a2CoAskTable.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['searchCabinet', 'refuseCabinet', 'gossipCafe'])

    const cafe = pickSpot(staged, 'gossipCafe')
    assert.equal(cafe.story.scene, 'a2_co_gossip')
    assert.equal(cafe.space, 'cafe')
    const cafeCut = pickSpot(cafe, 'counter')
    assert.equal(cafeCut.cutscene?.id, a2CafeCo.id)
    const cafeStaged = skipActiveCutscene(cafeCut)
    assert.deepEqual(available(cafeStaged).map((s) => s.id), ['cafeSearch', 'cafeRefuse'])
  })

  test('a2_curly, a2_steak, a2_minto, a2_records, a2_let_go: cutscenes and diegetic actions match canon', () => {
    const curlyPath = pathTo('a2_curly')
    const strip = startFrom(`#path=${curlyPath.join(',')}`, '')
    const stripCut = pickSpot(strip, 'curly')
    assert.equal(stripCut.cutscene?.id, a2CurlyStrip.id)
    const stripStaged = skipActiveCutscene(stripCut)
    assert.deepEqual(available(stripStaged).map((s) => s.id), ['watch', 'acceptSteak', 'makeExcuse'])

    const steak = pickSpot(stripStaged, 'acceptSteak')
    assert.equal(steak.story.scene, 'a2_steak')
    const steakCut = pickSpot(steak, 'booth')
    assert.equal(steakCut.cutscene?.id, a2SteakPan.id)
    const minto = skipActiveCutscene(steakCut)
    assert.equal(minto.story.scene, 'a2_minto')

    const mintoCutEli = pickSpot({ ...minto, story: { ...minto.story, eliTrust: 1 } }, 'table')
    assert.equal(mintoCutEli.cutscene?.id, a2MintoEli.id)
    const mintoCutLucy = pickSpot({ ...minto, story: { ...minto.story, eliTrust: 0 } }, 'table')
    assert.equal(mintoCutLucy.cutscene?.id, a2MintoLucy.id)
    const records = skipActiveCutscene(mintoCutEli)
    assert.equal(records.story.scene, 'a2_records')
    assert.equal(records.cutscene?.id, a2RecordsDesk.id)

    const letGoPath = starts.find((s) => s.scene === 'a2_let_go')!.path
    const letGo = startFrom(`#path=${letGoPath}`, '')
    const letGoCut = pickSpot(letGo, 'herDesk')
    assert.equal(letGoCut.cutscene?.id, a2LetGoDesk.id)
    assert.equal(skipActiveCutscene(letGoCut).story.scene, 'a2_jake')
  })

  test('a2_jake (Decision 3) & a2_confront: untimed deliberate spots and booth confrontation cutscenes', () => {
    const path = pathTo('a2_jake')
    const hangar = startFrom(`#path=${path.join(',')}`, '')
    const cut = pickSpot(hangar, 'jake')
    assert.equal(cut.cutscene?.id, a2JakeHangar.id)
    const staged = skipActiveCutscene(cut)
    assert.deepEqual(available(staged).map((s) => s.id), ['warnLucy', 'confrontCurly', 'ignoreJake'])

    // Rule 3: waiting 60 seconds never forces a choice.
    const waited = Array.from({ length: 30 * 60 }).reduce<ReturnType<typeof startFrom>>((g) => tick(g, still, DT), staged)
    assert.deepEqual(waited.story, staged.story)

    const confront = pickSpot(staged, 'confrontCurly')
    assert.equal(confront.story.scene, 'a2_confront')
    const boothCut = pickSpot(confront, 'booth')
    assert.equal(boothCut.cutscene?.id, a2ConfrontBooth.id)
    const boothStaged = skipActiveCutscene(boothCut)
    const leaned = pickSpot(boothStaged, 'leanOnCurly')
    assert.equal(leaned.story.scene, 'a2_confront_knot')
    assert.equal(leaned.cutscene?.id, a2ConfrontKnot.id)
    assert.equal(skipActiveCutscene(leaned).story.scene, 'a2_officer')
  })

  test('a2_officer, a2_flight, a2_heat & a2_heat_gossip: tiered cutscenes and highway/café diegetic actions', () => {
    const officer = startFrom(`#path=${pathTo('a2_officer').join(',')}`, '')
    assert.equal(pickSpot({ ...officer, story: { ...officer.story, heat: 0 } }, 'cop').cutscene?.id, a2OfficerCurious.id)
    assert.equal(pickSpot({ ...officer, story: { ...officer.story, heat: 2 } }, 'cop').cutscene?.id, a2OfficerCounting.id)
    assert.equal(pickSpot({ ...officer, story: { ...officer.story, heat: 5 } }, 'cop').cutscene?.id, a2OfficerHanging.id)
    const flight = skipActiveCutscene(pickSpot(officer, 'cop'))
    assert.equal(flight.story.scene, 'a2_flight')

    const flightCut = pickSpot(flight, 'table')
    assert.equal(flightCut.cutscene?.id, a2FlightDate.id)
    assert.equal(skipActiveCutscene(flightCut).story.scene, 'a2_letter_work')

    const heat = startFrom(`#path=${pathTo('a2_heat').join(',')}`, '')
    const quietCut = interact({ ...heat, story: { ...heat.story, heat: 0 } })
    assert.equal(quietCut.cutscene?.id, a2HeatQuiet.id)
    const barnetteCut = interact({ ...heat, story: { ...heat.story, heat: 4 } })
    assert.equal(barnetteCut.cutscene?.id, a2HeatBarnette.id)
    const staged = skipActiveCutscene(barnetteCut)
    assert.deepEqual(available(staged).map((s) => s.id), ['lieLowGuitar', 'keepDiggingMap', 'gossipTurnoff'])

    const cafe = pickSpot(staged, 'gossipTurnoff')
    assert.equal(cafe.story.scene, 'a2_heat_gossip')
    const cafeCut = pickSpot(cafe, 'counter')
    assert.equal(cafeCut.cutscene?.id, a2CafeHeat.id)
    const cafeStaged = skipActiveCutscene(cafeCut)
    assert.deepEqual(available(cafeStaged).map((s) => s.id), ['cafeLieLow', 'cafeKeepDigging'])
  })
})
