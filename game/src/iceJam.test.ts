import { existsSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initialState } from '../../text-game/src/state.ts'
import { iceJam as iceJamOutcome } from '../../text-game/src/logic.ts'
import type { SceneId, State } from '../../text-game/src/types.ts'
import {
  AFTERMATH_SPOT,
  BANK_FLORA,
  BLUFF_SPOT,
  CHARGES_SPOT,
  CUTBANK_SNAGS,
  CUTBANK_SPOT,
  CUT_FUSE_SPOT,
  EMBER_LIGHT,
  FREEZE_SPOT,
  FUSE_TIP,
  ICE_JAM_MATERIALS,
  ICE_JAM_SCENES,
  JAM_SPOT,
  JUMP_LAND,
  LEAD_SPOT,
  LOGS_LAND,
  LOGS_SPOT,
  MAJOR_SPOT,
  MELTWATER_PUDDLES,
  PULL_CAP_SPOT,
  SATCHEL_SPOT,
  SHOULDER_SPOT,
  TALK_SPOT,
  TILTED_SLABS,
  fuseEmber,
  iceJam,
  pieces,
  riverDrift,
} from './iceJam.ts'
import { present, spaces, standAt } from './levels.ts'
import { lightingFor, timeOf } from './lighting.ts'
import { engineSenders, walk as walkRatchet } from './notesRatchet.ts'
import { poses } from './probe.ts'
import type { Game } from './prologue.ts'
import { available, focus, interact, shows, skipActiveCutscene, tick } from './prologue.ts'
import { route } from './router.ts'
import { soundscapes } from './soundscape.ts'
import { replayPath, startFrom } from './start.ts'
import { angleTo, distance, normalize, sub, vec } from './world.ts'

const at = (scene: SceneId): State => ({ ...initialState, scene })

// Act 4 start path (act4Plan.ts): reaches a4_news with Eli's secret kept and Lucy stayed.
const ACT4_START = Array.from({ length: 63 }, () => 1)
// From a4_news to a4_icejam:
//   - stopped: continue (1), fake offer (3), wire continue (1), curly continue (1), jake continue (1)
//   - blown:   continue (1), take offer (1), curly continue (1), jake continue (1)
const STOPPED_PATH = [...ACT4_START, 1, 3, 1, 1, 1].join(',')
const BLOWN_PATH = [...ACT4_START, 1, 1, 1, 1].join(',')

const DT = 1 / 30

// Walks Wade through the space to within reach of `spotId`, turns to focus it, and interacts.
const walkAndUse = (g: Game, spotId: string): Game => {
  const spot = available(g).find((i) => i.id === spotId)
  assert.ok(spot, `spot ${spotId} not available at ${g.story.scene} (have: ${available(g).map((i) => i.id).join(', ')})`)
  let cur = g
  const stopAt = Math.max(0.4, spot.r * 0.7)
  for (let i = 0; i < 900 && distance(cur.pos, spot) > stopAt; i++) {
    const d = distance(cur.pos, spot)
    const dir = normalize(sub(spot, cur.pos))
    cur = tick(cur, { dir, hold: false, run: true, limit: Math.max(0.05, d - stopAt) }, DT)
  }
  assert.ok(distance(cur.pos, spot) <= spot.r, `could not walk into reach of ${spotId} from (${g.pos.x}, ${g.pos.z}); stopped at (${cur.pos.x}, ${cur.pos.z})`)
  const yaw = angleTo(cur.pos, spot)
  const aimed: Game = { ...cur, facing: yaw, view: yaw, vel: vec(0, 0) }
  assert.equal(focus(aimed)?.id, spotId, `focus did not lock onto ${spotId} at ${g.story.scene}`)
  return interact(aimed)
}

test('all twelve breakup ice-jam scenes route to the iceJam space, and neighbors stay outside it', () => {
  ICE_JAM_SCENES.forEach((scene) => {
    assert.deepEqual(route(at(scene), 'story'), { to: 'space', space: 'iceJam' }, scene)
  })
  assert.notEqual(route(at('a4_jake'), 'story'), { to: 'space', space: 'iceJam' })
  assert.deepEqual(route(at('a4_testify'), 'iceJam'), { to: 'space', space: 'courthouse' })
})

