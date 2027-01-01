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
import { BRIDGE, PLAY, buildings, doors, gaps, legs, pieces, placements, secondAveVehicles, spawnAt, spawns, toWorld, vehiclePiece, yawOf } from './downtown.ts'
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

test('the river blocks Owen except on the bridge deck and the float', () => {
  assert.ok(blocked(vec(50, -30), scene), 'open water')
  assert.ok(!blocked(vec(0, -30), scene), 'the bridge deck')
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
    const cap = winter.find((p) => p.color === '#dfe2e6' && p.box.x === vp.box.x && p.box.z === vp.box.z && p.y === vp.h)
    assert.ok(cap && cap.flat && !cap.solid, `vehicle at x=${v.x} curb=${v.curb} missing winter snow cap`)
  }
})
