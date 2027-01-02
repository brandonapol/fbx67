import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { menu, oneHanded, place } from '../../text-game/src/story.ts'
import { mamaReply } from '../../text-game/src/scenes/mama.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { available, interact, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { walk } from './drive.ts'
import { propsIn, seatAt, solids, spaces } from './levels.ts'
import { ICE_FOG_HALO, bandBySeason, lighting } from './lighting.ts'
import { act1Soundscapes, act3Soundscapes, soundscapes } from './soundscape.ts'
import { sheet } from './letters.ts'
import { poses } from './probe.ts'
import { parseBudgets } from '../smoke/budget.ts'
import { act3Spaces, poseFor } from '../smoke/act3Plan.ts'
import { ELI_LOT_AT, ELI_WARD_AT, HOSPITAL_SPAWN, JAKE_BED_AT, JAKE_SEAT_AT, JOAN_WARD_AT, LOT_LAMPS, LOT_SPAWN, LOT_VEHICLES, lotPieces, wardPieces } from './winterHospital.ts'
import { blocked } from './world.ts'

// St. Joseph's in winter (#223): coming home (`a3_home`), Mama's letter at the desk (`a3_curly`), Eli in the parking
// lot (`a3_eli`, decision 4), and Joan's dictation (`a3_joan`), played headless in the engine and checked for exact
// state and `--choices` parity against the text build on every branch.

const DT = 1 / 30

const golden = JSON.parse(
  readFileSync(new URL('../../text-game/routes/golden.json', import.meta.url), 'utf8'),
) as readonly { ending: string; path: string }[]

const bestPath = golden.find((r) => r.ending === 'best')!.path.split(',').map(Number)

const prefixTo = (path: readonly number[], scene: SceneId): readonly number[] => {
  const states = replay(path)
  const idx = states.findIndex((s) => s.scene === scene)
  assert.ok(idx >= 0, `${scene} not on path`)
  return path.slice(0, idx)
}

const hash = (path: readonly number[]): string => `#path=${path.join(',')}`
const textBuild = (g: Game): State => replay(g.path).at(-1)!

// Build a path to `a3_home` where Wade leaked the flight date to Mama (`leakedFlightDate: true`).
const leakToHome = (): readonly number[] => {
  const toFriends = prefixTo(bestPath, 'a2_letter_friends')
  const friends = replay(toFriends).at(-1)!
  const leakOpt = menu(friends).options.find((o) => /flying north on the 12th/.test(o.label))!
  const rest = bestPath.slice(toFriends.length + 1, prefixTo(bestPath, 'a3_home').length)
  const path = [...toFriends, leakOpt.n, ...rest]
  const atHome = replay(path).at(-1)!
  assert.equal(atHome.scene, 'a3_home')
  assert.equal(atHome.leakedFlightDate, true)
  return path
}

// Build a path to `a3_home` where Wade confronted Curly (`curlyPlan: 'confront'`), so `a3_curly` goes straight to
// `a3_eli` in the parking lot without stopping at the hangar.
const confrontToHome = (): readonly number[] => {
  const toJake = prefixTo(bestPath, 'a2_jake')
  const jake = replay(toJake).at(-1)!
  const confrontOpt = menu(jake).options.find((o) => o.note === 'confront')!
  // Walk choice 1 after confronting until `a3_home`.
  const path = [...toJake, confrontOpt.n]
  while (replay(path).at(-1)!.scene !== 'a3_home') path.push(1)
  assert.equal(replay(path).at(-1)!.curlyPlan, 'confront')
  return path
}

const TO_HOME_CLEAN = prefixTo(bestPath, 'a3_home')
const TO_HOME_LEAK = leakToHome()
const TO_HOME_CONFRONT = confrontToHome()
const TO_ELI = prefixTo(bestPath, 'a3_eli')
const TO_JOAN = prefixTo(bestPath, 'a3_joan')

const finishLetter = (g: Game, note: string): Game => {
  let cur = press(g, `note:${note}`)
  for (let i = 0; cur.home?.writing && i < 10_000; i++) cur = tick(cur, still, DT)
  return cur
}