test('the iceJam space uses breakup daylight, river-ice soundscape, probe pose, and walkable ice pans', () => {
  assert.equal(iceJam.act, 'Act 4: Breakup')
  assert.equal(iceJam.interior, false)
  assert.deepEqual(timeOf(spaces.iceJam, at('a4_icejam')), { season: 'breakup' })
  const light = lightingFor(spaces.iceJam, at('a4_icejam'))
  assert.equal(light.sunUp, true)
  assert.ok(light.sunElevation >= 15 && light.sunElevation <= 40, `spring sun elevation ${light.sunElevation}`)
  assert.deepEqual([light.fogStart, light.fogEnd], [80, 240])
  assert.deepEqual([light.rain, light.breath, light.snowLoad], [false, false, false])

  const audio = soundscapes.iceJam
  assert.ok(audio.layers.some((l) => l.kind === 'recording' && l.clip === 'flood'), 'rushing breakup water')
  assert.ok(audio.events.some((e) => e.spot === 'snap'), 'cracking river ice')
  assert.ok(audio.events.some((e) => e.spot === 'crackle'), 'burning fuse / shifting ice')

  assert.equal(poses.iceJam?.space, 'iceJam')
  assert.ok(standAt(spaces.iceJam, spaces.iceJam.spawn) > 0, 'spawn stands on an ice pan deck')
  assert.ok(standAt(spaces.iceJam, JUMP_LAND) > 0, 'jump landing stands on an ice pan deck')
  assert.ok(standAt(spaces.iceJam, LOGS_LAND) > 0, 'drift-log landing stands on an ice pan deck')
})

test('blown branch: Wade watches from the bluff, Eli and the Major are absent, and continue matches text-game parity', () => {
  let g = startFrom(`#path=${BLOWN_PATH}`, '')
  assert.equal(g.story.scene, 'a4_icejam')
  assert.equal(iceJamOutcome(g.story), 'blown')
  assert.equal(g.space, 'iceJam')
  assert.deepEqual(
    iceJam.figures.filter((f) => present(f, g.story)),
    [],
    'no figures on the ice after the jam has already blown',
  )
  assert.deepEqual(
    available(g).map((i) => i.id),
    [BLUFF_SPOT.id],
  )
  g = walkAndUse(g, BLUFF_SPOT.id)
  assert.equal(g.panel, undefined)
  assert.equal(g.cutscene?.id, 'a4_icejam_blown')
  g = skipActiveCutscene(g)
  assert.equal(g.story.scene, 'a4_testify')
  assert.equal(g.space, 'courthouse')
  const text = replayPath(g.path.join(','))
  assert.ok(!('error' in text))
  assert.deepEqual(g.story, text.story)
})

const CHASE_BRANCHES = [
  { note: 'jump', spot: LEAD_SPOT.id, scene: 'a4_chase_jump' as const, land: JUMP_LAND },
  { note: 'logs', spot: LOGS_SPOT.id, scene: 'a4_chase_logs' as const, land: LOGS_LAND },
] as const

const STRUGGLE_BRANCHES = [
  { note: 'shoulder', spot: SHOULDER_SPOT.id, scene: 'a4_struggle_shoulder' as const },
  { note: 'talk', spot: TALK_SPOT.id, scene: 'a4_struggle_talk' as const },
] as const

const DEFUSE_BRANCHES = [
  { note: 'cap', spot: PULL_CAP_SPOT.id, scene: 'a4_defuse_cap' as const },
  { note: 'cut', spot: CUT_FUSE_SPOT.id, scene: 'a4_defuse_cut' as const },
  { note: 'freeze', spot: FREEZE_SPOT.id, scene: 'a4_defuse_freeze' as const },
] as const

