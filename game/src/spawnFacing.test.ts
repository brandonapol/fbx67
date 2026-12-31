import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Game } from './prologue.ts'
import { available, start } from './prologue.ts'
import type { SpaceId } from './levels.ts'
import { centerOf, spaces } from './levels.ts'
import { ARM, FOV, armFor, blocks, entry, forward, pivot, reach, rigFor, wanted } from './camera.ts'
import type { V3 } from './camera.ts'
import { angleBetween, angleTo, vec } from './world.ts'
import { FLIGHT_TIME, onBoard, planeAt, planeHull } from './flight.ts'
import { prologueSteps } from './drive.ts'
import { startFrom } from './start.ts'
import { starts } from '../smoke/starts.ts'
import { ACT2_PATH } from '../smoke/act2Plan.ts'
import { SPAWN_FACING as KITCHEN } from './kitchen.ts'
import { SPAWN_FACING as OFFICE } from './landoffice.ts'
import { SPAWN_FACING as TENT } from './hospital.ts'
import { SPAWN_FACING as CAFE } from './dottiesCafe.ts'
import { SPAWN_FACING as HOTEL_BAR } from './hotelBar.ts'
import { SPAWN_FACING as STREET } from './officerStop.ts'
import { SPAWN_FACING as OWENS_CAMP } from './owensCamp.ts'
import { SPAWN_FACING as CURLYS_HANGAR } from './curlysHangar.ts'
import { SPAWN_FACING as ICE_JAM } from './iceJam.ts'
import { SPAWN_FACING as HALL } from './chiefsMeeting.ts'
import { COURTHOUSE_SPAWN_FACING, HOTEL_SPAWN_FACING, TOWN_SPAWN_FACING } from './act4Town.ts'
import { SPAWN_FACING as CAMP } from './camp.ts'
import { PAN_FACING, STRIP_FACING } from './bushStrip.ts'
import { FLOOD_FACING } from './highwater.ts'
import { CELL_FACING } from './jail.ts'
import { FACING_HANK } from './barfight.ts'
import { COME_TO_FACING } from './engineOut.ts'

// How the player arrives in every space (#545), as the game itself puts them there: facing into the room or down the
// way on, never a wall or the door they came in by, with the camera's arm clear behind them.

const from = (path: string): Game => startFrom(`#path=${path}`, '')

const rides = (g: Game): boolean => g.ride !== undefined || g.flight !== undefined || g.crash !== undefined || g.stop !== undefined

// The first arrival on foot in each space: the prologue as played, then a start in every later one.
const arrivals: ReadonlyMap<SpaceId, Game> = [
  start(),
  ...prologueSteps('texas', 'stove').filter((g, i, all) => i > 0 && all[i - 1]!.space !== g.space),
  ...starts.map((s) => from(s.path)),
  from(ACT2_PATH),
  from(`${starts.find((s) => s.scene === 'a2_hotel')!.path},1`),
].reduce((m, g) => (m.has(g.space) || rides(g) ? m : m.set(g.space, g)), new Map<SpaceId, Game>())

// Aboard a boat, a truck or a falling plane the seat sets the facing; the base and Cushman (rashNight.ts) have an entry
// for each of their beats, not one spawn; the backdrop has no player in it.
const NOT_ON_FOOT: readonly SpaceId[] = ['cabin', 'highway', 'wreck', 'eielson', 'cushman', 'story']

// The barfight's stool is between Eli's and Curly's, and Wade's bunk is against the barracks wall, so the arm is short.
const CLOSE: readonly SpaceId[] = ['pan', 'barracks', 'rashBarracks']

const FAR = 30
const CHEST = 1.2

const eyeOf = (g: Game): V3 => {
  const s = spaces[g.space]
  const at = pivot(g.pos)
  const to = wanted(rigFor(g.facing, armFor(s, g.pos)), at)
  const k = reach(at, to, s)
  return [at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k, at[2] + (to[2] - at[2]) * k]
}

// Meters straight ahead at chest height to the first solid or, indoors, to the edge of the room: an open door is no
// further than its wall.
const ahead = (g: Game): number => {
  const s = spaces[g.space]
  const f = forward(g.facing)
  const to: V3 = [g.pos.x + f.x * FAR, CHEST, g.pos.z + f.z * FAR]
  const solid = Math.min(...blocks(s).map((b) => entry([g.pos.x, CHEST, g.pos.z], to, b, 0) * FAR), FAR)
  const c = centerOf(s)
  const edge = (p: number, d: number, half: number): number => (Math.abs(d) < 1e-9 ? FAR : (Math.sign(d) * half - p) / d)
  return s.interior ? Math.min(solid, edge(g.pos.x - c.x, f.x, s.size.w / 2), edge(g.pos.z - c.z, f.z, s.size.d / 2)) : solid
}

