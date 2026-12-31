import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Block, FollowOptions, Frame, Look, Rig, V3 } from './camera.ts'
import {
  ARM,
  CEILING,
  EYE,
  FLOOR,
  MARGIN,
  PITCH_MAX,
  PITCH_MIN,
  RECENTER_DELAY,
  SHOULDER,
  TOO_CLOSE,
  armFor,
  blocks,
  entry,
  follow,
  orbit,
  place,
  reach,
  rigFor,
  toWorld,
  wanted,
} from './camera.ts'
import { solids, spaces } from './levels.ts'
import { bodies } from './cast.ts'
import type { Prop, Space } from './levels.ts'
import { blocked, vec } from './world.ts'
import type { Rect } from './downtown.ts'
import { PORCH, WALKWAY } from './highwater.ts'
import type { Vec } from './world.ts'
import { cameraOptions, footY, isIndoors, playerBody, skiRestPitch, start } from './prologue.ts'
import { DORM, HANGAR, LAB, SQUADRON, indoors as eielsonIndoors, spawnAt as eielsonSpawn } from './eielson.ts'
import { TRUCK_HULL, seatAt as truckSeatAt, truckAt } from './roadsideStop.ts'
import { CRASH_TIME, lucySeat, planeIn } from './engineOut.ts'
import { OWEN_SEAT, TOWN_TIME, planeAt, planeHull, seatAt as planeSeatAt } from './flight.ts'
import { setOff } from './skiing.ts'
import { begin as beginBar, seatOf, sit as sitBar } from './hotelBar.ts'

const near = (a: number, b: number, eps = 1e-9): boolean => Math.abs(a - b) < eps

const still: Look = { yaw: 0, pitch: 0 }

const DT = 1 / 30

const clearance = (p: V3, s: Space): number =>
  Math.min(
    ...blocks(s).map((b) => {
      const dx = Math.max(b.box.x - b.box.w / 2 - p[0], 0, p[0] - b.box.x - b.box.w / 2)
      const dy = Math.max(b.y0 - p[1], 0, p[1] - b.y1)
      const dz = Math.max(b.box.z - b.box.d / 2 - p[2], 0, p[2] - b.box.z - b.box.d / 2)
      return Math.hypot(dx, dy, dz)
    }),
  )

const frames = (s: Space, pos: Vec, facing: number, rig: Rig, n: number, look: Look = still): Frame =>
  Array.from({ length: n }).reduce<Frame>((f) => follow(f.rig, s, pos, facing, look, DT), follow(rig, s, pos, facing, look, DT))

test('orbit turns freely and clamps the pitch to -20..+15 degrees', () => {
  const r = rigFor(0, ARM.interior)
  assert.ok(near(orbit(r, { yaw: 7, pitch: 0 }).yaw, 7))
  assert.ok(near(orbit(r, { yaw: 0, pitch: 5 }).pitch, (15 * Math.PI) / 180))
  assert.ok(near(orbit(r, { yaw: 0, pitch: -5 }).pitch, (-20 * Math.PI) / 180))
  assert.equal(PITCH_MAX, orbit(r, { yaw: 0, pitch: 5 }).pitch)
  assert.equal(PITCH_MIN, orbit(r, { yaw: 0, pitch: -5 }).pitch)
})

test('the stick moves Owen relative to the camera', () => {
  const north = toWorld({ x: 0, y: 1 }, Math.PI)
  assert.ok(near(north.x, 0) && near(north.z, -1))
  const east = toWorld({ x: 1, y: 0 }, Math.PI)
  assert.ok(near(east.x, 1) && near(east.z, 0))
  const turned = toWorld({ x: 0, y: 1 }, Math.PI / 2)
  assert.ok(near(turned.x, 1) && near(turned.z, 0))
})

test('at rest the camera is level at eye height, 2.6 m back and 0.5 m to the right in the open', () => {
  const pos = vec(0, -6)
  const { pose, rig } = frames(spaces.camp, pos, Math.PI, rigFor(Math.PI, ARM.exterior), 30)
  assert.ok(near(rig.reach, 1))
  assert.ok(Math.abs(pose.eye[1] - 1.7) <= 0.2 && near(pose.eye[1], EYE))
  assert.ok(near(pose.target[1], pose.eye[1]))
  assert.ok(near(pose.eye[2], pos.z + ARM.exterior, 1e-6))
  assert.ok(near(pose.eye[0], pos.x + SHOULDER, 1e-6))
})