test('both winter St. Joseph spaces have clear spawns, winter lighting, and soundscapes', () => {
  assert.equal(spaces.hospital.place, 'hospital')
  assert.equal(spaces.hospital.act, 'Act 3: Deep Winter')
  assert.equal(blocked(HOSPITAL_SPAWN, solids(spaces.hospital)), false)
  assert.ok(lighting('hospital', 'winter', 'clear').lamp, 'ward is lit by its ceiling lamps')
  assert.ok(soundscapes.hospital)

  assert.equal(spaces.hospitalLot.place, 'hospitalLot')
  assert.equal(spaces.hospitalLot.act, 'Act 3: Deep Winter')
  assert.equal(blocked(LOT_SPAWN, solids(spaces.hospitalLot)), false)
  const lotNight = lighting('hospitalLot', 'winter', 'night')
  assert.equal(lotNight.lamp?.halo, 4, 'parking lot lamp casts a 4 m ice-fog halo in winter danger')
  assert.equal(lotNight.breath, true)
  assert.equal(lotNight.snowLoad, true)
  assert.equal(soundscapes.hospitalLot, act3Soundscapes.icefog)
})

test('a3_home (no leak): Eli in the ward opens tellEli and police, and both match the --choices path', () => {
  const start = startFrom(hash(TO_HOME_CLEAN), '')
  assert.equal(start.story.scene, 'a3_home')
  assert.equal(place(start.story), 'hospital')
  assert.equal(start.space, 'hospital')
  assert.equal(start.panel, undefined)
  assert.deepEqual(available(start).map((s) => s.id), ['eli'])

  const talking = interact(walk(start, [[ELI_WARD_AT.x, ELI_WARD_AT.z + 1.0]]))
  assert.equal(talking.panel, undefined)
  assert.equal(talking.cutscene?.id, 'a3_home_clean')
  const staged = skipActiveCutscene(talking)
  assert.deepEqual(
    available(staged).map((s) => s.note),
    ['tellEli', 'police'],
  )

  for (const opt of menu(start.story).options) {
    const after = press(staged, `note:${opt.note}`)
    assert.equal(after.story.scene, 'a3_curly')
    assert.equal(after.space, 'huntingCabin')
    assert.deepEqual(after.path, [...TO_HOME_CLEAN, opt.n])
    assert.deepEqual(after.story, textBuild(after), `a3_home:${opt.note} parity`)
    // a3_curly now stages at Curly's hunting cabin (huntingCabin.ts).
    assert.deepEqual(available(after).map((s) => s.id), ['cabin'])

    const next = finishLetter(after, 'continue')
    assert.equal(next.story.scene, 'a3_hangar')
    assert.equal(next.home, undefined)
    assert.deepEqual(next.story, textBuild(next), `a3_home:${opt.note} -> a3_curly parity`)
  }
})

test('a3_home (leaked flight date): Eli asks about the staff car, and tellEli and lie match the --choices path', () => {
  const start = startFrom(hash(TO_HOME_LEAK), '')
  assert.equal(start.story.scene, 'a3_home')
  assert.equal(start.story.leakedFlightDate, true)
  assert.equal(start.space, 'hospital')

  const talking = interact(walk(start, [[ELI_WARD_AT.x, ELI_WARD_AT.z + 1.0]]))
  assert.equal(talking.panel, undefined)
  assert.equal(talking.cutscene?.id, 'a3_home_leaked')
  const staged = skipActiveCutscene(talking)
  assert.deepEqual(
    available(staged).map((s) => s.note),
    ['tellEli', 'lie'],
  )

  for (const opt of menu(start.story).options) {
    const after = press(staged, `note:${opt.note}`)
    assert.equal(after.story.scene, 'a3_curly')
    assert.ok(after.story.evidence.includes('staffCar'))
    assert.deepEqual(after.path, [...TO_HOME_LEAK, opt.n])
    assert.deepEqual(after.story, textBuild(after), `a3_home:${opt.note} (leak) parity`)
  }
})

test('on a non-warn path, finishing Mama’s letter at the desk walks Wade straight into the parking lot for a3_eli', () => {
  const atHome = startFrom(hash(TO_HOME_CONFRONT), '')
  const atCurly = press(interact(walk(atHome, [[ELI_WARD_AT.x, ELI_WARD_AT.z + 1.0]])), 'note:tellEli')
  assert.equal(atCurly.story.scene, 'a3_curly')
  const atLot = finishLetter(atCurly, 'continue')
  assert.equal(atLot.story.scene, 'a3_eli')
  assert.equal(atLot.space, 'hospitalLot')
  assert.equal(atLot.lit, true, 'smoking one-handed in the cold')
  assert.equal(oneHanded(atLot.story), true)
  assert.deepEqual(atLot.story, textBuild(atLot))
})

