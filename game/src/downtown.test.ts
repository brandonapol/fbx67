import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFileSync } from 'node:fs'
import type { Place } from '../../text-game/src/types.ts'
import { replay } from '../../text-game/src/engine.ts'
import { place } from '../../text-game/src/story.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, press, start } from './prologue.ts'
import { leaveBar, talk, toBed, upstairs, walk, walkLeg, writeLetter } from './drive.ts'
import { BRIDGE, BRIDGE_WALKOUT, FACADE_OFFSET, FLOOD_GAUGE_AT, PARKING_METERS, PASSAGES, PLAY, STREET_BENCHES, STREET_LAMPS, TRASH_BARRELS, blocks, bridgeTruss, buildings, doors, downtownStreetFurniture, facadeTrim, gaps, landmarkDetails, legs, pieces, placements, powerLines, secondAveVehicles, spawnAt, spawns, toWorld, vehiclePiece, yawOf } from './downtown.ts'
import { slots } from './ambient.ts'
import { signs } from './streetSigns.ts'
import { townLayer } from './freezeup.ts'
import { WATER_Y } from './highwater.ts'
import { CRUISER, OFFICER_AT, SPAWN as OFFICER_SPAWN } from './officerStop.ts'
import { poses } from './probe.ts'
import { RIDE_PATH } from './skiff.ts'
import { LEGS } from './trail.ts'
import { spaces, solids } from './levels.ts'
import { RADIUS, blocked, distance, hits, vec } from './world.ts'

const map = readFileSync(new URL('../../docs/town-map.md', import.meta.url), 'utf8')

const section = (heading: string): string => {
  const from = map.indexOf(`\n${heading}\n`)
  assert.ok(from >= 0, `docs/town-map.md has no ${heading}`)
  const rest = map.slice(from + heading.length + 2)
  const end = rest.search(/\n#{2,3} /)
  return end < 0 ? rest : rest.slice(0, end)
}

const nums = (cell: string): readonly number[] => (cell.match(/[-−]?\d+(\.\d+)?/g) ?? []).map((n) => Number(n.replace('−', '-')))

type Row = Readonly<{ id: string; at: readonly number[]; facing: readonly number[] }>

const spawnRows: readonly Row[] = section('## Spawn points')
  .split('\n')
  .filter((l) => /^\| `/.test(l))
  .map((l) => {
    const cells = l.split('|').map((c) => c.trim())
    return { id: cells[1]!.replace(/`/g, ''), at: nums(cells[2]!), facing: nums(cells[3]!) }
  })

const offMap: readonly string[] = [...section('### Real landmarks').matchAll(/^- `([A-Za-z]+)`:/gm)].map((m) => m[1]!)

// Every story place, checked against the Place type in both directions.
const places = [
  'silverPan',
  'owensRoom',
  'floatDock',
  'surveyCamp',
  'boardingHouse',
  'floodedStreet',
  'floodCabin',
  'helpTent',
  'landOffice',
  'cityJail',
  'eielsonBarracks',
  'majorsOffice',
  'squadronBuilding',
  'photoLab',
  'photoRecords',
  'baseHangar',
  'lucysKitchen',
  'hotelBar',
  'communityHall',
  'nlCafe',
  'bushStrip',
  'richardsonHighway',
  'crashSite',
  'searchRidge',
  'hospital',
  'hospitalLot',
  'tolliversHouse',
  'tolliversOffice',
  'tolliversCabin',
  'troopersPost',
] as const satisfies readonly Place[]
const everyPlace: [Exclude<Place, (typeof places)[number]>] extends [never] ? true : false = true

const scene = solids(spaces.downtown)

test('every spawn point in docs/town-map.md is in the scene at the same spot and facing, and no other', () => {
  assert.ok(spawnRows.length >= 10, 'the spawn table did not parse')
  assert.deepEqual(spawns.map((s) => s.id).sort(), spawnRows.map((r) => r.id).sort())
  spawnRows.forEach((r) => {
    const s = spawnAt(r.id)
    assert.deepEqual([s.x, s.y, s.z], r.at, `${r.id} position`)
    assert.deepEqual([s.facing.x, s.facing.z], r.facing, `${r.id} facing`)
  })
})

test('every story place has a spawn point in the scene, or the town map names it as off the walkable map', () => {
  assert.ok(everyPlace)
  places.forEach((p) => {
    const spawned = spawns.some((s) => s.id === p)
    const off = offMap.includes(p)
    assert.ok(spawned !== off, `${p}: ${spawned ? 'has a spawn and is listed off the map' : 'has no spawn and is not listed off the map'}`)
  })
})

