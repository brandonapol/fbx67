import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { goal, menu, place } from '../../text-game/src/story.ts'
import { prologueThreads, prologueTown } from '../../text-game/src/ambient/prologueTown.ts'
import type { Game } from './prologue.ts'
import { TYPE_RATE, available, focus, interact, panelText, press, shows, skipActiveCutscene, start, tick, typing } from './prologue.ts'
import { getCutscene } from './cutscene.ts'
import { DT, HALL, talk, toBed, toHall, toRoom, typeOut, walk, walkLeg, writeLetter } from './drive.ts'
import { spaceFor } from './router.ts'
import { boarding, room, solids } from './levels.ts'
import { doors, placements, spawnAt, toWorld } from './downtown.ts'
import { blocked, distance, hits } from './world.ts'
import { holds } from './soundscape.ts'

const ids = (g: Game): readonly string[] => available(g).map((i) => i.id).sort()

const hall = (): Game => toHall(talk(start(), 'texas'))

const atLetter = (): Game => interact(walk(toRoom(talk(start(), 'texas')), [[0.6, -1.0]]))

test('the boarding house door opens on the hall inside the front door on Third, and no story note is sent', () => {
  const g = hall()
  assert.equal(g.space, 'boarding')
  assert.equal(g.story.scene, 'p_letter')
  assert.equal(g.panel, undefined)
  const door = toWorld(placements.find((p) => p.space === 'boarding')!, g.pos)
  // Two meters in from the door, room for the camera's arm behind him (spawnFacing.test.ts).
  assert.ok(distance(door, spawnAt('boardingHouse')) < 4.75, `inside the door at ${door.x},${door.z}`)
  assert.deepEqual(ids(g), ['landlady', 'stair'])
  assert.equal(spaceFor('Prologue', 'owensRoom'), 'room', 'the story place is still the room; the hall is on the way')
})

test('the landlady greets Owen with her line for the night, and that night tells of the man who asked which room was his', () => {
  const g = interact(walk(hall(), [[0, 3.4], [-2.4, 3.4]]))
  assert.equal(focus({ ...g, cutscene: undefined })?.id, 'landlady')
  const her = prologueTown.find((p) => p.id === 'landlady')!
  const night = her.lines.greet!.find((b) => b.id === 'late')!
  const thread = prologueThreads.find((t) => t.id === 'whichRoom')!
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, 'p_boarding_landlady')
  const spec = getCutscene(g.cutscene!.id)
  const text = spec.lines.map((l) => l.text).join('\n')
  assert.ok(text.includes(night.lines[0]!.text), text)
  thread.lines.forEach((l) => assert.ok(text.includes(l.text), `missing: ${l.text}`))
  assert.ok(spec.lines.some((l) => l.speaker === 'The boarder on the porch' && l.text === 'You tell him?'))
  assert.equal(g.path.length, hall().path.length, 'talking sends no note')
  assert.equal(skipActiveCutscene(g).cutscene, undefined)
})

test('the stair takes Owen up to his room, where the desk answers and the bed waits for the letter', () => {
  const up = interact(walk(hall(), HALL))
  assert.equal(up.space, 'room')
  assert.equal(up.story.scene, 'p_letter')
  assert.deepEqual(ids(up), ['desk', 'maps', 'reel'])
})

test("the letter types out p_letter's text verbatim, then folds and goes by the door", () => {
  const g = atLetter()
  const m = menu(g.story)
  assert.equal(g.panel?.kind, 'letter')
  assert.equal(g.panel?.title, 'Owen: A Letter to Lucy')
  assert.equal(g.panel?.text, m.text)
  assert.equal(panelText(g), '')
  assert.ok(typing(g))
  const second = Array.from({ length: 30 }).reduce<Game>((acc) => tick(acc, { dir: { x: 0, z: 0 }, hold: false }, DT), g)
  assert.equal(panelText(second), m.text.slice(0, Math.floor(TYPE_RATE * 30 * DT)))
  assert.deepEqual(second.panel?.buttons.map((b) => b.id), ['finish'])
  const done = typeOut(g)
  assert.equal(panelText(done), m.text)
  assert.ok(!typing(done))
  assert.deepEqual(done.panel?.buttons.map((b) => b.id), ['fold'])
  assert.equal(panelText(press(g, 'finish')), m.text, 'finish skips to the end')
  const sealing = press(done, 'fold')
  assert.equal(sealing.panel, undefined)
  assert.equal(sealing.letter, 'folded')
  assert.equal(sealing.cutscene?.id, 'p_letter_seal')
  assert.equal(sealing.story.scene, 'p_letter', 'folding sends no note')
  const folded = skipActiveCutscene(sealing)
  assert.deepEqual(ids(folded), ['bed'])
})