test('the boom is 1.8 m indoors, and crossing into a new space blends it over 0.4 s', () => {
  assert.equal(ARM.interior, 1.8)
  assert.equal(ARM.exterior, 2.6)
  const first = follow(rigFor(Math.PI, ARM.exterior), spaces.room, vec(0, 0), Math.PI, still, DT)
  assert.ok(first.rig.base < ARM.exterior && first.rig.base > ARM.interior)
  const midway = frames(spaces.room, vec(0, 0), Math.PI, first.rig, 4)
  assert.ok(midway.rig.base > ARM.interior + 0.1)
  const later = frames(spaces.room, vec(0, 0), Math.PI, first.rig, 10)
  assert.ok(near(later.rig.base, ARM.interior))
})

test('looking up lowers the camera, looking down raises it, and both return to level when released', () => {
  const s = spaces.camp
  const pos = vec(0, -6)
  const up = follow(rigFor(Math.PI, ARM.exterior), s, pos, Math.PI, { yaw: 0, pitch: 1 }, DT)
  assert.ok(up.rig.pitch > 0 && up.pose.eye[1] < EYE && up.pose.target[1] > up.pose.eye[1])
  const down = follow(rigFor(Math.PI, ARM.exterior), s, pos, Math.PI, { yaw: 0, pitch: -1 }, DT)
  assert.ok(down.rig.pitch < 0 && down.pose.eye[1] > EYE)
  const released = frames(s, pos, Math.PI, down.rig, 60)
  assert.ok(Math.abs(released.rig.pitch) < 0.01)
})

test('the camera recenters behind Owen after a short idle, and not while the player is looking', () => {
  const s = spaces.camp
  const pos = vec(0, -6)
  const turned = orbit(rigFor(Math.PI, ARM.exterior), { yaw: 1.2, pitch: 0 })
  const soon = frames(s, pos, Math.PI, turned, Math.floor(RECENTER_DELAY / DT) - 5)
  assert.ok(near(soon.rig.yaw, turned.yaw))
  const later = frames(s, pos, Math.PI, soon.rig, 120)
  assert.ok(Math.abs(later.rig.yaw - Math.PI) < 0.02)
  const busy = frames(s, pos, Math.PI, turned, 120, { yaw: 0.001, pitch: 0 })
  assert.ok(busy.rig.yaw > turned.yaw)
})

// A room's whole floor; in the flooded street, the porch and walkway Owen can reach (highwater.ts).
const areaOf = (s: Space): Rect =>
  s.id === 'flood' ? [WALKWAY[0], WALKWAY[1], PORCH[2], WALKWAY[3]] : [-s.size.w / 2, s.size.w / 2, -s.size.d / 2, s.size.d / 2]

const sample = (s: Space, step: number): readonly Vec[] => {
  const [x0, x1, z0, z1] = areaOf(s)
  return Array.from({ length: Math.floor((x1 - x0) / step) + 1 }).flatMap((_, i) =>
    Array.from({ length: Math.floor((z1 - z0) / step) + 1 }).map((__, j) => vec(x0 + i * step, z0 + j * step)),
  )
}

const sweeps = [
  [spaces.bar, 0.5],
  [spaces.boarding, 0.5],
  [spaces.room, 0.5],
  [spaces.camp, 1],
  [spaces.flood, 0.5],
] as const

sweeps.forEach(([s, step]) =>
  test(`in ${s.name} the camera never enters a wall, a prop, a person or the floor${s.interior ? ' or the ceiling' : ''}`, () => {
    const spots = sample(s, step).filter((p) => !blocked(p, solids(s)))
    const yaws = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)
    const pitches = [PITCH_MIN, 0, PITCH_MAX]
    assert.ok(spots.length > 20)
    spots.forEach((pos) =>
      yaws.forEach((yaw) =>
        pitches.forEach((pitch) => {
          const { pose } = follow({ ...rigFor(yaw, armFor(s)), pitch }, s, pos, yaw, still, DT)
          const where = `${pos.x},${pos.z} yaw ${yaw.toFixed(2)} pitch ${pitch.toFixed(2)}`
          assert.ok(clearance(pose.eye, s) >= MARGIN - 1e-2, `eye too close to a solid at ${where}`)
          assert.ok(pose.eye[1] >= FLOOR - 1e-6, `eye through the floor at ${where}`)
          if (s.interior) {
            assert.ok(pose.eye[1] <= CEILING, `eye through the ceiling at ${where}`)
            assert.ok(Math.abs(pose.eye[0]) < s.size.w / 2 && Math.abs(pose.eye[2]) < s.size.d / 2, `eye outside at ${where}`)
          }
        }),
      ),
    )
  }),
)