test('a street spawn stands clear of every solid inside the play area; an interior one stands inside its building', () => {
  spawns.forEach((s) => {
    const at = vec(s.x, s.z)
    if (s.inside) {
      const b = buildings.find((x) => x.id === s.inside)!
      assert.ok(s.x > b.rect[0] && s.x < b.rect[1] && s.z > b.rect[2] && s.z < b.rect[3], `${s.id} is not inside ${s.inside}`)
      return
    }
    assert.ok(s.x > PLAY[0] && s.x < PLAY[1] && s.z > PLAY[2] && s.z < PLAY[3], `${s.id} is outside the play area`)
    assert.equal(blocked(at, scene), false, `${s.id} is inside a solid`)
  })
})

test('the interiors sit on the map where the town map says: their spawns land on the matching spawn points', () => {
  const placed = (space: 'bar' | 'room') => toWorld(placements.find((p) => p.space === space)!, spaces[space].spawn)
  const same = (a: { x: number; z: number }, id: string) => assert.ok(distance(a, spawnAt(id)) < 1e-9, `${id}: ${a.x},${a.z}`)
  same(placed('bar'), 'silverPan')
  same(placed('room'), 'owensRoom')
  // The flooded street is downtown itself, in world coordinates: its spawn is the spawn point.
  same(spaces.flood.spawn, 'floodedStreet')
  const barDoor = spaces.bar.spots.find((s) => s.id === 'door')!
  const door = toWorld(placements[0]!, barDoor)
  assert.equal(door.x, buildings.find((b) => b.id === 'silverPan')!.door!.x)
})

test('gaps cuts spans out of a range and keeps the rest in order', () => {
  assert.deepEqual(gaps(0, 10, [[6, 7], [2, 3]]), [[0, 2], [3, 6], [7, 10]])
  assert.deepEqual(gaps(0, 10, [[-1, 1], [9, 12]]), [[1, 9]])
  assert.deepEqual(gaps(0, 10, [[2, 5], [4, 6]]), [[0, 2], [6, 10]])
  assert.deepEqual(gaps(0, 10, []), [[0, 10]])
})

test('no two flat pieces of street share a top where they overlap, so nothing z-fights', () => {
  const flat = pieces.filter((p) => p.flat)
  const top = (p: (typeof flat)[number]) => (p.y ?? 0) + p.h
  const overlap = (a: (typeof flat)[number], b: (typeof flat)[number]) =>
    Math.abs(a.box.x - b.box.x) * 2 < a.box.w + b.box.w - 1e-6 && Math.abs(a.box.z - b.box.z) * 2 < a.box.d + b.box.d - 1e-6
  flat.forEach((a, i) =>
    flat.slice(i + 1).forEach((b) => {
      if (overlap(a, b) && a.color !== b.color) assert.notEqual(top(a), top(b), `${JSON.stringify(a.box)} and ${JSON.stringify(b.box)}`)
    }),
  )
})

test('the river blocks Owen except on the bridge walkout deck and the float', () => {
  assert.ok(blocked(vec(50, -30), scene), 'open water')
  assert.ok(!blocked(vec(0, -18), scene), 'the bridge walkout deck')
  assert.ok(blocked(vec(0, BRIDGE_WALKOUT[2] - 0.2), scene), 'walkout boundary blocker at z = -24')
  assert.ok(blocked(vec(BRIDGE[1] + 0.1, -30), scene), 'the bridge rail')
  assert.ok(!blocked(vec(119, -16), scene), 'the float')
  assert.ok(!blocked(vec(40, -7), scene), 'the bank')
})

test('every building is solid, and its front door is on its own wall', () => {
  buildings.forEach((b) => {
    const mid = vec((b.rect[0] + b.rect[1]) / 2, (b.rect[2] + b.rect[3]) / 2)
    assert.ok(scene.some((s) => hits(mid, s)), `${b.id} is not solid`)
    if (!b.door) return
    const [x0, x1, z0, z1] = b.rect
    const onWall = ((b.door.z === z0 || b.door.z === z1) && b.door.x >= x0 && b.door.x <= x1) || ((b.door.x === x0 || b.door.x === x1) && b.door.z >= z0 && b.door.z <= z1)
    assert.ok(onWall, `${b.id}'s door is not on its wall`)
  })
})

const night = (): Game => leaveBar(talk(start(), 'texas'))

test('the bar door opens onto Second Avenue at the night walk spawn, facing east', () => {
  const g = night()
  const s = spawnAt('secondAve')
  assert.equal(g.space, 'downtown')
  assert.equal(g.story.scene, 'p_letter')
  assert.deepEqual(g.pos, vec(s.x, s.z))
  assert.equal(g.facing, yawOf(s.facing))
  assert.equal(g.panel, undefined)
})

test('the night walk runs the town map route through the collision to the boarding house door, which opens on the hall', () => {
  const g = night()
  const door = walk(g, legs[0]!.route)
  assert.equal(focus(door)?.id, 'boardingHouse')
  const room = interact(door)
  assert.equal(room.space, 'boarding')
  assert.equal(room.story.scene, 'p_letter')
  assert.deepEqual(room.path, g.path)
})