test('the typewriter sounds only while the letter is typing, and the folded letter shows by the door', () => {
  const g = atLetter()
  assert.ok(holds('writing', g))
  assert.ok(!holds('writing', typeOut(g)))
  const sheet = room.props.find((p) => p.while === 'unfolded')!
  const byDoor = room.props.find((p) => p.while === 'folded')!
  assert.ok(shows(g, sheet.while) && !shows(g, byDoor.while))
  const folded = press(typeOut(g), 'fold')
  assert.ok(!shows(folded, sheet.while) && shows(folded, byDoor.while))
})

test('no hiding note is sent in the boarding house or the room: only sleep, and only from the bed', () => {
  const room0 = toRoom(talk(start(), 'texas'))
  const folded = writeLetter(room0)
  assert.equal(folded.path.length, room0.path.length)
  const morning = toBed(folded)
  assert.equal(morning.path.length, room0.path.length + 1)
  assert.equal(menu(room0.story).options.find((o) => o.n === morning.path.at(-1))?.note, 'sleep')
  assert.equal(morning.story.owenCache, undefined)
})

test('the morning starts at the boarding house door on Third, with the goal pointing at the float dock', () => {
  const morning = toBed(writeLetter(toRoom(talk(start(), 'texas'))))
  assert.equal(morning.space, 'downtown')
  assert.equal(morning.panel, undefined)
  assert.equal(morning.letter, undefined)
  const s = spawnAt('boardingHouse')
  assert.ok(distance(morning.pos, s) < 1e-9)
  assert.equal(place(morning.story), 'floatDock')
  assert.ok(goal(morning.story), 'the morning has a goal')
  const dock = doors.find((d) => d.place === place(morning.story))!
  assert.equal(dock.id, 'floatDock')
  assert.equal(walkLeg(morning).cutscene?.id, 'p_dock_greeting')
})

test('the hall, the stair foot and every spot in both rooms that is not a person stand clear of the walls', () => {
  ;[boarding, room].forEach((s) => {
    ;[s.spawn, ...s.spots.filter((p) => !s.figures.some((f) => f.id === p.id))].forEach((p) => assert.equal(blocked(p, solids(s)), false, `${s.id}: ${p.x},${p.z}`))
  })
})

test('boarding and room wire existing PBR textures, honor roughness floors, and place practical lights and period furnishings clear of paths', () => {
  for (const s of [boarding, room]) {
    const textured = s.props.filter((p) => p.texture !== undefined)
    assert.ok(textured.length >= 4, `${s.id} should wire PBR wood floor, wainscot, and framed prints/maps`)
    for (const p of textured) {
      assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `${s.id} missing texture ${p.texture}`)
    }
    for (const p of s.props) {
      if (p.roughness !== undefined) {
        assert.ok(p.roughness >= 0.35 && p.roughness <= 1, `${s.id} roughness ${p.roughness} violates 0.35 floor`)
      }
      assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h].every(Number.isFinite), `${s.id} prop dimensions are finite`)
    }
    const lights = s.props.filter((p) => p.light !== undefined)
    assert.ok(lights.length >= 2, `${s.id} should carry practical PropLight fixtures`)
    for (const p of lights) {
      assert.ok(p.light!.intensity > 0 && p.light!.range >= 3, `${s.id} practical light has valid intensity/range`)
    }
  }

  // Boarding house specifics: wood floor, wainscot planks, riverboat/dredge prints, sloped stair handrail, and runner rug.
  const boardingTex = new Set(boarding.props.map((p) => p.texture).filter(Boolean))
  assert.ok(boardingTex.has('textures/wood-floor-albedo.webp'))
  assert.ok(boardingTex.has('textures/plank-siding-albedo.webp'))
  assert.ok(boardingTex.has('textures/silver-pan-riverboat.webp'))
  assert.ok(boardingTex.has('textures/silver-pan-dredge.webp'))
  assert.ok(boarding.props.some((p) => p.pitch !== undefined && p.pitch > 0), 'boarding stair has a sloped handrail')
  assert.ok(boarding.props.some((p) => p.box.x === 0 && p.box.d >= 8 && p.h >= 0.02), 'boarding hallway runner rug renders (h >= 0.02)')

  // Room specifics: wood floor, wainscot planks, framed Interior plat map, brass desk lamp light, dresser, nightstand, and braided rug.
  const roomTex = new Set(room.props.map((p) => p.texture).filter(Boolean))
  assert.ok(roomTex.has('textures/wood-floor-albedo.webp'))
  assert.ok(roomTex.has('textures/plank-siding-albedo.webp'))
  assert.ok(roomTex.has('textures/land-office-plat.webp'))
  assert.ok(room.props.some((p) => p.light !== undefined && p.box.x > 0.8 && p.box.z < -2.0), 'room has brass desk lamp practical light')
  assert.ok(room.props.some((p) => p.solid && p.box.x < -1.5 && p.box.z < -2.0), 'room has wooden dresser in NW corner')
  assert.ok(room.props.some((p) => p.solid && p.box.x < -2.0 && p.box.z < -0.7 && p.box.z > -1.5), 'room has nightstand by headboard')

  // Cutscene camera eyes in boarding and room stay clear of solid/occluding props.
  for (const id of ['p_boarding_landlady', 'p_letter_seal'] as const) {
    const spec = getCutscene(id)
    const space = spec.space === 'boarding' ? boarding : room
    const boxes = solids(space)
    for (const kf of spec.camera) {
      const eye = { x: kf.shot.eye[0], z: kf.shot.eye[2] }
      assert.equal(boxes.some((b) => hits(eye, b, 0.05)), false, `${id} camera eye blocked`)
    }
  }
})