test('every space a player arrives in on foot is checked here', () => {
  const missing = (Object.keys(spaces) as SpaceId[]).filter((id) => !arrivals.has(id) && !NOT_ON_FOOT.includes(id))
  assert.deepEqual(missing, [])
})

arrivals.forEach((g, id) => {
  if (id === 'story') return
  test(`${id}: arriving, the player faces open room, not a wall or the door they came in by`, () => {
    assert.ok(ahead(g) >= 1.5, `only ${ahead(g).toFixed(2)} m ahead at ${g.pos.x},${g.pos.z} facing ${g.facing.toFixed(2)}`)
  })
  if (!CLOSE.includes(id))
    test(`${id}: arriving, the camera's arm is clear behind the player`, () => {
      const s = spaces[id]
      const at = pivot(g.pos)
      const k = reach(at, wanted(rigFor(g.facing, armFor(s, g.pos)), at), s)
      assert.ok(k >= 0.8, `reach ${k.toFixed(2)}`)
      const [x, , z] = eyeOf(g)
      const c = centerOf(s)
      // Past an open door the arm is clear, but the wall beside it fills the frame.
      if (s.interior) assert.ok(Math.abs(x - c.x) < s.size.w / 2 && Math.abs(z - c.z) < s.size.d / 2, `the camera is outside at ${x.toFixed(1)},${z.toFixed(1)}`)
    })
  if (available(g).length)
    test(`${id}: arriving, something to walk to is ahead`, () => {
      const off = Math.min(...available(g).map((i) => angleBetween(g.facing, angleTo(g.pos, i))))
      assert.ok(off <= Math.PI / 4, `the nearest is ${((off * 180) / Math.PI).toFixed(0)} degrees off`)
    })
})

test('each space is entered by the facing its own file gives it', () => {
  const given: Readonly<Partial<Record<SpaceId, number>>> = {
    kitchen: KITCHEN,
    office: OFFICE,
    cafe: CAFE,
    helpTent: TENT,
    steak: PAN_FACING,
    hotelBar: HOTEL_BAR,
    street: STREET,
    owensCamp: OWENS_CAMP,
    curlysHangar: CURLYS_HANGAR,
    iceJam: ICE_JAM,
    hall: HALL,
    breakupTown: TOWN_SPAWN_FACING,
    hotelLunch: HOTEL_SPAWN_FACING,
    courthouse: COURTHOUSE_SPAWN_FACING,
    camp: CAMP,
    strip: STRIP_FACING,
    flood: FLOOD_FACING,
    jail: CELL_FACING,
    pan: FACING_HANK,
  }
  Object.entries(given).forEach(([id, facing]) => {
    const g = arrivals.get(id as SpaceId)!
    assert.deepEqual([spaces[g.space].spawnFacing, g.facing, g.view, g.pos], [facing, facing, facing, spaces[g.space].spawn], id)
  })
  assert.equal(spaces.wreck.spawnFacing, COME_TO_FACING)
})

test("at the survey camp no part of Curly's plane is in the arriving frame", () => {
  const g = arrivals.get('camp')!
  const eye = eyeOf(g)
  // The frame's half width on an ultrawide screen, 21:9, the camera's FOV being its height.
  const half = Math.atan(Math.tan((FOV * Math.PI) / 360) * (21 / 9))
  const parked = planeAt(FLIGHT_TIME)
  const steps = Array.from({ length: 11 }, (_, i) => i / 10 - 0.5)
  planeHull.forEach(({ box }) =>
    steps.forEach((i) =>
      steps.forEach((j) => {
        const p = onBoard(parked, vec(box.x + box.w * i, box.z + box.d * j))
        const off = angleBetween(g.facing, angleTo(vec(eye[0], eye[2]), p))
        assert.ok(off > half, `the plane at ${p.x.toFixed(1)},${p.z.toFixed(1)} is ${((off * 180) / Math.PI).toFixed(0)} degrees off`)
      }),
    ),
  )
  assert.ok(Math.hypot(eye[0] - g.pos.x, eye[2] - g.pos.z) > ARM.exterior * 0.8)
})
