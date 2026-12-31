import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState } from '../../text-game/src/state.ts'
import { sceneIds } from '../../text-game/src/sceneIds.ts'
import { clock, season } from '../../text-game/src/story.ts'
import type { Clock, SceneId, State } from '../../text-game/src/types.ts'
import { castFor } from './cast.ts'
import { centerOf, propsIn, solids, spaces } from './levels.ts'
import { timeOf } from './lighting.ts'
import { stageOf, townLayer } from './freezeup.ts'
import { place } from '../../text-game/src/story.ts'
import { spaceFor } from './router.ts'
import { PILE_AT, STAIR_X } from './landoffice.ts'
import { startFrom } from './start.ts'
import { walk } from './drive.ts'
import { blocked, distance, move, vec } from './world.ts'

const at = (scene: SceneId): State => ({ ...initialState, scene })

// The season is the story's: no space carries one of its own (#125).
test('no space has a season of its own', () => {
  Object.values(spaces).forEach((s) => assert.ok(!('season' in s), s.id))
})

// One town, every season: downtown's own props are the same data in July, the flood and freeze-up, and the season's
// layer goes on top of them.
test('the same town data renders July, the flood and freeze-up', () => {
  const town = spaces.downtown
  const when: readonly (readonly ['summer' | 'flood' | 'freezeup', Clock])[] = [
    ['summer', '1967-07-14T23:00'],
    ['flood', '1967-08-15T09:00'],
    ['freezeup', '1967-10-15T12:00'],
  ]
  when.forEach(([s, c]) => {
    const props = propsIn(town, s, c)
    assert.deepEqual(props.slice(0, town.props.length), town.props, s)
    assert.deepEqual(props.slice(town.props.length), townLayer(s, c), s)
  })
  assert.deepEqual(solids(town, initialState), town.props.filter((p) => p.solid).map((p) => p.box), 'collision is the town alone')
})

test('only the town, in July, under either flood, at the officer\'s stop or on Cushman in December, and the help tent take a season layer', () => {
  Object.values(spaces)
    .filter((s) => s.id !== 'downtown' && s.id !== 'flood' && s.id !== 'line' && s.id !== 'street' && s.id !== 'cushman' && s.id !== 'helpTent')
    .forEach((s) => assert.equal(propsIn(s, 'freezeup', '1967-11-20T12:00'), s.props, s.id))
})

// Every dated scene in the story, in every act that has clocks: downtown shows that scene's season(state) and the
// freeze-up stage of its clock. When Act 2's scenes get their clocks, this covers freeze-up on the story's own path.
test('downtown is lit and dressed from season(state) at every dated scene', () => {
  const dated = sceneIds.map(at).filter((s) => clock(s) !== undefined)
  assert.ok(dated.length > 0)
  dated.forEach((s) => {
    const t = timeOf(spaces.downtown, s)
    const story = season(s)!
    assert.equal(t.season, story === 'breakup' ? 'winter' : story, s.scene)
    assert.equal(t.clock, clock(s))
    assert.equal(stageOf(t.season, t.clock), stageOf(story, clock(s)), s.scene)
  })
})

// A scene with no clock is in the season of the last dated scene before it, never a season a space made up.
test('an undated scene keeps the season of the last dated scene before it', () => {
  const undated = sceneIds.map(at).filter((s) => clock(s) === undefined && s.scene !== sceneIds[0])
  undated.forEach((s) => {
    const before = sceneIds
      .slice(0, sceneIds.indexOf(s.scene))
      .map(at)
      .findLast((x) => clock(x) !== undefined)
    const want = before ? season(before)! : 'summer'
    assert.deepEqual(timeOf(spaces.downtown, s), { season: want === 'breakup' ? 'winter' : want }, s.scene)
  })
})

// St. Joseph's in the flood (#169): the design sends the half-flooded hospital's patients and nurses to the help tent
// on high ground, so the place id #89 gives Act 1's hospital is `helpTent` (hospital.ts). Its cots, spawn and
// seasonal dressing are that space; Act 3's winter return (#145) fills the empty winter hook.
test("the Act 1 hospital's place id is a space with a clear spawn, and the errand path starts Wade there", () => {
  const id = spaceFor('Act 1: Flood', 'helpTent')
  assert.equal(id, 'helpTent')
  const tent = spaces[id!]
  assert.equal(blocked(tent.spawn, solids(tent)), false)
  const g = startFrom(`#path=${Array.from({ length: 10 }, () => 1).join(',')}`, '')
  assert.equal(place(g.story), 'helpTent')
  assert.equal(g.space, 'helpTent')
  assert.deepEqual(g.pos, tent.spawn)
})

test('the help tent renders in winter with its winter dressing layered over the shared base space', () => {
  const tent = spaces.helpTent
  const winter = propsIn(tent, 'winter', '1968-01-20T12:00')
  assert.ok(winter.length > tent.props.length, 'winter dressing is layered over the shared base props')
  assert.deepEqual(winter.slice(0, tent.props.length), tent.props)
  assert.ok(winter.slice(tent.props.length).every((p) => !p.solid), 'winter layer adds nothing solid')
  assert.ok(winter.every((p) => [p.box.x, p.box.z, p.box.w, p.box.d, p.h].every(Number.isFinite)))
})

// The land office (#172): the wet ledger pile and the staircase Lucy hauls them up are solid, so Wade walks around
// them, not through them. Walked headless from where the `--choices` path to `a1_lucy` puts him.
const inOffice = startFrom(`#path=${Array.from({ length: 18 }, () => 1).join(',')}`, '')