test('a3_eli (decision 4): parking lot at forty below, deliberate and untimed, exact parity on quiet, report, leverage', () => {
  const start = startFrom(hash(TO_ELI), '')
  assert.equal(start.story.scene, 'a3_eli')
  assert.equal(place(start.story), 'hospitalLot')
  assert.equal(start.space, 'hospitalLot')
  assert.equal(start.lit, true, 'Wade is smoking one-handed in the parking lot')
  assert.equal(oneHanded(start.story), true)
  assert.equal(start.panel, undefined)
  assert.deepEqual(available(start).map((s) => s.id), ['eli'])

  const talking = interact(walk(start, [[ELI_LOT_AT.x, ELI_LOT_AT.z - 1.0]]))
  assert.equal(talking.panel, undefined)
  assert.ok(talking.cutscene?.id === 'a3_eli_lot_trust' || talking.cutscene?.id === 'a3_eli_lot_guarded')
  const staged = skipActiveCutscene(talking)
  // Decision 4 is deliberate and untimed: three distinct diegetic spots, and waiting never auto-decides.
  assert.deepEqual(
    available(staged).map((s) => s.note),
    ['quiet', 'report', 'leverage'],
  )
  const waited = Array.from({ length: 300 }).reduce<Game>((g) => tick(g, still, DT), staged)
  assert.equal(waited.story.scene, 'a3_eli', 'decision 4 never times out')
  assert.deepEqual(available(waited).map((s) => s.note), ['quiet', 'report', 'leverage'])

  for (const opt of menu(start.story).options) {
    const after = press(staged, `note:${opt.note}`)
    assert.equal(after.story.scene, 'a3_rash')
    assert.equal(after.story.eliTrespass, opt.note)
    assert.deepEqual(after.path, [...TO_ELI, opt.n])
    assert.deepEqual(after.story, textBuild(after), `a3_eli:${opt.note} parity`)
  }
})

test('a3_joan: opens in the winter hospital ward using the letters view with Joan’s handwriting and exact parity', () => {
  const start = startFrom(hash(TO_JOAN), '')
  assert.equal(start.story.scene, 'a3_joan')
  assert.equal(place(start.story), 'hospital')
  assert.equal(start.space, 'hospital')
  assert.equal(start.home?.hand, 'joan')
  assert.equal(start.panel?.kind, 'home')
  assert.deepEqual(start.panel?.buttons, [], 'no fallback buttons; every line comes from the letters view')
  const view = sheet(start.home!)
  assert.equal(view.hand, 'joan')
  assert.ok(view.said.includes(mamaReply(0)(start.story)), 'Joan reads Mama’s Tuesday letter before taking his down')
  assert.deepEqual(
    view.buttons.map((b) => b.note),
    ['honest', 'soft', 'lie'],
  )

  for (const opt of menu(start.story).options) {
    const done = finishLetter(start, opt.note)
    assert.equal(done.home, undefined)
    assert.equal(done.story.scene, 'a4_news')
    assert.equal(done.handoff, undefined, 'Act 4 continues in breakupTown, not a text-build handoff')
    assert.equal(done.space, 'breakupTown')
    assert.deepEqual(done.path, [...TO_JOAN, opt.n])
    assert.deepEqual(done.story, textBuild(done), `a3_joan:${opt.note} parity`)
  }
})

// --- #222: St. Joseph's in winter (hospital ward, seasonal hook, and forty-below parking lot) ---

test('the same hospital space data (helpTent) renders summer-flood and deep winter with distinct probe shots (#222)', () => {
  const tent = spaces.helpTent
  const flood = propsIn(tent, 'flood', '1967-08-15T20:00')
  const winter = propsIn(tent, 'winter', '1968-01-20T12:00')
  assert.deepEqual(flood.slice(0, tent.props.length), tent.props)
  assert.deepEqual(winter.slice(0, tent.props.length), tent.props)
  assert.ok(flood.length > tent.props.length && winter.length > tent.props.length)
  assert.notDeepEqual(flood, winter)
  assert.equal(poses.tent?.space, 'helpTent')
  assert.equal(poses.tent_winter?.space, 'helpTent')
  assert.equal(poses.tent_winter?.shot.clock, '1968-01-20T12:00')
})