for (const chase of CHASE_BRANCHES) {
  for (const struggle of STRUGGLE_BRANCHES) {
    for (const defuse of DEFUSE_BRANCHES) {
      test(`stopped branch (${chase.note} -> ${struggle.note} -> ${defuse.note}) plays through the ice jam with exact --choices parity`, () => {
        let g = startFrom(`#path=${STOPPED_PATH}`, '')
        assert.equal(g.story.scene, 'a4_icejam')
        assert.equal(iceJamOutcome(g.story), 'stopped')
        assert.equal(g.space, 'iceJam')
        assert.equal(shows(g, 'fuseLit'), false)

        // 1. Spot the Major on the jam and give chase via staged cutscene.
        g = walkAndUse(g, JAM_SPOT.id)
        assert.equal(g.panel, undefined)
        assert.equal(g.cutscene?.id, 'a4_icejam_stopped')
        g = skipActiveCutscene(g)
        assert.equal(g.story.scene, 'a4_chase')
        assert.equal(g.space, 'iceJam')
        assert.deepEqual(
          available(g).map((i) => i.id),
          [LEAD_SPOT.id, LOGS_SPOT.id],
        )

        // 2. Cross the open lead via the chosen route (direct diegetic spot).
        g = walkAndUse(g, chase.spot)
        assert.equal(g.panel, undefined)
        assert.equal(g.story.scene, chase.scene)
        assert.equal(g.space, 'iceJam')
        assert.deepEqual(g.pos, chase.land, 'Wade crosses onto the north pan')

        // 3. Close in on the Major at the north cutbank.
        g = walkAndUse(g, CUTBANK_SPOT.id)
        assert.equal(g.panel, undefined)
        g = skipActiveCutscene(g)
        assert.equal(g.story.scene, 'a4_struggle')
        assert.equal(g.space, 'iceJam')

        // 4. Confront the Major (setup cutscene unlocks shoulderMajor / talkMajor; no stepping back).
        g = walkAndUse(g, MAJOR_SPOT.id)
        assert.equal(g.panel, undefined)
        assert.equal(g.cutscene?.id, 'a4_struggle_intro')
        g = skipActiveCutscene(g)
        assert.deepEqual(available(g).map((i) => i.id), [SHOULDER_SPOT.id, TALK_SPOT.id])
        g = walkAndUse(g, struggle.spot)
        assert.equal(g.story.scene, struggle.scene)
        assert.equal(g.space, 'iceJam')

        // 5. Take the satchel off him.
        g = walkAndUse(g, SATCHEL_SPOT.id)
        assert.equal(g.panel, undefined)
        g = skipActiveCutscene(g)
        assert.equal(g.story.scene, 'a4_defuse')
        assert.equal(g.space, 'iceJam')
        assert.equal(shows(g, 'fuseLit'), true, 'burning fuse is visible during a4_defuse')

        // 6. Race to the lit charges and defuse (setup cutscene unlocks pullCap / cutFuse / freezeFuse).
        g = walkAndUse(g, CHARGES_SPOT.id)
        assert.equal(g.panel, undefined)
        assert.equal(g.cutscene?.id, 'a4_defuse_intro')
        g = skipActiveCutscene(g)
        assert.deepEqual(available(g).map((i) => i.id), [PULL_CAP_SPOT.id, CUT_FUSE_SPOT.id, FREEZE_SPOT.id])
        g = walkAndUse(g, defuse.spot)
        assert.equal(g.story.scene, defuse.scene)
        assert.equal(g.space, 'iceJam')
        assert.equal(shows(g, 'fuseLit'), false, 'fuse is out after defusal')

        // 7. Catch your breath at the dead charges.
        g = walkAndUse(g, CHARGES_SPOT.id)
        assert.equal(g.panel, undefined)
        g = skipActiveCutscene(g)
        assert.equal(g.story.scene, 'a4_aftermath')
        assert.equal(g.space, 'iceJam')
        assert.ok(
          iceJam.figures.some((f) => f.id === 'eli_aftermath' && present(f, g.story)),
          'Eli stands over the Major in the aftermath',
        )

        // 8. Listen to the Major and take him in -> exits iceJam cleanly to a4_testify.
        g = walkAndUse(g, AFTERMATH_SPOT.id)
        assert.equal(g.panel, undefined)
        assert.equal(g.cutscene?.id, 'a4_aftermath_cut')
        g = skipActiveCutscene(g)
        assert.equal(g.story.scene, 'a4_testify')
        assert.equal(g.space, 'courthouse')

        // Exact --choices parity with text-game.
        const text = replayPath(g.path.join(','))
        assert.ok(!('error' in text), 'engine path replays cleanly in text-game')
        assert.deepEqual(g.story, text.story, 'engine state matches text-game state exactly')
      })
    }
  }
}