test('the land office path puts Wade in the office space, at its spawn', () => {
  assert.equal(inOffice.space, 'office')
  assert.deepEqual(inOffice.pos, spaces.office.spawn)
})

test('Wade cannot walk through the wet ledger pile', () => {
  assert.throws(() => walk(inOffice, [[-3.5, -3.0], [-3.5, 0.0]]), /blocked/)
  assert.ok(blocked(PILE_AT, solids(spaces.office)))
})

test('Wade cannot walk through the staircase from the side of the room', () => {
  assert.throws(() => walk(inOffice, [[3.0, -1.0], [3.0, 0.5], [STAIR_X, 0.5]]), /blocked/)
  Array.from({ length: 10 }, (_, i) => vec(STAIR_X, -1.6 + 0.5 * (i + 0.5))).forEach((tread) =>
    assert.ok(blocked(tread, solids(spaces.office)), `tread at z ${tread.z}`),
  )
})

// #62: figures that wear a cast model carried a coat, skin and hair nothing drew. A cast figure names its model and
// carries no gray-box look; a gray box is never a cast member.
test('a figure is either a cast model or a gray box, never both', () => {
  const figures = Object.values(spaces).flatMap((s) => s.figures.map((f) => ({ space: s.id, f })))
  figures.forEach(({ space, f }) => {
    const where = `${space}/${f.id}`
    if (f.cast !== undefined) assert.deepEqual([f.coat, f.skin, f.hair], [undefined, undefined, undefined], `${where} wears ${f.cast} and a look`)
    else assert.equal(castFor(f.id), undefined, `${where} is a cast member but does not name its model`)
  })
  assert.ok(figures.some(({ f }) => f.cast !== undefined))
})

// #582: no interior room lets the player walk out through an open doorway or missing perimeter wall into the void,
// while every spawn and interactive spot stays unblocked and reachable.
test('every interior space keeps the player inside its perimeter and keeps spawns and spots reachable', () => {
  const interiors = Object.values(spaces).filter((s) => s.interior && s.id !== 'story')
  assert.ok(interiors.length > 0)
  const dirs = [vec(1, 0), vec(-1, 0), vec(0, 1), vec(0, -1)]
  interiors.forEach((s) => {
    const c = centerOf(s)
    const minX = c.x - s.size.w / 2
    const maxX = c.x + s.size.w / 2
    const minZ = c.z - s.size.d / 2
    const maxZ = c.z + s.size.d / 2
    const boxes = solids(s)

    assert.equal(blocked(s.spawn, boxes), false, `${s.id} spawn is blocked`)
    assert.ok(
      s.spawn.x >= minX && s.spawn.x <= maxX && s.spawn.z >= minZ && s.spawn.z <= maxZ,
      `${s.id} spawn is outside its perimeter`,
    )

    // Every point along the perimeter is blocked so open doorways cannot be crossed into the void.
    for (let x = minX; x <= maxX + 1e-6; x += 0.25) {
      assert.equal(blocked(vec(x, minZ), boxes), true, `${s.id} north perimeter leaks at x=${x}`)
      assert.equal(blocked(vec(x, maxZ), boxes), true, `${s.id} south perimeter leaks at x=${x}`)
    }
    for (let z = minZ; z <= maxZ + 1e-6; z += 0.25) {
      assert.equal(blocked(vec(minX, z), boxes), true, `${s.id} west perimeter leaks at z=${z}`)
      assert.equal(blocked(vec(maxX, z), boxes), true, `${s.id} east perimeter leaks at z=${z}`)
    }

    // BFS from spawn on a 0.25m grid: walking outward from any reachable point cannot cross the perimeter,
    // and every interactive spot (except jail's corridor-only Ashby spot) is reachable within its interact radius.
    const step = 0.25
    const seen = new Set<string>(['0,0'])
    const queue: [number, number][] = [[0, 0]]
    const reachable: ReturnType<typeof vec>[] = []
    while (queue.length) {
      const [ix, iz] = queue.shift()!
      const p = vec(s.spawn.x + ix * step, s.spawn.z + iz * step)
      reachable.push(p)
      assert.ok(p.x >= minX && p.x <= maxX && p.z >= minZ && p.z <= maxZ, `${s.id} escaped perimeter at (${p.x}, ${p.z})`)
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const key = `${ix + dx},${iz + dz}`
        if (seen.has(key)) continue
        const np = vec(p.x + dx * step, p.z + dz * step)
        if (!blocked(np, boxes)) {
          seen.add(key)
          queue.push([ix + dx, iz + dz])
        }
      }
    }

    // Walking straight outward from interior points cannot leave the room.
    for (let i = 0; i < reachable.length; i += 8) {
      const p = reachable[i]!
      for (const d of dirs) {
        const end = move(p, d, 5, boxes)
        assert.ok(
          end.x >= minX && end.x <= maxX && end.z >= minZ && end.z <= maxZ,
          `${s.id} walked outside perimeter from (${p.x},${p.z}) to (${end.x},${end.z})`,
        )
      }
    }

    s.spots.forEach((spot) => {
      if (s.id === 'jail' && spot.id === 'ashby') return
      assert.ok(
        reachable.some((p) => distance(p, spot) <= spot.r),
        `${s.id} spot '${spot.id}' is not reachable from spawn`,
      )
    })
  })
})