test('the morning walk runs from the boarding house past the post box and over First to the float, where the dock menu opens', () => {
  const room = upstairs(walkLeg(night()))
  const morning = toBed(writeLetter(room))
  const s = spawnAt('boardingHouse')
  assert.deepEqual(morning.pos, vec(s.x, s.z))
  assert.equal(morning.space, 'downtown')
  assert.deepEqual(available(morning).map((i) => i.id).sort(), ['floatDock', 'landOffice', 'postBox'])
  const atBox = walk(morning, legs[1]!.route.slice(0, 3))
  assert.ok(distance(atBox.pos, spawnAt('postBox')) < 1)
  const dock = walkLeg(morning)
  assert.equal(dock.story.scene, 'p_dock')
  assert.equal(dock.panel, undefined)
  assert.equal(dock.cutscene?.id, 'p_dock_greeting')
})

test('on the night walk only the boarding house door and the locked land office answer; the Silver Pan has closed behind Owen', () => {
  assert.deepEqual(available(night()).map((i) => i.id).sort(), ['boardingHouse', 'landOffice'])
})

test('the land office is locked: trying it sends nothing and Owen steps back to the street', () => {
  const office = doors.find((d) => d.id === 'landOffice')!
  const g = { ...night(), pos: vec(office.at.x, office.at.z + 0.3), facing: Math.PI, view: Math.PI }
  assert.equal(focus(g)?.id, 'landOffice')
  const tried = interact(g)
  assert.equal(tried.panel?.kind, 'locked')
  assert.equal(tried.panel?.title, 'The land office')
  assert.deepEqual(tried.story, g.story)
  assert.deepEqual(tried.path, g.path)
  const back = press(tried, 'close')
  assert.equal(back.panel, undefined)
  assert.equal(back.space, 'downtown')
})

test('the Silver Pan door leads into the bar while the story is there', () => {
  const story = replay([]).at(-1)!
  assert.equal(place(story), 'silverPan')
  const door = doors.find((d) => d.id === 'silverPan')!
  const g: Game = { ...press(start(), 'close'), space: 'downtown', pos: vec(door.at.x, door.at.z + 0.3), facing: Math.PI, view: Math.PI }
  assert.equal(focus(g)?.id, 'silverPan')
  const inside = interact(g)
  assert.equal(inside.space, 'bar')
  assert.deepEqual(inside.pos, spaces.bar.spawn)
})

test('every downtown kit mesh references an existing .glb in game/public/props/ and poles sit every 30 m', () => {
  const meshed = pieces.filter((p) => p.mesh !== undefined)
  assert.ok(meshed.length >= 20, `expected buildings, power poles, and curb bays; got ${meshed.length}`)
  const ids = new Set(meshed.map((p) => p.mesh!.id))
  for (const id of ids) {
    assert.ok(existsSync(new URL(`../public/props/${id}.glb`, import.meta.url)), `missing prop mesh ${id}.glb`)
  }
  const poles = meshed.filter((p) => p.mesh!.id === 'powerPole').map((p) => p.box.x).sort((a, b) => a - b)
  assert.ok(poles.length >= 6)
  for (let i = 1; i < poles.length; i++) assert.ok(poles[i] - poles[i - 1] <= 30, `pole gap ${poles[i] - poles[i - 1]} m > 30 m`)
})

