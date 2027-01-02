import { existsSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { replay } from '../../text-game/src/engine.ts'
import { menu, sendMission } from '../../text-game/src/story.ts'
import { startFrom } from './start.ts'
import type { Game } from './prologue.ts'
import { available, interact, press, skipActiveCutscene, still, tick } from './prologue.ts'
import { doStep, playRash, rashNext } from './rashBot.ts'
import {
  BACK_DOOR, BACK_Z, CAR_SPOT, DOORWAYS, DOOR_SPOT, FRONT_DOOR, HIDE_X, KIT_SPOT, LOOKS, LUCY, MET_SCENE, NONE_SCENES, PATROL, SAFE_SCENES, STEPS, STOP_WITHIN, UP_AT, WALK_AT, WALK_TIME,
  barracksInteriorProps, carAt, figureAt, intercepted, lit, lucyBehind, step, walkOut,
} from './rashNight.ts'
import { FLOOR, clear, navRoute } from './eielson.ts'
import { ruledOut } from './oneHand.ts'
import { solids, spaces } from './levels.ts'
import { starts } from '../smoke/starts.ts'
import { blocked, distance, sub, vec } from './world.ts'

const DT = 1 / 30

// The prompt at a3_rash on two playthroughs that differ: the smoke starts' path, and every choice the first.
const pathTo = (scene: string): readonly number[] => starts.find((s) => s.scene === scene)!.path.split(',').map(Number)
const toRash = (path: readonly number[]): readonly number[] => (replay(path).at(-1)!.scene === 'a3_rash' ? path : toRash([...path, 1]))
const FIRST = pathTo('a3_rash_safe').slice(0, -1)
const PATHS = [FIRST, toRash(pathTo('a2_curly'))]
const at = (path: readonly number[]): Game => startFrom(`#path=${path.join(',')}`, '')

const PLANS = [
  { pick: 'none', note: 'stayedOut', end: 'a3_confession_none', space: 'winterKitchen' },
  { pick: 'safe', note: 'safe', end: 'a3_confession_safe', space: 'tollivers' },
] as const

// The safe played until it reaches a phase.
const safeTo = (phase: string): Game => {
  const go = (g: Game): Game => (g.rashNight?.phase === phase ? g : go(doStep(g, rashNext(g))))
  return go(press(at(FIRST), 'note:safe'))
}
const run = (g: Game, seconds: number, until: (g: Game) => boolean = () => false): Game => {
  let cur = g
  for (let n = 0; n < seconds / DT && !until(cur); n++) cur = tick(cur, still, DT)
  return cur
}

test('the two playthroughs reach the prompt on different states', () => {
  assert.notDeepEqual(at(PATHS[0]!).story, at(PATHS[1]!).story)
})

test('the scenes the plans play are read off the story', () => {
  assert.deepEqual([SAFE_SCENES, NONE_SCENES, MET_SCENE], [['a3_rash_safe'], ['a3_rash_none'], 'a3_confession_safe'])
})

for (const { pick, note, end, space } of PLANS)
  test(`the plan "${pick}" plays to Lucy, and lands where the text build and sendMission do`, () => {
    PATHS.forEach((path) => {
      const g = at(path)
      assert.equal(g.story.scene, 'a3_rash')
      const picked = press(g, `note:${pick}`)
      const seen: Game[] = []
      const done = playRash(g, pick, (cur) => seen.push(cur))
      assert.equal(done.story.scene, end)
      assert.equal(done.space, space)
      assert.equal(done.panel, undefined, 'she waits in the confession space until Wade steps up')
      assert.deepEqual(done.story, sendMission(g.story, note), 'the mission’s note')
      assert.deepEqual(done.story, replay(done.path).at(-1), 'node src/cli.ts --choices <path> reaches the same state')
      assert.equal(done.path.length, path.length + 2, 'the prompt and one note')
      seen.forEach((s) => assert.deepEqual(s.story, picked.story, 'the story hears nothing until she has him'))
      assert.equal(done.busts, g.busts, 'the scripted player keeps out of the headlights')
    })
  })

test('staying out of it: his bunk, the runner at his door, and the car takes him only once he has answered', () => {
  const g = press(at(FIRST), 'note:none')
  assert.equal(g.space, 'rashBarracks')
  assert.equal(g.rashNight?.phase, 'bunk')
  assert.deepEqual(available(g), [])
  const up = run(g, 10, (c) => c.rashNight?.phase === 'knock')
  assert.deepEqual(available(up).map((s) => s.id), [DOOR_SPOT.id])
  assert.ok(figureAt(up.rashNight, 'cqRunner', false), 'the runner is at the door')
  const early = interact({ ...up, pos: vec(CAR_SPOT.x, CAR_SPOT.z), facing: 0, view: 0 })
  assert.equal(early.story, up.story, 'at the car before the runner is heard out, nothing')
  const heard = doStep(doStep(up, rashNext(up)), rashNext(doStep(up, rashNext(up))))
  assert.equal(heard.panel, undefined)
  assert.equal(heard.cutscene?.id, 'a3_rash_none_knock', 'the runner’s message plays as a staged cutscene')
  assert.deepEqual(available(skipActiveCutscene(heard)).map((s) => s.id), [CAR_SPOT.id])
})

test('the safe: the kit, the charge a clumsy step at a time, two looks at the office, then the walk', () => {
  const kit = press(at(FIRST), 'note:safe')
  assert.equal(kit.space, 'igloo')
  assert.deepEqual(available(kit).map((s) => s.id), [KIT_SPOT.id])
  const build = safeTo('build')
  assert.equal(build.space, 'rashBarracks')
  assert.equal(available(build)[0]?.prompt, STEPS[0]!.prompt)
  const next = doStep(doStep(build, rashNext(build)), rashNext(doStep(build, rashNext(build))))
  assert.equal(next.rashNight?.made, 1)
  assert.equal(available(next)[0]?.prompt, STEPS[1]!.prompt)
  const casing = safeTo('case')
  assert.deepEqual(available(casing).map((s) => s.id), LOOKS.map((l) => l.id))
  assert.deepEqual(safeTo('walk').pos, WALK_AT.at)
  assert.ok(STEPS.every((s) => !ruledOut(s.verb)), 'every step works one-handed')
})

test('no verb finishes the plan: nothing to use on the walk, at either door, and the looks are out of reach of both', () => {
  const g = safeTo('walk')
  ;[g.pos, FRONT_DOOR, BACK_DOOR].forEach((p) => {
    assert.deepEqual(available({ ...g, pos: p }), [])
    assert.equal(interact({ ...g, pos: p }).story, g.story)
  })
  LOOKS.forEach((l) => assert.ok(distance(l, FRONT_DOOR) > l.r && distance(l, BACK_DOOR) > l.r, l.id))
})

// Every place Wade can walk to from the start, on a grid, up to Lucy's line round each door.
test('Lucy’s line rings both doors, and he can walk up to it from either side but not to a door', () => {
  const walls = solids(spaces.cushman)
  const S = 0.5
  const key = (x: number, z: number): string => `${x},${z}`
  const seen = new Set<string>([key(5 / S, 12 / S)])
  const queue: (readonly [number, number])[] = [[5 / S, 12 / S]]
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i]!
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]] as const) {
      const p = vec(nx * S, nz * S)
      if (seen.has(key(nx, nz)) || p.x < -60 || p.x > 60 || p.z > 140 || intercepted(0, p) || blocked(p, walls)) continue
      seen.add(key(nx, nz))
      queue.push([nx, nz])
    }
  }
  assert.ok(queue.some(([x, z]) => distance(vec(x * S, z * S), FRONT_DOOR) < STOP_WITHIN + 1), 'the walk gets as far as the line')
  assert.ok(![FRONT_DOOR, BACK_DOOR].some((d) => queue.some(([x, z]) => distance(vec(x * S, z * S), d) < STOP_WITHIN)), 'to neither door')
  assert.ok(queue.some(([x, z]) => z * S > FRONT_DOOR.z + STOP_WITHIN && Math.abs(x * S) < 7), 'and past it on the far side')
})