test('notesRatchet discovers all 17 breakup ice-jam note senders in the iceJam space', () => {
  const expected = [
    'a4_aftermath:continue',
    'a4_chase:jump',
    'a4_chase:logs',
    'a4_chase_jump:continue',
    'a4_chase_logs:continue',
    'a4_defuse:cap',
    'a4_defuse:cut',
    'a4_defuse:freeze',
    'a4_defuse_cap:continue',
    'a4_defuse_cut:continue',
    'a4_defuse_freeze:continue',
    'a4_icejam:chase',
    'a4_icejam:continue',
    'a4_struggle:shoulder',
    'a4_struggle:talk',
    'a4_struggle_shoulder:continue',
    'a4_struggle_talk:continue',
  ]
  const iceStops = walkRatchet().filter((s) => ICE_JAM_SCENES.includes(s.state.scene))
  const senders = engineSenders(iceStops).filter((s) => s.space === 'iceJam')
  assert.deepEqual([...new Set(senders.map((s) => s.key))].sort(), expected)
})

const luma = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)
}

const saturation = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  return max === 0 ? 0 : (max - min) / max
}

test('breakup ice-jam materials obey matte roughness, zero plastic sheen, shadow floor >= 16, and desaturated palette', () => {
  const entries = Object.entries(ICE_JAM_MATERIALS)
  for (const [name, spec] of entries) {
    assert.ok(spec.roughness >= 0.3, `${name} roughness ${spec.roughness} avoids plastic sheen (>= 0.3)`)
    if (name !== 'brassCap') {
      assert.equal(spec.metalness, 0, `${name} is dielectric (metalness 0)`)
      assert.ok(spec.roughness >= 0.45, `${name} matte/weathered roughness ${spec.roughness} >= 0.45`)
    } else {
      assert.ok(spec.metalness > 0.5, 'bare brass blasting cap carries metallic sheen')
    }
    assert.ok(luma(spec.color) >= 16, `${name} color ${spec.color} respects shadow floor >= 16`)
    assert.ok(saturation(spec.color) <= 0.7, `${name} color ${spec.color} stays grounded (<= 70% HSV saturation)`)
  }
  assert.ok(luma(iceJam.ground) >= 16, 'river ground respects shadow floor >= 16')
  for (const p of MELTWATER_PUDDLES) {
    assert.ok(luma(p.color) >= 16, `puddle ${p.color} respects shadow floor >= 16`)
  }
})

test('breakup ice-jam dressing includes tilted pressure slabs, meltwater puddles, cutbank snags, flora, and enriched charges', () => {
  assert.ok(TILTED_SLABS.length >= 10, 'tilted pressure slabs frame the jam')
  assert.ok(
    TILTED_SLABS.every((s) => Math.abs(s.pitch) > 0.05 || Math.abs(s.roll) > 0.05),
    'every tilted pressure slab carries visible breakup tilt',
  )
  assert.ok(MELTWATER_PUDDLES.length >= 6, 'dark meltwater puddles break up the ice pans')
  assert.ok(
    MELTWATER_PUDDLES.every((p) => standAt(spaces.iceJam, vec(p.x, p.z)) > 0),
    'every meltwater puddle sits over a walkable ice pan deck',
  )
  assert.ok(CUTBANK_SNAGS.length >= 4, 'weathered driftwood snags dress the cutbank and lead')
  assert.ok(
    BANK_FLORA.some((f) => f.kind === 'spruce') && BANK_FLORA.some((f) => f.kind === 'willow'),
    'north bank carries both frost-heaved spruce and willow silhouettes',
  )
  assert.ok(
    BANK_FLORA.every((f) => Math.abs(f.lean) > 0.02),
    'north bank trees carry frost-heaved lean',
  )
  // Dynamite crate, cleats, 3 bundled sticks, twine, brass cap, safety fuse segments, and lit ember/smoke.
  assert.ok(pieces.charges.length >= 12, 'dynamite crate, bundled sticks, cap, safety fuse, and ember are modeled')
  assert.ok(
    pieces.charges.some((p) => p.shape === 'cylinder' && p.color === ICE_JAM_MATERIALS.brassCap.color),
    'brass blasting cap is visible',
  )
  assert.ok(
    pieces.charges.some((p) => p.while === 'fuseLit' && p.glow),
    'lit fuse ember prop is gated by fuseLit',
  )
  assert.ok(FUSE_TIP[1] > 0.25, 'fuse tip sits above the north-west ice pan')
})