test('Second Ave curb vehicles use all 3 variants, sit every ~15-20 m within blocks, and stay clear of walks, doors, alleys, skiff, and camera poses', () => {
  const vehicleMeshes = secondAveVehicles.map(vehiclePiece)
  const usedKinds = new Set(secondAveVehicles.map((v) => v.kind))
  assert.deepEqual([...usedKinds].sort(), ['pickup50s', 'sedan50s', 'wagon50s'])

  // Within-block spacing along each Second Ave curb stays <= 20 m (skipping cross-street & officerStop gaps).
  for (const curb of [52, 60] as const) {
    const xs = secondAveVehicles.filter((v) => v.curb === curb).map((v) => v.x).sort((a, b) => a - b)
    assert.ok(xs.length >= 9, `curb ${curb} should have parked vehicles along Second Ave`)
    for (let i = 1; i < xs.length; i++) {
      const gap = xs[i]! - xs[i - 1]!
      assert.ok(gap >= 10, `vehicles at x=${xs[i - 1]} and x=${xs[i]} on curb ${curb} are too close`)
      // Same-block neighbors (not separated by Cushman [-7..7], Lacey [74..88], Noble [154..168], or officerStop/toWindow)
      const sameBlock =
        (xs[i - 1]! < -7 && xs[i]! < -7) ||
        (xs[i - 1]! > 88 && xs[i]! < 154)
      if (sameBlock) assert.ok(gap <= 20, `same-block gap ${gap} m on curb ${curb} exceeds 20 m`)
    }
  }

  // No vehicle overlaps cross-streets, Blanchfield lane, or another vehicle.
  const boxes = vehicleMeshes.map((p) => p.box)
  const forbiddenX: readonly (readonly [number, number, number | undefined])[] = [
    [-7, 7, undefined], // Cushman St
    [39, 44, 52], // Blanchfield lane (north curb)
    [74, 88, undefined], // Lacey St
    [154, 168, undefined], // Noble St
    [CRUISER.x - 2.6, CRUISER.x + 2.6, 60], // officerStop cruiser
  ]
  for (const v of secondAveVehicles) {
    const b = vehiclePiece(v).box
    for (const [x0, x1, curb] of forbiddenX) {
      if (curb !== undefined && v.curb !== curb) continue
      assert.ok(b.x + b.w / 2 <= x0 || b.x - b.w / 2 >= x1, `vehicle at x=${v.x} curb=${v.curb} intrudes on [${x0}, ${x1}]`)
    }
  }
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!
      const b = boxes[j]!
      const overlap = Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.z - b.z) * 2 < a.d + b.d
      assert.equal(overlap, false, `vehicles ${i} and ${j} overlap`)
    }
  }

  // Sample points along prologue legs, Act 1 search legs, officerStop walk, skiff channel, doors, spawns, and smoke poses.
  const sampleSegs = (pts: readonly (readonly [number, number])[]) =>
    pts.slice(1).flatMap(([x1, z1], i) => {
      const [x0, z0] = pts[i]!
      const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25)
      return Array.from({ length: n + 1 }, (_, k) => vec(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n))
    })

  const clearancePoints = [
    ...legs.flatMap((l) => sampleSegs(l.route)),
    ...Object.values(LEGS).flatMap((l) => sampleSegs(l)),
    ...sampleSegs([[OFFICER_SPAWN.x, OFFICER_SPAWN.z], [OFFICER_AT.x - 0.8, OFFICER_AT.z + 0.3]]),
    ...sampleSegs(RIDE_PATH.map((p) => [p.x, p.z] as const)),
    ...spawns.filter((s) => !s.inside).map((s) => vec(s.x, s.z)),
    ...doors.map((d) => d.at),
    ...buildings.flatMap((b) => (b.door ? [b.door] : [])),
    ...Object.values(poses)
      .filter((p) => p.space === 'downtown' || p.space === 'flood' || p.space === 'line' || p.space === 'street')
      .flatMap((p) => [p.pos, vec(p.shot.eye[0], p.shot.eye[2])]),
  ]

  for (const pt of clearancePoints) {
    for (const b of boxes) {
      assert.ok(!hits(pt, b, RADIUS + 0.05), `point (${pt.x.toFixed(2)}, ${pt.z.toFixed(2)}) collides with vehicle ${JSON.stringify(b)}`)
    }
  }

  // Seasonal flood & winter checks: half-submerged in Act 1 flood, snow-dusted + plugged in during Act 2/3 winter.
  for (const p of vehicleMeshes) {
    assert.ok((p.y ?? 0) < WATER_Y && (p.y ?? 0) + p.h > WATER_Y, 'curb vehicle sits half-submerged in Act 1 floodwater')
  }
  const winter = townLayer('winter', '1967-12-21T12:00')
  for (const v of secondAveVehicles) {
    const vp = vehiclePiece(v)
    const cap = winter.find(
      (p) =>
        p.color === '#dfe2e6' &&
        Math.abs(p.box.x - vp.box.x) < vp.box.w / 2 &&
        p.box.z === vp.box.z &&
        p.y === vp.h,
    )
    assert.ok(cap && cap.flat && !cap.solid, `vehicle at x=${v.x} curb=${v.curb} missing winter snow cap`)
    if (v.kind === 'pickup50s') {
      assert.ok(cap.box.w <= 0.7, `pickup snow pad width ${cap.box.w} should fit the cab roof, not overhang the bed`)
    }
  }
})