test('winter hospital ward has brick entrance trim, frosted windows, radiators, beds, desk and clear walking lanes (#222)', () => {
  for (const id of ['brickEntrance', 'windowsAndRadiators', 'beds', 'bedside', 'curtainRails', 'desk', 'cabinet', 'ceilingLights']) {
    assert.ok(wardPieces[id]?.length, `ward piece ${id} is present`)
  }
  assert.ok(
    spaces.hospital.props.every((p) => [p.box.x, p.box.z, p.box.w, p.box.d, p.h].every((n) => Number.isFinite(n)) && p.box.w > 0 && p.box.d > 0 && p.h > 0),
    'all ward props have finite positive dimensions',
  )
  assert.equal(blocked(HOSPITAL_SPAWN, solids(spaces.hospital)), false)
  const wardLight = lighting('hospital', 'winter', 'night')
  assert.deepEqual([wardLight.fogStart, wardLight.fogEnd], [2, 60], 'ward uses indoor fog')
  assert.equal(wardLight.rain, false)
  assert.equal(wardLight.breath, false)
  assert.equal(wardLight.snowLoad, false)
  assert.equal(soundscapes.hospital, act1Soundscapes.hospital)
})

test('forty-below parking lot has brick entrance, snowbanks, plugged-in 1950s-60s vehicles, block-heater posts, pole lamps and idling exhaust plumes (#222)', () => {
  for (const id of ['brickHospital', 'snowBanks', 'vehicles', 'blockHeaterPosts', 'poleLamps', 'exhaustPlumes']) {
    assert.ok(lotPieces[id]?.length, `lot piece ${id} is present`)
  }
  assert.ok(LOT_VEHICLES.length >= 4, 'multiple 1950s-60s vehicles parked in the lot')
  assert.ok(LOT_VEHICLES.some((v) => v.kind === 'sedan') && LOT_VEHICLES.some((v) => v.kind === 'wagon') && LOT_VEHICLES.some((v) => v.kind === 'pickup'))
  const idlingCount = LOT_VEHICLES.filter((v) => v.idling).length
  assert.ok(idlingCount >= 2, 'at least two vehicles idling in the forty-below air')
  // Every vehicle has a solid plug-in post and a flat cord; idling vehicles have rising non-solid flat exhaust plumes.
  assert.ok(lotPieces.blockHeaterPosts!.filter((p) => p.solid).length >= LOT_VEHICLES.length, 'a block-heater post for every parked vehicle')
  assert.ok(lotPieces.blockHeaterPosts!.filter((p) => p.flat).length >= LOT_VEHICLES.length, 'a plug-in cord for every parked vehicle')
  assert.equal(lotPieces.exhaustPlumes!.length, idlingCount * 3, 'tailpipe plus two translucent vapor puffs per idling vehicle')
  assert.ok(lotPieces.exhaustPlumes!.every((p) => !p.solid && p.flat && p.shape === 'cylinder'), 'exhaust plumes are flat cylinders casting no shadows')
  const vaporPuffs = lotPieces.exhaustPlumes!.filter((p) => p.opacity !== undefined)
  assert.equal(vaporPuffs.length, idlingCount * 2, 'two subtle translucent vapor puffs per idling vehicle')
  assert.ok(vaporPuffs.every((p) => (p.opacity ?? 1) < 0.35), 'exhaust vapor puffs stay subtly translucent')
  assert.ok(LOT_LAMPS.length >= 2, 'multiple pole lamps light the lot')
  assert.ok(
    spaces.hospitalLot.props.every((p) => [p.box.x, p.box.z, p.box.w, p.box.d, p.h].every((n) => Number.isFinite(n)) && p.box.w > 0 && p.box.d > 0 && p.h > 0),
    'all lot props have finite positive dimensions',
  )
  assert.equal(blocked(LOT_SPAWN, solids(spaces.hospitalLot)), false)
})