test('a pivot inside a block pulls the camera all the way in instead of skipping it', () => {
  const b = { box: { x: 0, z: 0, w: 1, d: 1 }, y0: 0, y1: 2 }
  assert.equal(entry([0, 1, 0], [0, 1, 5], b), 0)
  assert.equal(entry([0, 1, 3], [0, 1, 5], b), 1)
})

test('backed into the corner of the bar, the arm pulls in at once and lets out smoothly', () => {
  const bar = spaces.bar
  const corner = vec(5.4, 4.4)
  const out = frames(bar, vec(0, 0), (-3 * Math.PI) / 4, rigFor((-3 * Math.PI) / 4, ARM.interior), 30)
  const pulled = follow(out.rig, bar, corner, (-3 * Math.PI) / 4, still, DT)
  assert.ok(pulled.rig.reach < 0.6)
  assert.ok(clearance(pulled.pose.eye, bar) >= MARGIN - 1e-2)
  const freed = follow(pulled.rig, bar, vec(0, 0), (-3 * Math.PI) / 4, still, DT)
  assert.ok(freed.rig.reach > pulled.rig.reach && freed.rig.reach < 1)
})

test("the arm hangs from the player's eye: Wade's camera rides higher than Owen's by the difference in eye height", () => {
  assert.equal(bodies.owen.eye, EYE)
  assert.ok(bodies.wade.eye > bodies.owen.eye)
  const s = spaces.line
  const at = (eye: number): number => follow(rigFor(Math.PI, ARM.exterior), s, s.spawn, Math.PI, still, DT, 0, eye).pose.eye[1]
  assert.ok(near(at(bodies.wade.eye) - at(bodies.owen.eye), bodies.wade.eye - bodies.owen.eye, 1e-6))
})

test('walking alongside a right-hand wall shifts the shoulder instead of collapsing reach below TOO_CLOSE (#541)', () => {
  const hall: Space = {
    id: 'bar',
    name: 'Test hall',
    interior: true,
    size: { w: 10, d: 20 },
    ground: '#444444',
    spawn: vec(0, 0),
    // A solid wall immediately to the player's right (+x when facing north, yaw = Math.PI).
    props: [{ box: { x: 0.75, z: 0, w: 0.2, d: 18 }, h: 3, color: '#666666', solid: true, occludes: true }],
    figures: [],
    spots: [],
  }
  const pos = vec(0.35, 0)
  const rig0 = rigFor(Math.PI, ARM.interior)
  const from: V3 = [pos.x, EYE, pos.z]
  // Confirm the rigid right-shoulder ray would collapse below TOO_CLOSE.
  const rightAim = wanted(rig0, from, SHOULDER)
  const rightDist = reach(from, rightAim, hall) * Math.hypot(rightAim[0] - from[0], rightAim[1] - from[1], rightAim[2] - from[2])
  assert.ok(rightDist < TOO_CLOSE, `expected right-shoulder ray to collapse, got ${rightDist.toFixed(3)} m`)

  // follow() slides the shoulder toward center/left and keeps the player cleanly framed.
  const framed = follow(rig0, hall, pos, Math.PI, still, DT)
  const eyeDist = Math.hypot(framed.pose.eye[0] - from[0], framed.pose.eye[1] - from[1], framed.pose.eye[2] - from[2])
  assert.ok(eyeDist >= TOO_CLOSE, `expected eyeDist >= ${TOO_CLOSE}, got ${eyeDist.toFixed(3)} m`)
  assert.equal(framed.pose.close, false)
  assert.ok(framed.rig.shoulder < SHOULDER, `expected shoulder < ${SHOULDER}, got ${framed.rig.shoulder}`)
  assert.ok(clearance(framed.pose.eye, hall) >= MARGIN - 1e-2)

  // Moving back into the open smoothly eases the shoulder back toward SHOULDER.
  const open = frames(hall, vec(-3, 0), Math.PI, framed.rig, 45)
  assert.ok(open.rig.shoulder > framed.rig.shoulder && open.rig.shoulder <= SHOULDER)
  assert.ok(near(open.rig.shoulder, SHOULDER, 0.02))
})

// Transform a world-space point into a vehicle's local frame (where +z is forward along heading, y is up from baseY).
const toVehicleLocal = (p: V3, at: Vec, baseY: number, heading: number): V3 => {
  const dx = p[0] - at.x
  const dz = p[2] - at.z
  const s = Math.sin(heading)
  const c = Math.cos(heading)
  return [dx * c - dz * s, p[1] - baseY, dx * s + dz * c]
}

const hullBlocks = (hull: readonly Prop[]): readonly Block[] =>
  hull.map((p) => ({ box: p.box, y0: p.y ?? 0, y1: (p.y ?? 0) + p.h }))