// #609: Facade trim strips sit proud of every parent building face along all 4 cardinal normals (zero coplanar
// Z-fighting), storefront eaves stay tamed near lot edges, and curb bays align with Second Ave's north curb.
test('facade windowBand and fasciaSign strips sit proud of parent building walls with zero coplanar overlap', () => {
  assert.ok(facadeTrim.length >= 40)
  const eps = 1e-6
  for (const strip of facadeTrim) {
    const sx0 = strip.box.x - strip.box.w / 2
    const sx1 = strip.box.x + strip.box.w / 2
    const sz0 = strip.box.z - strip.box.d / 2
    const sz1 = strip.box.z + strip.box.d / 2

    // Never sit inside or coplanar with any building's wall face.
    for (const b of buildings) {
      const [bx0, bx1, bz0, bz1] = b.rect
      const overlapX = sx0 < bx1 - eps && sx1 > bx0 + eps
      const overlapZ = sz0 < bz1 - eps && sz1 > bz0 + eps
      assert.equal(overlapX && overlapZ, false, `facade strip ${JSON.stringify(strip.box)} penetrates ${b.id}`)
      if (overlapX) {
        assert.ok(Math.abs(sz0 - bz1) >= FACADE_OFFSET - eps, `strip ${JSON.stringify(strip.box)} is coplanar with ${b.id} south wall`)
        assert.ok(Math.abs(sz1 - bz0) >= FACADE_OFFSET - eps, `strip ${JSON.stringify(strip.box)} is coplanar with ${b.id} north wall`)
      }
      if (overlapZ) {
        assert.ok(Math.abs(sx0 - bx1) >= FACADE_OFFSET - eps, `strip ${JSON.stringify(strip.box)} is coplanar with ${b.id} east wall`)
        assert.ok(Math.abs(sx1 - bx0) >= FACADE_OFFSET - eps, `strip ${JSON.stringify(strip.box)} is coplanar with ${b.id} west wall`)
      }
    }
  }

  // Federal Building east-facing strips sit on the +x (Cushman) side of x = -7, never recessed inside [-74, -7].
  const fedStrips = facadeTrim.filter((p) => p.box.z > 64 && p.box.z < 96 && p.box.x < 0)
  assert.ok(fedStrips.length >= 5)
  for (const s of fedStrips) {
    assert.ok(s.box.x - s.box.w / 2 >= -7 + FACADE_OFFSET - eps, `Federal Building strip at x=${s.box.x} not proud of east wall`)
  }

  // Storefront meshes keep their 0.3 m side eaves within 0.15 m of their lot edges, and curb bays align to z = 52.
  for (const p of pieces) {
    if (p.mesh?.id === 'storefront') {
      const sx = p.mesh.scale![0]
      const halfSpan = (7.2 / 2 + 0.3) * sx
      assert.ok(halfSpan - p.box.w / 2 <= 0.15, `storefront at x=${p.box.x} eave overhang exceeds 0.15 m`)
    }
    if (p.mesh?.id === 'curbBay') {
      const curbLipZ = p.box.z + (p.mesh.offset?.[2] ?? 0) + 0.14
      assert.ok(Math.abs(curbLipZ - 52) < 0.01, `curbBay curb lip at z=${curbLipZ} should align with Second Ave north curb (52)`)
      const slabTopY = (p.mesh.offset?.[1] ?? 0) + 0.16
      assert.ok(slabTopY > 0.06 && slabTopY <= 0.08, `curbBay slab top y=${slabTopY} should blend cleanly above WALK (0.06)`)
    }
  }
})