test('parking lot lighting, soundscape and perf budget match docs/art/README.md Act 3 winter row and docs/perf.md (#222)', () => {
  const clear = lighting('hospitalLot', 'winter', 'clear', '1968-01-20T12:00')
  const dusk = lighting('hospitalLot', 'winter', 'dusk', '1968-01-20T15:30')
  const night = lighting('hospitalLot', 'winter', 'night', '1968-01-20T18:00')

  assert.deepEqual([clear.fogStart, clear.fogEnd], bandBySeason.winter.alpenglow.fog)
  assert.equal(clear.sunUp, true)
  assert.ok(clear.sunElevation >= 0 && clear.sunElevation <= 12)
  assert.ok(clear.sunAzimuth >= 160 && clear.sunAzimuth <= 220)

  assert.deepEqual([dusk.fogStart, dusk.fogEnd], bandBySeason.winter.blueHour.fog)
  assert.equal(dusk.sunUp, false)
  assert.equal(dusk.lamp?.color, '#ffd9a0')
  assert.equal(dusk.lamp?.halo, undefined)

  assert.deepEqual([night.fogStart, night.fogEnd], bandBySeason.winter.sodium.fog)
  assert.equal(night.sunUp, false)
  assert.equal(night.lamp?.color, '#ff9a3c')
  assert.equal(night.lamp?.halo, ICE_FOG_HALO, '4 m ice-fog halo on sodium pole lamp at danger')

  for (const l of [clear, dusk, night]) {
    assert.equal(l.rain, false)
    assert.equal(l.breath, true)
    assert.equal(l.snowLoad, true)
  }

  // Soundscape: -40°F snow ground with an idling car layer.
  const bed = soundscapes.hospitalLot
  assert.equal(bed, act3Soundscapes.icefog)
  assert.equal(bed.ground.surface, 'snow')
  assert.equal(bed.ground.tempF, -40)
  assert.ok(bed.layers.some((l) => l.kind === 'idle'), 'idling vehicle engine in the forty-below soundscape')

  // Smoke pose wiring and perf budget headroom.
  assert.equal(poses.hospitalLot?.space, 'hospitalLot')
  assert.equal(poseFor.hospitalLot, 'hospitalLot')
  assert.ok(act3Spaces.includes('hospital') && act3Spaces.includes('hospitalLot'))
  const budgets = parseBudgets(readFileSync(new URL('../../docs/perf.md', import.meta.url), 'utf8'))
  assert.ok(budgets.spaces.hospital, 'hospital has a perf budget row')
  assert.ok(budgets.spaces.hospitalLot, 'hospitalLot has a perf budget row')
  // Keep primitive counts well under the 1,500 draw-call budget even with shadow cascades and fog.
  assert.ok(spaces.hospitalLot.props.length < 250, `lot prop count ${spaces.hospitalLot.props.length} stays well under perf budget`)
  assert.ok(spaces.hospital.props.length < 200, `ward prop count ${spaces.hospital.props.length} stays well under perf budget`)
})

// --- #630: Act 3 winter hospital ward PBR art pass ---

test('winter hospital ward PBR textures exist on disk and every prop meets the roughness floor (#630)', () => {
  const textures = new Set(spaces.hospital.props.flatMap((p) => (p.texture ? [p.texture] : [])))
  for (const expected of [
    'textures/flooded-linoleum-albedo.webp',
    'textures/plank-siding-albedo.webp',
    'textures/wood-floor-albedo.webp',
    'textures/flood-concrete-albedo.webp',
  ]) {
    assert.ok(textures.has(expected), `missing expected ward texture ${expected}`)
  }
  for (const tex of textures) {
    assert.ok(existsSync(new URL(`../public/${tex}`, import.meta.url)), `texture missing on disk: ${tex}`)
  }
  for (const p of spaces.hospital.props) {
    const r = p.roughness ?? p.rough
    if (r !== undefined) assert.ok(r >= 0.35 && r <= 1, `roughness ${r} violates >= 0.35 floor`)
    if (p.metalness !== undefined) assert.ok(p.metalness >= 0 && p.metalness <= 1, `invalid metalness ${p.metalness}`)
  }
  assert.ok(
    spaces.hospital.props.some((p) => p.flat && p.texture === 'textures/flooded-linoleum-albedo.webp' && p.roughness === 0.7),
    'institutional linoleum floor slab uses flat: true and roughness 0.70',
  )
  assert.ok(
    spaces.hospital.props.some((p) => p.solid && p.occludes && p.texture === 'textures/plank-siding-albedo.webp' && p.roughness === 0.84),
    'ward walls use plank-siding PBR texture at roughness 0.84',
  )
})

