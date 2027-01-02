import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  STROLLER_LOOPS,
  STOP_GAP,
  TRAFFIC_ROUTES,
  YIELD_DISTANCE,
  shouldRunTraffic,
  strollerPose,
  trafficPose,
  trafficProps,
} from './traffic.ts'
import { buildings, doors, secondAveVehicles, vehiclePiece } from './downtown.ts'
import { MAX_VEHICLE_PARTS, MIN_ROUGHNESS } from './vehicles.ts'
import { spaces, solids } from './levels.ts'
import { blocked, distance, vec } from './world.ts'

test('shouldRunTraffic enables traffic only in dry downtown, never in flood, line, or cushman', () => {
  assert.equal(shouldRunTraffic('downtown', 'summer'), true)
  assert.equal(shouldRunTraffic('downtown', 'freezeup'), true)
  assert.equal(shouldRunTraffic('downtown', 'winter'), true)
  assert.equal(shouldRunTraffic('downtown', 'flood'), false)
  assert.equal(shouldRunTraffic('flood', 'flood'), false)
  assert.equal(shouldRunTraffic('line', 'flood'), false)
  assert.equal(shouldRunTraffic('cushman', 'winter'), false)
  assert.equal(shouldRunTraffic('street', 'freezeup'), false)
})

test('trafficPose is deterministic at t = 0 and when reduced motion is active', () => {
  for (const route of TRAFFIC_ROUTES) {
    const a = trafficPose(route, 0)
    const b = trafficPose(route, 0)
    assert.deepEqual(a, b, `${route.id} deterministic at t = 0`)
    assert.equal(a.yielding, false)

    const reducedAt10 = trafficPose(route, 10, undefined, true)
    assert.deepEqual(reducedAt10.at, a.at, `${route.id} frozen under reduced motion`)
    assert.equal(reducedAt10.speed, 0)
  }
})

test('trafficPose advances smoothly along each lane and wraps cleanly at loop end', () => {
  for (const route of TRAFFIC_ROUTES) {
    const len = distance(route.from, route.to)
    const period = len / route.speed
    const p0 = trafficPose(route, 0)
    const p1 = trafficPose(route, 1)
    assert.ok(Math.abs(distance(p0.at, p1.at) - route.speed) < 1e-6 || p1.along < p0.along, `${route.id} advances by speed per second`)

    // Full period returns to the exact starting position.
    const wrapped = trafficPose(route, period)
    assert.ok(distance(p0.at, wrapped.at) < 1e-6, `${route.id} wraps cleanly after one full period`)
    assert.ok(wrapped.along >= 0 && wrapped.along < len)
  }
})

test('trafficPose yields and stops smoothly when the player is ahead within ~6 m in the lane', () => {
  const east = TRAFFIC_ROUTES.find((r) => r.id === 'secondEast')!
  const p0 = trafficPose(east, 0)
  // Place player 5 m ahead of the car in the same lane (within YIELD_DISTANCE = 6.5 m).
  const playerAhead = vec(p0.at.x + 5.0, p0.at.z)
  const slowing = trafficPose(east, 0, playerAhead)
  assert.equal(slowing.yielding, true, 'car notices player 5 m ahead')
  assert.ok(slowing.speed < east.speed, 'car slows down smoothly when player is ahead')

  // As time advances while the player stays in the lane, the car stops cleanly at STOP_GAP before the player.
  const stopped = trafficPose(east, 1.5, playerAhead)
  assert.equal(stopped.yielding, true)
  assert.equal(stopped.speed, 0, 'car comes to a complete stop before reaching the player')
  assert.ok(
    playerAhead.x - stopped.at.x >= STOP_GAP - 1e-6,
    `car maintains >= ${STOP_GAP} m clearance (actual ${(playerAhead.x - stopped.at.x).toFixed(2)} m)`,
  )

  // Player off the lane (on the sidewalk) does not trigger yielding.
  const onSidewalk = vec(p0.at.x + 5.0, 50.5)
  const clear = trafficPose(east, 0, onSidewalk)
  assert.equal(clear.yielding, false, 'car does not yield to player on sidewalk')
  assert.equal(clear.speed, east.speed)

  // Player far ahead (> YIELD_DISTANCE) does not trigger yielding.
  const farAhead = vec(p0.at.x + YIELD_DISTANCE + 4, p0.at.z)
  const cruising = trafficPose(east, 0, farAhead)
  assert.equal(cruising.yielding, false)
})

test('traffic vehicles stay clear of parked Second Ave curb vehicles and honor vehicle part & roughness rules', () => {
  const parked = secondAveVehicles.map(vehiclePiece)
  for (const route of TRAFFIC_ROUTES) {
    const props = trafficProps(route)
    assert.ok(props.length > 0 && props.length <= MAX_VEHICLE_PARTS, `${route.id} part count ${props.length}`)
    for (const p of props) {
      assert.ok(!p.solid, `${route.id} dynamic traffic prop should not be static solid`)
      if (p.roughness !== undefined) assert.ok(p.roughness >= MIN_ROUGHNESS)
    }

    // Second Ave moving lanes clear every parked curb vehicle laterally.
    if (route.id.startsWith('second')) {
      for (const pv of parked) {
        const dz = Math.abs(route.from.z - pv.box.z)
        assert.ok(dz >= pv.box.d / 2 + 0.91, `${route.id} clears parked vehicle at (${pv.box.x}, ${pv.box.z})`)
      }
    }
  }
})

test('ambient strolling townsfolk loops are deterministic at t = 0, avoid doorways/solids, and yield to the player', () => {
  assert.ok(STROLLER_LOOPS.length >= 3 && STROLLER_LOOPS.length <= 4)
  const downtownSolids = solids(spaces.downtown)
  const doorwayPoints = [
    ...doors.map((d) => d.at),
    ...buildings.flatMap((b) => (b.door ? [b.door] : [])),
  ]

  for (const loop of STROLLER_LOOPS) {
    const p0 = strollerPose(loop, 0)
    assert.deepEqual(p0, strollerPose(loop, 0), `${loop.id} deterministic at t = 0`)
    assert.deepEqual(strollerPose(loop, 12, undefined, true).at, p0.at, `${loop.id} frozen under reduced motion`)
    assert.notDeepEqual(p0.at, strollerPose(loop, 5).at, `${loop.id} advances over time`)

    // Sample across a full ping-pong cycle to verify no stroller clips a solid or blocks a doorway.
    const cycle = (2 * distance(loop.from, loop.to)) / loop.speed
    for (let k = 0; k <= 24; k++) {
      const pose = strollerPose(loop, (cycle * k) / 24)
      assert.equal(blocked(pose.at, downtownSolids), false, `${loop.id} clear of solids at step ${k}`)
      for (const d of doorwayPoints) {
        assert.ok(distance(pose.at, d) >= 1.2, `${loop.id} avoids doorway at (${d.x}, ${d.z})`)
      }
    }

    // Player standing directly ahead triggers a gentle lateral sidestep yield.
    const ahead = vec(p0.at.x + Math.sin(p0.yaw) * 1.0, p0.at.z + Math.cos(p0.yaw) * 1.0)
    const yielded = strollerPose(loop, 0, ahead)
    assert.equal(yielded.yielding, true, `${loop.id} yields when player stands ahead`)
    assert.ok(distance(yielded.at, p0.at) > 0.1, `${loop.id} sidesteps laterally`)
  }
})