test('fuseEmber and riverDrift animate smoothly and hold steady under reduced motion', () => {
  const off = fuseEmber(1.5, false, false)
  assert.equal(off.active, false)
  assert.equal(off.intensity, 0)
  assert.equal(off.scale, 0)

  const a = fuseEmber(0.2, true, false)
  const b = fuseEmber(0.5, true, false)
  assert.equal(a.active, true)
  assert.ok(a.intensity > 0 && b.intensity > 0)
  assert.notEqual(a.intensity, b.intensity, 'lit fuse ember flickers in normal motion')
  assert.notEqual(a.smokeOffset, b.smokeOffset, 'fuse smoke drifts in normal motion')

  const r1 = fuseEmber(0.2, true, true)
  const r2 = fuseEmber(2.7, true, true)
  assert.equal(r1.active, true)
  assert.ok(r1.intensity > 0)
  assert.deepEqual(r1, r2, 'reduced motion holds the lit fuse ember steady')

  const d1 = riverDrift(0.4, false)
  const d2 = riverDrift(1.8, false)
  assert.notEqual(d1.u, d2.u, 'breakup lead water drifts downstream in normal motion')
  assert.deepEqual(riverDrift(0.4, true), { u: 0, v: 0, ripple: 0 }, 'reduced motion holds breakup water still')
  assert.deepEqual(riverDrift(4.9, true), { u: 0, v: 0, ripple: 0 })
})

test('climax Eli and Major Dekker figures wear the rigged eli and dekker cast models with no gray-box look fields', () => {
  const eliFigures = iceJam.figures.filter((f) => f.id.startsWith('eli_'))
  const majorFigures = iceJam.figures.filter((f) => f.id.startsWith('major_'))
  assert.deepEqual(
    eliFigures.map((f) => f.id),
    ['eli_boat', 'eli_jam', 'eli_aftermath'],
  )
  assert.deepEqual(
    majorFigures.map((f) => f.id),
    ['major_start', 'major_bank', 'major_seated'],
  )
  for (const f of eliFigures) {
    assert.equal(f.cast, 'eli', `${f.id} wears eli cast model`)
    assert.deepEqual([f.coat, f.skin, f.hair], [undefined, undefined, undefined], `${f.id} has no gray-box look`)
  }
  for (const f of majorFigures) {
    assert.equal(f.cast, 'dekker', `${f.id} wears dekker cast model`)
    assert.deepEqual([f.coat, f.skin, f.hair], [undefined, undefined, undefined], `${f.id} has no gray-box look`)
  }
})

// #636: Act 4 climax PBR art pass — shipped textures on disk, roughness >= 0.35, non-coplanar flat aprons,
// pressure-ridge specular slabs, shore verge, warm fuse ember PropLight, and preserved spots/rigs.
test('every iceJam PBR texture exists on disk and every prop meets roughness >= 0.35 with non-coplanar flat slabs', () => {
  const textures = new Set(iceJam.props.flatMap((p) => (p.texture ? [p.texture] : [])))
  for (const expected of [
    'textures/plank-siding-albedo.webp',
    'textures/log-cabin-timber-albedo.webp',
    'textures/flood-concrete-albedo.webp',
    'textures/wood-floor-albedo.webp',
  ]) {
    assert.ok(textures.has(expected), `missing expected iceJam texture ${expected}`)
  }
  for (const tex of textures) {
    assert.ok(existsSync(new URL(`../public/${tex}`, import.meta.url)), `texture missing on disk: ${tex}`)
  }
  // Wooden dynamite crate carries plank-siding PBR texture.
  const crateProps = pieces.charges!.filter((p) => p.texture === 'textures/plank-siding-albedo.webp')
  assert.ok(crateProps.length >= 4, 'dynamite crate and cleats carry plank-siding texture')
  // Timber pilings and driftwood log jams carry log-cabin-timber PBR texture.
  const timberProps = [...pieces.pilings!, ...pieces.driftLogs!].filter((p) => p.texture === 'textures/log-cabin-timber-albedo.webp')
  assert.ok(timberProps.length >= 10, 'pilings and driftwood log jams carry timber texture')
  // Thawed cutbank toe aprons are flat: true with flood-concrete PBR texture and sit cleanly above pan decks.
  const bankAprons = pieces.thawedBank!.filter((p) => p.flat)
  assert.ok(bankAprons.length >= 4, 'thawed cutbank toe aprons use flat: true')
  for (const apron of bankAprons) {
    assert.equal(apron.texture, 'textures/flood-concrete-albedo.webp')
    assert.ok((apron.y ?? 0) > 0.28, `thawed cutbank apron y=${apron.y} clears north pan decks (<= 0.28)`)
  }
  // Shoreline snowbank aprons use a distinct non-coplanar y from thawedBank aprons.
  const snowAprons = pieces.shoreVerge!.filter((p) => p.flat && (p.y ?? 0) < 1)
  assert.ok(snowAprons.length >= 2, 'shore-line snowbank aprons use flat: true')
  for (const snow of snowAprons) {
    assert.ok(
      bankAprons.every((b) => Math.abs((snow.y ?? 0) - (b.y ?? 0)) >= 0.02),
      `snowbank apron y=${snow.y} is non-coplanar with thawedBank aprons`,
    )
  }
  // Every prop carries grounded roughness >= 0.35 and finite coordinates.
  for (const p of iceJam.props) {
    const r = p.roughness ?? p.rough
    assert.ok(r !== undefined && r >= 0.35 && r <= 1, `iceJam prop roughness ${r} must be in [0.35, 1]`)
    if (p.metalness !== undefined) assert.ok(p.metalness >= 0 && p.metalness <= 1, `invalid metalness ${p.metalness}`)
    assert.ok([p.box.x, p.box.z, p.box.w, p.box.d, p.h, p.y ?? 0].every(Number.isFinite), 'finite prop geometry')
  }
})