test('winter hospital ward has practical desk, ceiling, and window lights plus clear walkable spots (#630)', () => {
  const lights = spaces.hospital.props.filter((p) => p.light !== undefined)
  assert.ok(lights.length >= 4, `expected at least 4 practical lights in ward, got ${lights.length}`)
  for (const p of lights) {
    assert.ok(p.light!.intensity > 0 && Number.isFinite(p.light!.intensity))
    assert.ok(p.light!.range > 0 && Number.isFinite(p.light!.range))
  }
  assert.ok(lights.some((p) => p.box.x < -4 && (p.y ?? 0) > 0.8 && (p.y ?? 0) < 1.3), "nurses' station desk lamp light")
  assert.ok(lights.filter((p) => (p.y ?? 0) > 2.6).length >= 2, 'recessed ceiling ward fixture lights')

  const wardSolids = solids(spaces.hospital)
  const wardPropSolids = spaces.hospital.props.filter((p) => p.solid).map((p) => p.box)
  assert.equal(blocked(HOSPITAL_SPAWN, wardSolids), false, 'HOSPITAL_SPAWN must remain clear of solids and figures')
  assert.equal(blocked({ x: ELI_WARD_AT.x - 0.6, z: ELI_WARD_AT.z + 1.1 }, wardSolids), false, 'WARD_STAND must remain clear')
  assert.equal(blocked(ELI_WARD_AT, wardPropSolids), false, 'ELI_WARD_AT must remain clear of solid props')
  assert.equal(blocked(JOAN_WARD_AT, wardPropSolids), false, 'JOAN_WARD_AT must remain clear of solid props')
})

// #644: Jake sits on the east edge of his bed facing east so his shins and boots clear the solid mattress.
test('Jake sits on the edge of his ward bed with shins clear of the solid mattress (#644)', () => {
  const jake = spaces.hospital.figures.find((f) => f.id === 'jake')!
  assert.ok(jake, 'Jake figure present in hospital ward')
  assert.deepEqual(jake.at, JAKE_SEAT_AT)
  const seat = seatAt(spaces.hospital, jake.at)
  assert.ok(seat !== undefined && seat >= 0.5 && seat < 0.75, `Jake seated cleanly on mattress (seatAt=${seat})`)
  // Project 0.4 m forward along Jake's facing direction (where shins/boots drop): must lie outside the mattress box.
  const shinX = jake.at.x + Math.sin(jake.facing) * 0.4
  const shinZ = jake.at.z + Math.cos(jake.facing) * 0.4
  const inMattress = Math.abs(shinX - JAKE_BED_AT.x) < 0.95 / 2 && Math.abs(shinZ - JAKE_BED_AT.z) < 2.0 / 2
  assert.equal(inMattress, false, `Jake shins at (${shinX.toFixed(2)}, ${shinZ.toFixed(2)}) must clear solid mattress`)
})

// #648: Vertical radiator riser pipes sit on the adjacent north wall piers, clear of frosted window glass and sills.
test('ward radiator vertical riser pipes clear all frosted north window glass and sills (#648)', () => {
  const winRad = wardPieces.windowsAndRadiators!
  const windows = winRad.filter((p) => p.glow && p.box.w >= 1.5)
  const risers = winRad.filter((p) => p.shape === 'cylinder' && p.h >= 2.0)
  assert.equal(windows.length, 3, 'three frosted north windows')
  assert.equal(risers.length, 3, 'three vertical radiator riser pipes')
  for (const riser of risers) {
    for (const win of windows) {
      const glassHalf = win.box.w / 2
      const sillHalf = glassHalf + 0.05
      assert.ok(
        Math.abs(riser.box.x - win.box.x) > sillHalf + riser.box.w / 2,
        `riser at x=${riser.box.x} overlaps window/sill at x=${win.box.x} (half=${sillHalf})`,
      )
    }
  }
})
