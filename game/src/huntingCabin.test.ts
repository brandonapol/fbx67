import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { replay } from '../../text-game/src/engine.ts'
import { initialState } from '../../text-game/src/state.ts'
import type { CurlyEnd } from '../../text-game/src/story.ts'
import { curlyEnd, menu, oneHanded, weather } from '../../text-game/src/story.ts'
import type { State } from '../../text-game/src/types.ts'
import { idle } from './combat.ts'
import {
  CABIN_SPOT,
  SCUFFLE_ENDS_AT,
  SCUFFLE_OUT_TIME,
  bowProps,
  cabinPrompt,
  oneHandedIntent,
  scufflePlaced,
  shroudProps,
  shrouded,
  variantOf,
} from './huntingCabin.ts'
import { present, spaces } from './levels.ts'
import { lightingFor, timeOf } from './lighting.ts'
import { OFFICER } from './officerStop.ts'
import { poses } from './probe.ts'
import type { Game } from './prologue.ts'
import { available, focus, inWorld, interact, label, press, shows, skipActiveCutscene, still, tick } from './prologue.ts'
import { route } from './router.ts'
import { soundscapes } from './soundscape.ts'
import { startFrom } from './start.ts'
import { angleTo, distance, sub, vec } from './world.ts'

// Curly's end at the hunting cabin (a3_curly, huntingCabin.ts, #224): headless mission and `--choices` parity tests
// across all three Decision-3 variants (warn, confront, ignore).

const DT = 1 / 30

// Real `--choices` paths from the text build reaching a3_curly in each Decision-3 variant.
const PATHS: Readonly<Record<CurlyEnd, string>> = {
  warn: '1,1,1,1,1,1,2,2,1,1,1,3,1,1,1,1,1,3,2,1,1,2,1,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1',
  confront: '1,1,1,1,1,1,2,2,1,1,1,3,1,1,1,1,1,3,2,1,1,2,1,2,1,1,2,2,1,1,1,1,1,1,1,1,1,1,1,1,1,1',
  ignore: '1,1,1,1,1,1,2,2,1,1,1,3,1,1,1,1,1,3,2,1,1,2,1,2,1,1,3,1,1,1,1,1,1,1,1,1,1,1,1,1,1',
}

const arrive = (v: CurlyEnd): Game => startFrom(`#path=${PATHS[v]}`, '')

const walkToSpot = (g0: Game): Game => {
  let cur = g0
  for (let n = 0; distance(cur.pos, CABIN_SPOT) > CABIN_SPOT.r * 0.75 && n < 30 * 30; n++) {
    cur = tick(cur, { dir: sub(CABIN_SPOT, cur.pos), hold: false }, DT)
  }
  const view = angleTo(cur.pos, CABIN_SPOT)
  return tick(cur, { ...still, view }, DT)
}

const finishLetter = (g0: Game): Game => {
  let cur = press(g0, 'note:continue')
  for (let n = 0; cur.home?.writing && n < 30 * 30; n++) cur = tick(cur, still, DT)
  return cur
}

test('a3_curly routes to huntingCabin without hijacking other hospital scenes', () => {
  for (const v of ['warn', 'confront', 'ignore'] as const) {
    const g = arrive(v)
    assert.equal(g.story.scene, 'a3_curly')
    assert.equal(curlyEnd(g.story), v)
    assert.deepEqual(route(g.story, 'story'), { to: 'space', space: 'huntingCabin' })
    assert.equal(g.space, 'huntingCabin')
    assert.equal(inWorld(g), true)
  }
  assert.notEqual(route({ ...initialState, scene: 'a3_home' }, 'story'), { to: 'space', space: 'huntingCabin' })
  assert.notEqual(route({ ...initialState, scene: 'a3_joan' }, 'story'), { to: 'space', space: 'huntingCabin' })
})

test('variant selection comes purely from the story query curlyEnd(state) and matches scene text', () => {
  const expectedLine: Readonly<Record<CurlyEnd, RegExp>> = {
    warn: /officer is waiting for him\. Nobody gets hurt\. Curly is shaking/,
    confront: /Curly fights the whole way to the car/,
    ignore: /dead for days, shot through the chest with his own rifle/,
  }
  for (const v of ['warn', 'confront', 'ignore'] as const) {
    const g = arrive(v)
    assert.equal(variantOf(g.story), curlyEnd(g.story))
    assert.equal(variantOf(g.story), v)
    assert.match(menu(g.story).text, expectedLine[v])
  }
})