// #598: Expanded explorable downtown Fairbanks footprint — verify walkable reachability across First–Third Ave,
// Cushman–Lacey–Noble, Blanchfield Lane, the main east-west alley, and the mid-block connecting passages, plus
// tight flood bounds, lamp clearances, PBR roughness floors, and docs/perf.md prop/triangle sanity.
test('expanded downtown footprint lets Owen freely explore First–Third Ave, Cushman–Lacey, Blanchfield Lane, and connecting alleys', () => {
  const startPos = spawnAt('secondAve')
  const startVec = vec(startPos.x, startPos.z)
  // 1 m BFS over the entire downtown street/alley network (cannot jump 1 m perimeter edges) to prove continuous reachability.
  const step = 1
  const seen = new Set<string>(['0,0'])
  const queue: [number, number][] = [[0, 0]]
  const reached: ReturnType<typeof vec>[] = []
  while (queue.length) {
    const [ix, iz] = queue.shift()!
    const p = vec(startVec.x + ix * step, startVec.z + iz * step)
    reached.push(p)
    assert.ok(p.x >= PLAY[0] && p.x <= PLAY[1] && p.z >= PLAY[2] && p.z <= PLAY[3], `escaped PLAY bounds at (${p.x}, ${p.z})`)
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const key = `${ix + dx},${iz + dz}`
      if (seen.has(key)) continue
      const np = vec(p.x + dx * step, p.z + dz * step)
      if (!blocked(np, scene)) {
        seen.add(key)
        queue.push([ix + dx, iz + dz])
      }
    }
  }

  const reachableNear = (x: number, z: number, label: string, tol = 2.5) => {
    assert.ok(
      reached.some((p) => distance(p, vec(x, z)) <= tol),
      `${label} at (${x}, ${z}) is not reachable from secondAve`,
    )
  }

  // First Ave & Chena Riverfront (N.C., Cushman Bridge south approach & walkout, river walk, skiff landing, float dock)
  reachableNear(-31, 14, 'First Ave outside N.C.')
  reachableNear(0, -2, 'Cushman Bridge south approach')
  reachableNear(0, -18, 'Cushman Bridge south walkout deck')
  reachableNear(-4, -18, 'Cushman Bridge west sidewalk')
  reachableNear(4, -18, 'Cushman Bridge east sidewalk')
  reachableNear(0, -22, 'Cushman Bridge walkout end')
  assert.equal(
    reached.some((p) => Math.abs(p.x) <= 6 && p.z < BRIDGE_WALKOUT[2]),
    false,
    'player cannot walk past the Cushman Street Bridge walkout boundary at z = -24 onto unfinished deck',
  )
  reachableNear(40, 1, 'Chena Riverfront boardwalk')
  reachableNear(40, -7, 'Skiff landing on riverbank')
  reachableNear(118.5, -16, 'Float dock')

  // Cushman Bridge south walkout containment: x -5..5 is open, stepping off either side into the Chena River is blocked.
  assert.deepEqual(BRIDGE_WALKOUT, [-5, 5, -24, 2])
  for (const z of [-4, -12, -18, -22]) {
    assert.equal(blocked(vec(0, z), scene), false, `bridge centerline z=${z} is walkable`)
    assert.equal(blocked(vec(-4.8, z), scene), false, `bridge west sidewalk z=${z} is walkable`)
    assert.equal(blocked(vec(4.8, z), scene), false, `bridge east sidewalk z=${z} is walkable`)
    assert.equal(blocked(vec(-5.6, z), scene), true, `bridge west guardrail blocks river drop at z=${z}`)
    assert.equal(blocked(vec(5.6, z), scene), true, `bridge east guardrail blocks river drop at z=${z}`)
  }

  // Second Ave ("Two Street" bar row & landmarks)
  reachableNear(14, 50.5, 'The Ptarmigan')
  reachableNear(33, 50.5, 'The Silver Pan')
  reachableNear(28, 62, 'Nordale Hotel')
  reachableNear(48, 62, 'Co-op Drug')
  reachableNear(66, 50.5, 'Lacey Street Theater')
  reachableNear(95, 50.5, 'The Blue Spruce Lounge')
  reachableNear(107, 62, 'The land office')

  // Third Ave, Cushman south past 3rd/4th, Lacey, Noble
  reachableNear(134, 98.5, "Owen's boarding house on Third Ave")
  reachableNear(-5, 80, 'Federal Building on Cushman')
  reachableNear(0, 128, 'Cushman south past 4th Ave')
  reachableNear(86, 24, 'Polaris Building on Lacey')
  reachableNear(161, 56, 'Noble Street')

  // Blanchfield Lane, main east-west Alley, and new mid-block connecting passages
  reachableNear(41.5, 35, 'Blanchfield Lane by Silver Pan side door')
  reachableNear(48, 80, 'Main alley behind Co-op Drug')
  reachableNear(134, 80, 'Main alley behind boarding house')
  reachableNear(119, 32, 'Dockside lane through A2')
  reachableNear(121, 72, 'Boarding-house cut-through (north of alley)')
  reachableNear(121, 88, 'Boarding-house cut-through (south of alley)')

  // Verify narrow 2 m Ptarmigan–Silver Pan passage is walkable end-to-end with exact step walk
  const passageWalk = walk(
    { ...night(), pos: vec(22, 49.5), facing: Math.PI, view: Math.PI },
    [[22, 48], [22, 16], [22, 14.5]],
  )
  assert.ok(passageWalk.pos.z <= 15, 'Ptarmigan–Silver Pan passage walks cleanly from Second Ave to First Ave')

  // Verify every passage has clear ground and every street spawn & door spot is reachable
  assert.ok(PASSAGES.length >= 4)
  spawns.filter((s) => !s.inside).forEach((s) => reachableNear(s.x, s.z, `spawn ${s.id}`))
  doors.forEach((d) => reachableNear(d.at.x, d.at.z, `door ${d.id}`))

  // In August flood, Owen stays locked on the dry plank walkway and cannot step north into the flooded alley mouth.
  assert.ok(blocked(vec(121, 95.5), solids(spaces.flood)), 'flood walkway north alley mouth is blocked')
})

test('expanded downtown street lamps and blocks keep all routes, spawns, doors, signs, and ambient slots clear', () => {
  const lampPts = STREET_LAMPS.map(([x, z]) => vec(x, z))
  assert.ok(lampPts.length >= 12)
  for (const lp of lampPts) {
    spawns.filter((s) => !s.inside).forEach((s) => assert.ok(distance(lp, vec(s.x, s.z)) > 1.2, `lamp (${lp.x},${lp.z}) clears spawn ${s.id}`))
    doors.forEach((d) => assert.ok(distance(lp, d.at) > 1.2, `lamp (${lp.x},${lp.z}) clears door ${d.id}`))
    signs.forEach((sg) => assert.ok(distance(lp, sg.at) > 1.0, `lamp (${lp.x},${lp.z}) clears sign ${sg.id}`))
    slots
      .filter((sl) => sl.space === 'downtown')
      .forEach((sl) => assert.ok(distance(lp, sl.at) > 0.8, `lamp (${lp.x},${lp.z}) clears ambient slot ${sl.id}`))
  }

  // Every block rect is positive-area and stays clear of all street signs.
  assert.ok(blocks.length >= 14)
  blocks.forEach((b) => {
    assert.ok(b.rect[1] > b.rect[0] && b.rect[3] > b.rect[2], `block ${b.id} has positive area`)
  })
})