const assertHullClear = (pose: Frame['pose'], at: Vec, baseY: number, heading: number, hull: readonly Prop[], label: string): void => {
  const bs = hullBlocks(hull)
  const eye = toVehicleLocal(pose.eye, at, baseY, heading)
  const dir: V3 = [pose.target[0] - pose.eye[0], pose.target[1] - pose.eye[1], pose.target[2] - pose.eye[2]]
  const aheadWorld: V3 = [pose.eye[0] + dir[0] * 20, pose.eye[1] + dir[1] * 20, pose.eye[2] + dir[2] * 20]
  const ahead = toVehicleLocal(aheadWorld, at, baseY, heading)
  bs.forEach((b, i) => {
    const inside =
      eye[0] > b.box.x - b.box.w / 2 &&
      eye[0] < b.box.x + b.box.w / 2 &&
      eye[1] > b.y0 &&
      eye[1] < b.y1 &&
      eye[2] > b.box.z - b.box.d / 2 &&
      eye[2] < b.box.z + b.box.d / 2
    assert.equal(inside, false, `${label}: eye inside hull piece ${i}`)
    assert.equal(entry(eye, ahead, b, 0), 1, `${label}: forward sight ray blocked by hull piece ${i}`)
  })
}

test('highway, wreck crash glide, and flight cameras stay clear of solid truck and plane hulls (#541)', () => {
  const base = start()
  // Richardson Highway: check start, mid-drive, and parked at turnout.
  ;[0, 4, 8].forEach((t) => {
    const seat = truckSeatAt(base.story, t)
    const truck = truckAt(base.story, t)
    const g = { ...base, space: 'highway' as const, stop: t, pos: seat.at, facing: seat.heading, view: seat.heading }
    const opts = cameraOptions(g)
    const placed = place({ rig: rigFor(0, ARM.exterior), key: '' }, g, opts)
    const { pose } = follow(placed.rig, spaces.highway, g.pos, g.facing, still, DT, 0, playerBody(g).eye + footY(g), g.facing, opts)
    assertHullClear(pose, truck.at, 0, truck.heading, TRUCK_HULL, `highway t=${t}`)
  })

  // Wreck crash glide: check start, mid-glide, and spruce approach before impact.
  ;[0, 2, 5, 8, 9.5].forEach((t) => {
    const seat = lucySeat(t)
    const plane = planeIn(t)
    const g = { ...base, space: 'wreck' as const, crash: t, pos: seat.at, facing: seat.heading, view: seat.heading }
    const opts = cameraOptions(g)
    const placed = place({ rig: rigFor(0, ARM.exterior), key: '' }, g, opts)
    const { pose } = follow(placed.rig, spaces.wreck, g.pos, g.facing, still, DT, 0, bodies.lucy.eye + footY(g), g.facing, opts)
    assertHullClear(pose, plane.at, plane.y, plane.heading, planeHull, `wreck crash t=${t}`)
  })

  // Flight north: over town and approaching camp.
  ;[0, 12, TOWN_TIME + 4].forEach((t) => {
    const seat = planeSeatAt(t, OWEN_SEAT)
    const plane = planeAt(t)
    const space = t < TOWN_TIME ? ('downtown' as const) : ('camp' as const)
    const g = { ...base, space, flight: t, pos: seat.at, facing: seat.heading, view: seat.heading }
    const opts = cameraOptions(g)
    const placed = place({ rig: rigFor(0, ARM.exterior), key: '' }, g, opts)
    const { pose } = follow(placed.rig, spaces[space], g.pos, g.facing, still, DT, 0, bodies.owen.eye + footY(g), g.facing, opts)
    assertHullClear(pose, plane.at, plane.y, plane.heading, planeHull, `flight t=${t}`)
  })
  assert.ok(CRASH_TIME > 9.5)
})