test('the stolen left-handed bow is present in all three variants', () => {
  assert.ok(bowProps.length > 0)
  for (const p of bowProps) assert.equal(p.while, undefined, 'bow is unconditional across all variants')
  for (const v of ['warn', 'confront', 'ignore'] as const) {
    const g = arrive(v)
    for (const p of bowProps) assert.equal(shows(g, p.while), true, v)
  }
})

test('the ignore variant stages Curly’s death with restraint: canvas shroud only on ignore, Curly absent, Barnette present', () => {
  assert.ok(shroudProps.length > 0)
  for (const v of ['warn', 'confront', 'ignore'] as const) {
    const g = arrive(v)
    const figs = spaces.huntingCabin.figures
    const cop = figs.find((f) => f.id === OFFICER)!
    const curly = figs.find((f) => f.id === 'curly')!
    const barnette = figs.find((f) => f.id === 'barnette')!
    assert.equal(present(cop, g.story, g.path), true, `${v}: officer always present`)
    assert.equal(present(curly, g.story, g.path), v !== 'ignore', `${v}: Curly standing only when alive`)
    assert.equal(present(barnette, g.story, g.path), v === 'ignore', `${v}: Barnette only on ignore`)
    assert.equal(shrouded(g.story), v === 'ignore')
    assert.equal(shows(g, 'shroud'), v === 'ignore')
  }
})

test('warn variant: walking up and interacting plays a3_curly_warn cutscene, opens letter, and matches --choices parity into a3_hangar', () => {
  const g0 = arrive('warn')
  const at = walkToSpot(g0)
  assert.equal(focus(at)?.id, CABIN_SPOT.id)
  assert.equal(label(at, CABIN_SPOT), cabinPrompt(at.story))
  const cut = interact(at)
  assert.equal(cut.scuffle, undefined, 'no fight on warn')
  assert.equal(cut.panel, undefined)
  assert.equal(cut.cutscene?.id, 'a3_curly_warn')
  const opened = skipActiveCutscene(cut)
  assert.ok(opened.home, 'opens a3_curly letter view after cutscene')
  assert.equal(opened.panel?.title, menu(g0.story).title)
  const done = finishLetter(opened)
  assert.equal(done.story.scene, 'a3_hangar')
  assert.ok(done.story.evidence.includes('curlyLefty'))
  assert.deepEqual(done.story, replay(done.path).at(-1), 'parity with text build --choices path')
  assert.notEqual(done.space, 'huntingCabin')
})

test('confront variant: one-handed fight to the car on #175 combat core, then --choices parity into a3_eli', () => {
  const g0 = arrive('confront')
  assert.equal(oneHanded(g0.story), true, 'Wade is one-handed at a3_curly')
  // One-handed intent suppresses two-handed grab/use while keeping shove and movement.
  const full = { move: vec(0, -1), run: true, shove: true, grab: true, use: true }
  assert.deepEqual(oneHandedIntent(g0.story, full), { move: vec(0, -1), run: true, shove: true, grab: false, use: false })
  assert.deepEqual(oneHandedIntent({ ...initialState, scene: 'a1_barfight' }, full), full, 'two-handed before a3_arm')

  const at = walkToSpot(g0)
  assert.equal(focus(at)?.id, CABIN_SPOT.id)
  const started = interact(at)
  assert.ok(started.scuffle, 'confront starts the combat-core scuffle')
  assert.equal(started.panel, undefined)
  assert.deepEqual(available(started), [], 'no interact spots during scuffle')
  assert.ok(scufflePlaced(started.scuffle, 'curly'), 'Curly is positioned by combat core')
  assert.ok(scufflePlaced(started.scuffle, OFFICER), 'officer is positioned by combat core')

  // Play the scuffle out with movement and one-handed shove inputs.
  let cur = started
  let sawShove = false
  for (let n = 0; cur.scuffle && n < 30 * 30; n++) {
    const input =
      n % 30 === 5
        ? { dir: vec(0, -1), hold: false, verbs: { shove: true, grab: true, use: true } }
        : { dir: vec(0, -0.5), hold: false, verbs: { shove: false, grab: false, use: false } }
    cur = tick(cur, input, DT)
    if (cur.scuffle?.fight.events.some((e) => e.kind === 'shove' || e.kind === 'whiff')) sawShove = true
    // Two-handed grab must never fire while one-handed.
    assert.equal(cur.scuffle?.fight.events.some((e) => e.kind === 'grab') ?? false, false)
  }
  assert.equal(sawShove, true, 'one-handed shove fires in the scuffle')
  assert.equal(cur.scuffle, undefined, 'scuffle ends cleanly')
  assert.ok(cur.t >= SCUFFLE_ENDS_AT + SCUFFLE_OUT_TIME - 2 * DT)
  assert.equal(cur.cutscene?.id, 'a3_curly_confront', 'confront cutscene plays after scuffle')
  assert.equal(cur.story, g0.story, 'the scuffle itself changes no story state')

  const opened = skipActiveCutscene(cur)
  assert.ok(opened.home, 'a3_curly letter view opens once the cutscene ends')
  const done = finishLetter(opened)
  assert.equal(done.story.scene, 'a3_eli')
  assert.ok(done.story.evidence.includes('curlyLefty'))
  assert.deepEqual(done.story, replay(done.path).at(-1), 'parity with text build --choices path')
  assert.notEqual(done.space, 'huntingCabin')
})