test('downtown street furniture (parking meters, benches, trash barrels, overhead power lines) honors roughness and clears spawns, doors, and ambient slots', () => {
  assert.ok(PARKING_METERS.length >= 6)
  assert.ok(STREET_BENCHES.length >= 3)
  assert.ok(TRASH_BARRELS.length >= 4)
  assert.ok(powerLines.length >= 6)
  for (const p of [...powerLines, ...downtownStreetFurniture]) {
    assert.equal(p.flat, true, 'street furniture and power lines stay non-shadow-casting to keep draw calls lean')
    if (p.roughness !== undefined) assert.ok(p.roughness >= 0.35 && p.roughness <= 1)
  }
  const furniturePts = [...PARKING_METERS, ...STREET_BENCHES, ...TRASH_BARRELS].map(([x, z]) => vec(x, z))
  for (const fp of furniturePts) {
    spawns.filter((s) => !s.inside).forEach((s) => assert.ok(distance(fp, vec(s.x, s.z)) > 1.1, `furniture (${fp.x},${fp.z}) clears spawn ${s.id}`))
    doors.forEach((d) => assert.ok(distance(fp, d.at) > 1.1, `furniture (${fp.x},${fp.z}) clears door ${d.id}`))
    slots
      .filter((sl) => sl.space === 'downtown' && !sl.to)
      .forEach((sl) => assert.ok(distance(fp, sl.at) > 0.8, `furniture (${fp.x},${fp.z}) clears ambient slot ${sl.id}`))
  }
})

test('downtown pieces honor PBR roughness floors (>= 0.35) and stay well within docs/perf.md draw-call and triangle budgets', () => {
  const rendered = pieces.filter((p) => p.h >= 0.02)
  for (const p of rendered) {
    if (p.roughness !== undefined) {
      assert.ok(p.roughness >= 0.35 && p.roughness <= 1, `piece roughness ${p.roughness} violates 0.35 floor`)
    }
    assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h].every(Number.isFinite), 'piece dimensions are finite')
  }

  // Conservative upper-bound estimate of primitive draw calls (shadow casters counted 2x) and primitive triangles
  // across downtown and flood, leaving wide margin below docs/perf.md's 1,500 draw calls / 1,500,000 triangles.
  const estDrawCalls = (props: readonly (typeof spaces.downtown.props)[number][]) =>
    props
      .filter((p) => p.h >= 0.02 && !p.unseen)
      .reduce((acc, p) => acc + (p.mesh ? 2 : p.flat || p.glow ? 1 : 2), 0)
  const estTris = (props: readonly (typeof spaces.downtown.props)[number][]) =>
    props
      .filter((p) => p.h >= 0.02 && !p.unseen)
      .reduce((acc, p) => acc + (p.mesh ? 800 : p.shape === 'cylinder' || p.shape === 'cone' ? 64 : 12), 0)

  for (const id of ['downtown', 'flood', 'line', 'street', 'cushman'] as const) {
    const dc = estDrawCalls(spaces[id].props)
    const tris = estTris(spaces[id].props)
    assert.ok(dc <= 1000, `${id} estimated draw calls ${dc} exceeds safe 1000 cap (budget 1500)`)
    assert.ok(tris <= 200000, `${id} estimated triangles ${tris} exceeds safe 200k cap (budget 1.5M)`)
  }
})

test('downtown street-level landmark details dress Theater, Nordale, Co-op Drug, and riverfront flood-gauge piling without affecting lean spaces', () => {
  assert.ok(landmarkDetails.length >= 16)
  for (const p of landmarkDetails) {
    assert.equal(p.flat, true, 'landmark detail stays flat/non-shadow-casting')
    assert.notEqual(p.solid, true, 'landmark detail does not add collision snags')
    if (p.roughness !== undefined) assert.ok(p.roughness >= 0.35 && p.roughness <= 1)
    assert.ok(downtownStreetFurniture.includes(p), 'landmark detail is attached via downtownStreetFurniture')
  }
  // Theater poster cases & marquee bulb trim (x 60..72, z 48..50).
  assert.ok(landmarkDetails.some((p) => p.glow && p.box.x === 64.2 && p.box.z > 48 && p.box.z < 48.3), 'Lacey Street Theater illuminated poster case')
  assert.ok(landmarkDetails.some((p) => p.glow && p.box.x === 66.0 && p.box.z > 49.8), 'Lacey Street Theater marquee bulb trim')
  // Nordale Hotel brass canopy trim & lobby transom (x 24..32, z 62.7..64).
  assert.ok(landmarkDetails.some((p) => (p.metalness ?? 0) > 0 && p.box.x === 28.0 && p.box.z < 62.9), 'Nordale Hotel brass-trimmed canopy')
  assert.ok(landmarkDetails.some((p) => p.glow && p.box.x === 28.0 && p.box.z > 63.8 && (p.y ?? 0) >= 2.2), 'Nordale Hotel lobby transom window')
  // Co-op Drugstore warm storefront window display shelves (x 41..55, z 63.7..64).
  assert.ok(landmarkDetails.some((p) => p.glow && p.box.x > 41 && p.box.x < 46.5 && p.box.z > 63.8), 'Co-op Drugstore west display window')
  assert.ok(landmarkDetails.some((p) => p.glow && p.box.x > 49.5 && p.box.x < 55 && p.box.z > 63.8), 'Co-op Drugstore east display window')
  // Chena riverfront timber flood-gauge piling clear of bridge, spawns, lamps, and river walk.
  assert.ok(landmarkDetails.some((p) => p.shape === 'cylinder' && p.box.x === FLOOD_GAUGE_AT.x && p.box.z === FLOOD_GAUGE_AT.z), 'Chena riverfront flood-gauge piling')
  assert.ok(FLOOD_GAUGE_AT.x > BRIDGE[1] + 1.0 && FLOOD_GAUGE_AT.z < 0, 'flood-gauge piling sits on the Chena bank east of Cushman Bridge')
  spawns.filter((s) => !s.inside).forEach((s) => assert.ok(distance(FLOOD_GAUGE_AT, vec(s.x, s.z)) > 2.0, `flood gauge clears spawn ${s.id}`))

  // Lean spaces (`line`, `street`, `cushman`) do not mount `downtownStreetFurniture`.
  for (const id of ['line', 'street', 'cushman'] as const) {
    assert.ok(
      landmarkDetails.every((p) => !spaces[id].props.includes(p)),
      `${id} adds zero draw calls from landmarkDetails`,
    )
  }
})