test('skiing biases resting camera pitch along the slope grade without clipping the creek floor (#541)', () => {
  const base = start()
  // Downhill ridge: -22 m over 70 m (~-17.5°).
  const ridge = setOff('ridge')
  const downRest = skiRestPitch(ridge.pos, ridge.facing)
  assert.ok(downRest < -0.17 && downRest >= PITCH_MIN, `expected downhill pitch < -10°, got ${(downRest * 180) / Math.PI}°`)
  const gRidge = { ...base, space: 'search' as const, ski: ridge.ski, pos: ridge.pos, facing: ridge.facing, view: ridge.facing }
  const ridgeOpts: FollowOptions | undefined = cameraOptions(gRidge)
  const settledDown = Array.from({ length: 60 }).reduce<Frame>(
    (f) => follow(f.rig, spaces.search, gRidge.pos, gRidge.facing, still, DT, 0, bodies.wade.eye + footY(gRidge), undefined, ridgeOpts),
    follow(rigFor(gRidge.facing, ARM.exterior), spaces.search, gRidge.pos, gRidge.facing, still, DT, 0, bodies.wade.eye + footY(gRidge), undefined, ridgeOpts),
  )
  assert.ok(near(settledDown.rig.pitch, downRest, 0.02), `expected settled pitch near ${downRest}, got ${settledDown.rig.pitch}`)
  assert.ok(settledDown.pose.target[1] < settledDown.pose.eye[1], 'downhill gaze tilts down along the slope')
  assert.ok(near(settledDown.rig.reach, 1))

  // Uphill creek: starts at y = -30 m, must pitch gently up without hitting the y = 0.3 floor plane.
  const creek = setOff('creek')
  const upRest = skiRestPitch(creek.pos, creek.facing)
  assert.ok(upRest > 0.1 && upRest <= PITCH_MAX, `expected uphill pitch > 6°, got ${(upRest * 180) / Math.PI}°`)
  const gCreek = { ...base, space: 'search' as const, ski: creek.ski, pos: creek.pos, facing: creek.facing, view: creek.facing }
  const creekOpts = cameraOptions(gCreek)
  const settledUp = Array.from({ length: 60 }).reduce<Frame>(
    (f) => follow(f.rig, spaces.search, gCreek.pos, gCreek.facing, still, DT, 0, bodies.wade.eye + footY(gCreek), undefined, creekOpts),
    follow(rigFor(gCreek.facing, ARM.exterior), spaces.search, gCreek.pos, gCreek.facing, still, DT, 0, bodies.wade.eye + footY(gCreek), undefined, creekOpts),
  )
  assert.ok(near(settledUp.rig.pitch, upRest, 0.02))
  assert.ok(near(settledUp.rig.reach, 1), `expected full reach on creek slope, got ${settledUp.rig.reach}`)
})

test('Eielson uses the interior boom and indoor pace inside walkable buildings and exterior boom outdoors (#541)', () => {
  const mid = ([x0, x1, z0, z1]: Rect): Vec => vec((x0 + x1) / 2, (z0 + z1) / 2)
  ;[DORM, SQUADRON, LAB, HANGAR].forEach((r) => {
    const p = mid(r)
    assert.equal(eielsonIndoors(p), true)
    assert.equal(armFor(spaces.eielson, p), ARM.interior)
    assert.equal(isIndoors({ ...start(), space: 'eielson', pos: p }), true)
  })
  const gate = eielsonSpawn('eielsonGate')
  const out = vec(gate.x, gate.z)
  assert.equal(eielsonIndoors(out), false)
  assert.equal(armFor(spaces.eielson, out), ARM.exterior)
  assert.equal(isIndoors({ ...start(), space: 'eielson', pos: out }), false)

  // Stepping inside the photo lab blends the boom smoothly down from exterior to interior.
  const labPos = vec(eielsonSpawn('photoLab').x, eielsonSpawn('photoLab').z)
  const blended = frames(spaces.eielson, labPos, 0, rigFor(0, ARM.exterior), 15)
  assert.ok(near(blended.rig.base, ARM.interior))
})

test('sitting on hotelBar boothStool smoothly aligns rig.yaw toward seat.facing immediately (#541)', () => {
  const seat = seatOf('boothStool')
  const g = {
    ...start(),
    space: 'hotelBar' as const,
    pos: seat.at,
    facing: seat.facing,
    view: seat.facing,
    bar: sitBar(beginBar(), 'boothStool'),
  }
  const opts = cameraOptions(g)
  // Stale yaw 0.5 from walking toward the southeast alcove partition wall.
  const stale = rigFor(0.5, ARM.interior)
  const first = follow(stale, spaces.hotelBar, g.pos, g.facing, still, DT, 0, bodies.wade.eye, undefined, opts)
  const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
  assert.ok(Math.abs(wrap(first.rig.yaw - seat.facing)) < Math.abs(wrap(stale.yaw - seat.facing)), 'begins aligning on frame 1')

  const after = Array.from({ length: 45 }).reduce<Frame>(
    (f) => follow(f.rig, spaces.hotelBar, g.pos, g.facing, still, DT, 0, bodies.wade.eye, undefined, opts),
    first,
  )
  assert.ok(Math.abs(wrap(after.rig.yaw - seat.facing)) < 0.08, `expected yaw near ${seat.facing}, got ${after.rig.yaw}`)
})