const stops: Readonly<Record<string, (g: Game) => Game>> = {
  'at the front door': (g) => ({ ...g, pos: vec(5, FRONT_DOOR.z - STOP_WITHIN + 0.5) }),
  'at the back door, down the alley': (g) => ({ ...g, pos: vec(BACK_DOOR.x + 6, 80) }),
  'by the timer, however he dawdles': (g) => ({ ...g, pos: vec(HIDE_X, DOORWAYS[0]!), rashNight: { ...g.rashNight!, t: WALK_TIME - 0.5 } }),
  'turning back past the start': (g) => ({ ...g, pos: vec(5, BACK_Z - 0.1) }),
}
for (const [name, put] of Object.entries(stops))
  test(`Lucy stops him ${name}: she stands by him, and only then does the note go`, () => {
    const g = safeTo('walk')
    const stopped = run(put(g), 2, (c) => c.rashNight?.phase === 'stopped')
    assert.equal(stopped.rashNight?.phase, 'stopped')
    assert.equal(stopped.story, g.story, 'not sent yet')
    const lucy = figureAt(stopped.rashNight, LUCY, false)!
    assert.ok(distance(lucy.at, stopped.pos) < 2)
    const pushed = tick(stopped, { dir: sub(FRONT_DOOR, stopped.pos), hold: true }, DT)
    assert.deepEqual(pushed.pos, stopped.pos, 'he goes no further')
    const done = run(stopped, 5, (c) => c.story !== g.story)
    assert.deepEqual(done.story, sendMission(at(FIRST).story, 'safe'))
  })