test('ignore variant: quiet inspection plays a3_curly_ignore cutscene, opens letter, and matches --choices parity into a3_eli', () => {
  const g0 = arrive('ignore')
  const at = walkToSpot(g0)
  assert.equal(focus(at)?.id, CABIN_SPOT.id)
  const cut = interact(at)
  assert.equal(cut.scuffle, undefined, 'no fight on ignore')
  assert.equal(cut.panel, undefined)
  assert.equal(cut.cutscene?.id, 'a3_curly_ignore')
  const opened = skipActiveCutscene(cut)
  assert.ok(opened.home, 'opens a3_curly letter view after cutscene')
  const done = finishLetter(opened)
  assert.equal(done.story.scene, 'a3_eli')
  assert.ok(done.story.evidence.includes('curlyLefty'))
  assert.deepEqual(done.story, replay(done.path).at(-1), 'parity with text build --choices path')
  assert.notEqual(done.space, 'huntingCabin')
})

test('huntingCabin is lit in deep winter on Dec 26 and has soundscape and probe pose', () => {
  const g = arrive('warn')
  assert.deepEqual(timeOf(spaces.huntingCabin, g.story, g.path), { season: 'winter', clock: '1967-12-26T11:00' })
  const l = lightingFor(spaces.huntingCabin, g.story, g.path)
  assert.equal(l.breath, true)
  assert.equal(l.snowLoad, true)
  assert.equal(l.rain, false)
  // Moral weather responds to heat as in every Act 3 winter space.
  const night: State = { ...g.story, heat: 5 }
  assert.equal(weather(night), 'night')
  assert.equal(lightingFor(spaces.huntingCabin, night, g.path).grade, 'sodium')
  assert.ok(soundscapes.huntingCabin.layers.some((x) => x.bus === 'ambience'))
  assert.equal(poses.huntingCabin.space, 'huntingCabin')
  // Sanity: combat core idle still exported cleanly.
  assert.equal(idle.shove, false)
})

test('huntingCabin wires log-cabin-timber-albedo.webp onto cabin walls with matte roughness and existing assets', () => {
  const textured = spaces.huntingCabin.props.filter((p) => p.texture !== undefined)
  assert.ok(textured.length >= 6, `expected 5 cabin walls + lintel textured; got ${textured.length}`)
  const paths = new Set(textured.map((p) => p.texture))
  assert.ok(paths.has('textures/log-cabin-timber-albedo.webp'), 'log cabin timber albedo is wired')
  for (const p of textured) {
    assert.ok(existsSync(new URL(`../public/${p.texture}`, import.meta.url)), `missing texture ${p.texture}`)
    assert.ok(p.tile && p.tile[0] > 0 && p.tile[1] > 0, 'valid UV tiling')
    assert.ok(Math.abs(Math.max(p.box.w, p.box.d) / p.tile[0] - 2.4) < 1e-6, 'consistent horizontal log UV density')
    assert.ok(Math.abs(p.h / p.tile[1] - 1.5) < 1e-6, 'consistent vertical log course density across walls and lintel')
    if (p.y !== undefined) {
      assert.ok(p.uvOffset && Math.abs(p.uvOffset[1] - ((p.y / 1.5) % 1)) < 1e-6, 'lintel vertical UV offset aligns with jamb log courses')
    }
    assert.ok((p.roughness ?? p.rough ?? 0.85) >= 0.35, 'respects matte roughness floor')
  }
})
