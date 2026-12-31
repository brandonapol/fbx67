import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { menu, oneHanded, place } from '../../text-game/src/story.ts'
import { mamaReply } from '../../text-game/src/scenes/mama.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, press, still, tick } from './prologue.ts'
import { startFrom } from './start.ts'
import { walk } from './drive.ts'
import { solids, spaces } from './levels.ts'
import { lighting } from './lighting.ts'
import { act3Soundscapes, soundscapes } from './soundscape.ts'
import { sheet } from './letters.ts'
import { ELI_LOT_AT, ELI_WARD_AT, HOSPITAL_SPAWN, LOT_SPAWN } from './winterHospital.ts'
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
  assert.equal(talking.panel?.title, menu(start.story).title)
  assert.equal(talking.panel?.text, menu(start.story).text)
  assert.deepEqual(
    talking.panel?.buttons.filter((b) => b.id.startsWith('note:')).map((b) => b.id),
    ['note:tellEli', 'note:police'],
  )
  assert.equal(focus(press(talking, 'close'))?.id, 'eli', 'stepping back leaves Eli there to talk to again')

  for (const opt of menu(start.story).options) {
    const after = press(talking, `note:${opt.note}`)
    assert.equal(after.story.scene, 'a3_curly')
    assert.equal(after.space, 'hospital')
    assert.deepEqual(after.path, [...TO_HOME_CLEAN, opt.n])
    assert.deepEqual(after.story, textBuild(after), `a3_home:${opt.note} parity`)
    // Mama's letter at the desk opens through the letters view.
    assert.equal(after.home?.hand, 'wade')
    assert.equal(after.panel?.kind, 'home')
    assert.deepEqual(available(after), [])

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
  assert.deepEqual(
    talking.panel?.buttons.filter((b) => b.id.startsWith('note:')).map((b) => b.id),
    ['note:tellEli', 'note:lie'],
  )

  for (const opt of menu(start.story).options) {
    const after = press(talking, `note:${opt.note}`)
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
  assert.equal(talking.panel?.title, menu(start.story).title)
  assert.equal(talking.panel?.text, menu(start.story).text)
  // Decision 4 is deliberate and untimed: only the three notes, no stepping back, and waiting never auto-decides.
  assert.deepEqual(
    talking.panel?.buttons.map((b) => b.id),
    ['note:quiet', 'note:report', 'note:leverage'],
  )
  const waited = Array.from({ length: 300 }).reduce<Game>((g) => tick(g, still, DT), talking)
  assert.equal(waited.story.scene, 'a3_eli', 'decision 4 never times out')
  assert.deepEqual(waited.panel?.buttons, talking.panel?.buttons)

  for (const opt of menu(start.story).options) {
    const after = press(talking, `note:${opt.note}`)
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