test('iceJam dressing includes spring-specular pressure slabs, shore verge, warm fuse ember PropLight, and non-blocking geometry', () => {
  const slabs = pieces.pressureSlabs!
  assert.ok(slabs.length >= 8, 'layered jagged pressure-ridge ice slabs frame the channel')
  for (const s of slabs) {
    assert.ok(
      s.roughness !== undefined && s.roughness >= 0.46 && s.roughness <= 0.58,
      `pressure slab roughness ${s.roughness} catches spring sky specular in [0.46, 0.58]`,
    )
    assert.ok(s.rot !== undefined, 'pressure slab carries angled breakup tilt')
    assert.ok(!s.solid && !s.occludes, 'pressure slab dressing never blocks walk paths or sightlines')
  }
  for (const group of [pieces.pilings!, pieces.thawedBank!, pieces.shoreVerge!]) {
    for (const p of group) {
      assert.ok(!p.solid && !p.occludes, 'PBR dressing never blocks walk paths or Act 4 cutscene sightlines')
    }
  }
  const emberProp = pieces.charges!.find((p) => p.while === 'fuseLit' && p.glow)
  assert.ok(emberProp, 'burning safety-fuse ember prop exists')
  assert.deepEqual(emberProp.light, EMBER_LIGHT, 'burning safety-fuse ember carries warm practical PropLight')
  assert.ok(EMBER_LIGHT.intensity > 0 && EMBER_LIGHT.range >= 3, 'ember light illuminates the defusal focal point')

  // Crossing, struggle, and defusal diegetic spots are preserved.
  const spotIds = new Set(iceJam.spots.map((s) => s.id))
  for (const id of [LEAD_SPOT.id, LOGS_SPOT.id, SHOULDER_SPOT.id, TALK_SPOT.id, PULL_CAP_SPOT.id, CUT_FUSE_SPOT.id, FREEZE_SPOT.id]) {
    assert.ok(spotIds.has(id), `preserved diegetic spot ${id}`)
  }
})

// #648: shoreVerge single-cone spruce no longer interpenetrates BANK_FLORA's tiered spruce at (8.8, -15.7).
test('shoreVerge spruce crowns stay clear of BANK_FLORA tiered spruce at (8.8, -15.7) (#648)', () => {
  const tieredSpruce = BANK_FLORA.find((f) => f.kind === 'spruce' && Math.abs(f.x - 8.8) < 0.05 && Math.abs(f.z - -15.7) < 0.05)!
  assert.ok(tieredSpruce, 'BANK_FLORA tiered spruce at (8.8, -15.7) exists')
  const vergeSpruceCones = pieces.shoreVerge!.filter((p) => p.shape === 'cone' && p.box.w >= 2.0)
  for (const cone of vergeSpruceCones) {
    const d = Math.hypot(cone.box.x - tieredSpruce.x, cone.box.z - tieredSpruce.z)
    assert.ok(d >= 2.5, `shoreVerge spruce at (${cone.box.x}, ${cone.box.z}) interpenetrates BANK_FLORA spruce (dist=${d.toFixed(2)} m)`)
  }
})