test('she comes up on a clear side of him', () => {
  const wall = { x: 0, z: -1.6, w: 1.5, d: 1 }
  const behind = lucyBehind(vec(0, 0), 0, [])
  assert.ok(behind.at.z < -1.5)
  assert.ok(!blocked(lucyBehind(vec(0, 0), 0, [wall]).at, [wall]))
})

test('the patrol car’s lights on him are a retry from the start of the walk, and the story never hears of it', () => {
  const g = safeTo('walk')
  const seconds = Array.from({ length: 400 }, (_, i) => i / 10)
  const open = vec(4.4, 30)
  const first = seconds.find((t) => lit(t, open))!
  assert.ok(first > 0 && carAt(first)!.z < open.z, 'its headlights reach him from behind')
  const caught = run({ ...g, pos: open, rashNight: { ...g.rashNight!, t: first } }, 6, (c) => c.panel !== undefined)
  assert.equal(caught.panel?.kind, 'busted')
  assert.equal(caught.panel?.title, PATROL.who)
  assert.equal(caught.busts, g.busts + 1)
  const back = press(caught, 'retry')
  assert.deepEqual(back.pos, WALK_AT.at)
  assert.equal(back.rashNight?.phase, 'walk', 'the charge is still built')
  assert.equal(back.rashNight?.t, 0)
  assert.equal(back.story, g.story)
  assert.deepEqual(back.path, g.path)
})

test('a doorway hides him from the headlights all the way past', () => {
  const walls = solids(spaces.cushman)
  DOORWAYS.forEach((z) => {
    const hide = vec(HIDE_X - 0.1, z)
    assert.ok(!blocked(hide, walls), `doorway ${z} is clear to stand in`)
    for (let t = 0; t < 40; t += 0.1) assert.ok(!lit(t, hide), `doorway ${z} at ${t.toFixed(1)} s`)
  })
})

test('a glimpse of him fades: the lights off him, the officer’s notice drains', () => {
  const half = { ...walkOut.rash, aware: 0.5 }
  const next = step(half, vec(HIDE_X, DOORWAYS[0]!), 0, [], DT)
  assert.ok(typeof next !== 'string' && next.aware < 0.5)
})

test('the plans’ people and places stand clear of the walls', () => {
  assert.ok(!blocked(WALK_AT.at, solids(spaces.cushman)))
  LOOKS.forEach((l) => assert.ok(!blocked(l, solids(spaces.cushman)), l.id))
  ;(['igloo', 'rashBarracks'] as const).forEach((id) => assert.ok(!blocked(spaces[id].spawn, solids(spaces[id])), id))
})