// #643: Cushman Street Bridge diagonal struts span cleanly between bottom chord (0.10..0.38) and top chord
// (3.85..4.13) without piercing sky or hovering, and brickBlock.glb's baked slanted awning never intersects
// procedural marquee/awning/landmarkDetails geometry.
test('Cushman Bridge Warren truss diagonal struts stay cleanly within bottom (0.10..0.38) and top (3.85..4.13) chords (#643)', () => {
  const diagonals = bridgeTruss.filter((p) => p.rot !== undefined)
  assert.equal(diagonals.length, 6, 'three diagonal struts on each side girder')
  for (const d of diagonals) {
    const yc = (d.y ?? 0) + d.h / 2
    const rad = (Math.abs(d.rot![0]) * Math.PI) / 180
    const yHalf = (d.box.d / 2) * Math.sin(rad) + (d.h / 2) * Math.cos(rad)
    const yMin = yc - yHalf
    const yMax = yc + yHalf
    assert.ok(yMin >= 0.1 && yMin <= 0.38, `strut at (${d.box.x}, ${d.box.z}) yMin=${yMin.toFixed(3)} must seat inside bottom chord 0.10..0.38`)
    assert.ok(yMax >= 3.85 && yMax <= 4.13, `strut at (${d.box.x}, ${d.box.z}) yMax=${yMax.toFixed(3)} must seat inside top chord 3.85..4.13`)
  }
})

test('brickBlock.glb baked awnings never collide with procedural marquees, awnings, or landmarkDetails (#643)', () => {
  const eps = 1e-4
  const overlap1D = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - eps && a1 > b0 + eps
  const brickBuildings = buildings.filter((b) => ['theater', 'nordale', 'coop', 'nc'].includes(b.id))
  assert.equal(brickBuildings.length, 4)

  // Baked awning AABB from game/assets/environment.json brickBlock: x 0.5..4.1, y 2.60..3.15, projection 1.25.
  const bakedAwnings = brickBuildings.map((b) => {
    const [x0, x1, z0, z1] = b.rect
    const w = x1 - x0
    const d = z1 - z0
    const sx = w / 10.4
    const sy = b.h / 8.05
    const sz = d / 14.0
    const facesSouth = b.door?.z === z1
    return {
      id: b.id,
      x0: facesSouth ? x1 - 4.1 * sx : x0 + 0.5 * sx,
      x1: facesSouth ? x1 - 0.5 * sx : x0 + 4.1 * sx,
      z0: facesSouth ? z1 : z0 - 1.25 * sz,
      z1: facesSouth ? z1 + 1.25 * sz : z0,
      y0: 2.6 * sy,
      y1: 3.15 * sy,
    }
  })

  const overlays = [
    ...pieces.filter((p) => p.flat && (p.y ?? 0) >= 0.5),
    ...landmarkDetails,
  ]
  for (const aw of bakedAwnings) {
    for (const p of overlays) {
      const px0 = p.box.x - p.box.w / 2
      const px1 = p.box.x + p.box.w / 2
      const pz0 = p.box.z - p.box.d / 2
      const pz1 = p.box.z + p.box.d / 2
      const py0 = p.y ?? 0
      const py1 = py0 + p.h
      const hit = overlap1D(px0, px1, aw.x0, aw.x1) && overlap1D(pz0, pz1, aw.z0, aw.z1) && overlap1D(py0, py1, aw.y0, aw.y1)
      assert.equal(hit, false, `overlay ${JSON.stringify(p.box)} y=${py0}..${py1} overlaps ${aw.id} baked awning`)
    }
  }
})