// #643: Parlor west wainscot and window pane never share coplanar x = -7.84, and room north wainscot/chair-rail
// breaks cleanly around the north window glass.
test('boarding parlor west window and room north window have zero coplanar wainscot or chair-rail overlap (#643)', () => {
  const eps = 1e-6
  const overlaps1D = (a0: number, a1: number, b0: number, b1: number) => a0 < b1 - eps && a1 > b0 + eps

  // Parlor west glowing window pane (z = 1.6, y = 1.0..2.0)
  const parlorWin = boarding.props.find((p) => p.glow && p.box.x < -7.5 && Math.abs(p.box.z - 1.6) < 0.1)!
  assert.ok(parlorWin, 'parlor west glowing window exists')
  const winX1 = parlorWin.box.x + parlorWin.box.w / 2
  const winZ0 = parlorWin.box.z - parlorWin.box.d / 2
  const winZ1 = parlorWin.box.z + parlorWin.box.d / 2
  const winY0 = parlorWin.y ?? 0
  const winY1 = winY0 + parlorWin.h

  const westWainscot = boarding.props.filter(
    (p) => p !== parlorWin && p.flat && p.box.x < -7.7 && p.box.w <= 0.06 && p.box.d > 0.5,
  )
  assert.ok(westWainscot.length >= 6, 'west wall wainscot segments exist')
  for (const w of westWainscot) {
    const wy0 = w.y ?? 0
    const wy1 = wy0 + w.h
    const wz0 = w.box.z - w.box.d / 2
    const wz1 = w.box.z + w.box.d / 2
    if (overlaps1D(wz0, wz1, winZ0, winZ1)) {
      assert.equal(overlaps1D(wy0, wy1, winY0, winY1), false, `parlor west wainscot overlaps window vertically: ${JSON.stringify(w.box)} y=${wy0}..${wy1}`)
      assert.ok(Math.abs(w.box.x + w.box.w / 2 - winX1) > 0.005, 'parlor west wainscot does not share coplanar east face with window')
    }
  }

  // Room north glowing window glass (x = 0.6, y = 1.0..2.1)
  const roomWin = room.props.find((p) => p.glow && p.box.z < -2.7 && Math.abs(p.box.x - 0.6) < 0.1)!
  assert.ok(roomWin, 'room north glowing window exists')
  const rWinX0 = roomWin.box.x - roomWin.box.w / 2
  const rWinX1 = roomWin.box.x + roomWin.box.w / 2
  const rWinY0 = roomWin.y ?? 0
  const rWinY1 = rWinY0 + roomWin.h

  const northWainscot = room.props.filter(
    (p) => p !== roomWin && p.flat && p.box.z <= -2.79 && p.box.d <= 0.06 && p.box.w > 0.5 && !p.additive && p.color !== '#dfd6c2',
  )
  assert.ok(northWainscot.length >= 6, 'room north wainscot segments exist')
  for (const w of northWainscot) {
    const wy0 = w.y ?? 0
    const wy1 = wy0 + w.h
    const wx0 = w.box.x - w.box.w / 2
    const wx1 = w.box.x + w.box.w / 2
    if (overlaps1D(wx0, wx1, rWinX0, rWinX1)) {
      assert.equal(overlaps1D(wy0, wy1, rWinY0, rWinY1), false, `room north wainscot/chair-rail overlaps window glass: ${JSON.stringify(w.box)} y=${wy0}..${wy1}`)
    }
  }
})