test('a link past the prompt starts the plan: the bunker, the bunk, or Lucy at Tolliver’s', () => {
  assert.equal(at([...FIRST, 1]).rashNight?.phase, 'kit')
  assert.equal(at([...FIRST, 4]).rashNight?.phase, 'bunk')
  const after = at([...FIRST, 1, 1])
  assert.equal(after.space, 'tollivers')
  assert.equal(after.panel, undefined)
})

// --- #630: Act 3 winter barracks PBR art pass ---

test('rashBarracks PBR textures exist on disk, floor slabs are flat, and roughness meets the >= 0.35 floor (#630)', () => {
  const props = spaces.rashBarracks.props
  const textures = new Set(props.flatMap((p) => (p.texture ? [p.texture] : [])))
  for (const expected of ['textures/wood-floor-albedo.webp', 'textures/plank-siding-albedo.webp']) {
    assert.ok(textures.has(expected), `missing expected barracks texture ${expected}`)
  }
  for (const tex of textures) {
    assert.ok(existsSync(new URL(`../public/${tex}`, import.meta.url)), `texture missing on disk: ${tex}`)
  }
  for (const p of props) {
    const r = p.roughness ?? p.rough
    if (r !== undefined) assert.ok(r >= 0.35 && r <= 1, `roughness ${r} violates >= 0.35 floor`)
    if (p.metalness !== undefined) assert.ok(p.metalness >= 0 && p.metalness <= 1, `invalid metalness ${p.metalness}`)
    assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0].every(Number.isFinite), 'prop geometry must be finite')
  }
  assert.ok(
    barracksInteriorProps.some((p) => p.flat && p.texture === 'textures/wood-floor-albedo.webp' && p.roughness === 0.8),
    'barracks wood plank floor uses flat: true and roughness 0.80',
  )
  assert.ok(
    props.some((p) => p.solid && p.occludes && p.texture === 'textures/plank-siding-albedo.webp' && p.roughness === 0.86),
    'barracks walls use plank-siding PBR texture at roughness 0.86',
  )
})

test('rashBarracks carries practical desk, ceiling, corridor, and moonlight window lights with unobstructed routes (#630)', () => {
  const lights = barracksInteriorProps.filter((p) => p.light !== undefined)
  assert.ok(lights.length >= 4, `expected at least 4 practical lights in barracks, got ${lights.length}`)
  for (const p of lights) {
    assert.ok(p.light!.intensity > 0 && Number.isFinite(p.light!.intensity))
    assert.ok(p.light!.range > 0 && Number.isFinite(p.light!.range))
  }
  assert.ok(lights.some((p) => p.box.x > 89 && (p.y ?? 0) > FLOOR + 0.8 && (p.y ?? 0) < FLOOR + 1.2), 'warm shaded desk lamp light')
  assert.ok(lights.some((p) => p.box.x > 89.5 && (p.y ?? 0) >= FLOOR + 1.0 && p.light!.color === '#9abce0'), 'cold moonlight window fill')
  assert.ok(lights.some((p) => p.box.z > -54 && (p.y ?? 0) > FLOOR + 2.2), 'warm room ceiling lamp light')
  assert.ok(lights.some((p) => p.box.z < -54 && (p.y ?? 0) > FLOOR + 2.2), 'warm corridor lamp light')

  const walls = solids(spaces.rashBarracks)
  const propWalls = spaces.rashBarracks.props.filter((p) => p.solid).map((p) => p.box)
  for (const [label, pt] of [
    ['UP_AT', UP_AT.at],
    ['DOOR_SPOT', vec(DOOR_SPOT.x, DOOR_SPOT.z)],
    ['RASH_DOOR_STAND', vec(DOOR_SPOT.x, DOOR_SPOT.z + 0.6)],
  ] as const) {
    assert.equal(blocked(pt, walls), false, `${label} must remain unobstructed`)
  }
  // Every leg of the barracks-to-gate walkout stays clear of solid props.
  const route = navRoute('eielsonBarracks', 'eielsonGate')
  for (let i = 1; i < route.length; i++) {
    assert.equal(clear(route[i - 1]!, route[i]!, propWalls), true, `walkout leg ${i} from barracks to gate must remain clear`)
  }
})
